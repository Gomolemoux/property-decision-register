// ─── Automated data pipeline ────────────────────────────────────────────────
// Self-sufficient operation:
//   1. On server boot, immediately re-verifies every registered public
//      document (non-blocking; the API serves "unknown" until first results).
//   2. Re-checks every REFRESH_INTERVAL_MS (6h) for as long as the server runs.
//   3. Persists each result to MySQL; if the database is unreachable the
//      in-memory cache keeps the API honest instead of crashing.
//
// Validity gates per document:
//   G1  HTTP 200
//   G2  payload at least minBytes (catches empty shells and error pages)
//   G3  every expected keyword present (catches redirects to unrelated pages)
// Any failed gate → "degraded". A degraded source relevant to a property
// costs that report confidence (see contracts/engine/liveContext).

import { sourceChecks } from "@db/schema";
import { getDb } from "../queries/connection";
import { log } from "./logger";
import type { SourceCheckResult } from "@contracts/engine/types";

export interface SourceSpec {
  key: string
  name: string
  url: string
  keywords: string[]
  minBytes: number
  timeoutMs?: number
}

export const SOURCE_REGISTRY: SourceSpec[] = [
  {
    key: "sars",
    name: "SARS transfer duty table",
    url: "https://www.sars.gov.za/types-of-tax/transfer-duty/",
    keywords: ["Transfer Duty"],
    minBytes: 2000,
  },
  {
    key: "dtic",
    name: "dtic Special Economic Zones list",
    url: "https://www.thedtic.gov.za/sectors-and-services-2/industrial-development/special-economic-zones/",
    keywords: ["Special Economic Zone"],
    minBytes: 2000,
    // Government CMS is slow to first byte; a short timeout would falsely
    // degrade a healthy source.
    timeoutMs: 45_000,
  },
  {
    key: "coega-sez",
    name: "Coega SEZ operator site",
    url: "https://www.coega.co.za/",
    keywords: ["Coega"],
    minBytes: 1000,
  },
  {
    key: "dube-sez",
    name: "Dube TradePort operator site",
    url: "https://www.dubetradeport.co.za/",
    keywords: ["Dube"],
    minBytes: 1000,
  },
  {
    key: "atlantis-sez",
    name: "Atlantis SEZ facilitation (GreenCape)",
    url: "https://greencape.co.za/atlantis-sez/",
    keywords: ["Atlantis"],
    minBytes: 1000,
    timeoutMs: 30_000,
  },
  {
    key: "capetown-msdf",
    name: "City of Cape Town planning portal",
    url: "https://www.capetown.gov.za/",
    keywords: ["Cape Town"],
    minBytes: 1000,
  },
  {
    key: "musina-sez",
    name: "Musina municipal portal",
    url: "https://musina.gov.za/",
    keywords: ["Musina"],
    minBytes: 500,
  },
]

export const REFRESH_INTERVAL_MS = 6 * 60 * 60 * 1000

type FetchLike = typeof fetch

const cache = new Map<string, SourceCheckResult>()
let timer: ReturnType<typeof setInterval> | null = null

async function checkOne(spec: SourceSpec, fetcher: FetchLike): Promise<SourceCheckResult> {
  const base: Omit<SourceCheckResult, "status" | "httpStatus" | "bytes" | "note"> = {
    key: spec.key,
    name: spec.name,
    url: spec.url,
    checkedAt: new Date().toISOString(),
  }
  try {
    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), spec.timeoutMs ?? 15_000)
    const res = await fetcher(spec.url, {
      signal: controller.signal,
      headers: { "user-agent": "MogulLens/1.0 (property data validity check)" },
      redirect: "follow",
    }).finally(() => clearTimeout(timeout))

    const text = await res.text()
    const bytes = new TextEncoder().encode(text).length

    if (res.status !== 200) {
      return { ...base, status: "degraded", httpStatus: res.status, bytes, note: `Gate G1 failed: HTTP ${res.status}` }
    }
    if (bytes < spec.minBytes) {
      return { ...base, status: "degraded", httpStatus: res.status, bytes, note: `Gate G2 failed: only ${bytes} bytes (expected ≥${spec.minBytes})` }
    }
    const haystack = text.toLowerCase()
    const missing = spec.keywords.filter((k) => !haystack.includes(k.toLowerCase()))
    if (missing.length > 0) {
      return { ...base, status: "degraded", httpStatus: res.status, bytes, note: `Gate G3 failed: keywords missing (${missing.join(", ")})` }
    }
    return { ...base, status: "live", httpStatus: res.status, bytes, note: "All validity gates passed" }
  } catch (err) {
    return {
      ...base,
      status: "degraded",
      httpStatus: null,
      bytes: null,
      note: `Fetch failed: ${err instanceof Error ? err.message : String(err)}`,
    }
  }
}

async function persist(results: SourceCheckResult[]): Promise<void> {
  try {
    const db = getDb()
    for (const r of results) {
      await db
        .insert(sourceChecks)
        .values({
          sourceKey: r.key,
          name: r.name,
          url: r.url,
          status: r.status,
          httpStatus: r.httpStatus,
          bytes: r.bytes,
          note: r.note,
          checkedAt: new Date(r.checkedAt),
        })
        .onDuplicateKeyUpdate({
          set: {
            name: r.name,
            url: r.url,
            status: r.status,
            httpStatus: r.httpStatus,
            bytes: r.bytes,
            note: r.note,
            checkedAt: new Date(r.checkedAt),
          },
        })
    }
  } catch (err) {
    // Database down is a degraded persistence layer, not a crash: the memory
    // cache keeps serving the same results and the log records why.
    log.warn("source-check persistence failed; serving from memory cache", {
      error: err instanceof Error ? err.message : String(err),
    })
  }
}

/** Run a full refresh cycle and return the results. Exported for tests. */
export async function refreshSources(fetcher: FetchLike = fetch): Promise<SourceCheckResult[]> {
  const settled = await Promise.allSettled(SOURCE_REGISTRY.map((s) => checkOne(s, fetcher)))
  const results = settled.map((p, i): SourceCheckResult =>
    p.status === "fulfilled"
      ? p.value
      : {
          key: SOURCE_REGISTRY[i].key,
          name: SOURCE_REGISTRY[i].name,
          url: SOURCE_REGISTRY[i].url,
          status: "degraded",
          httpStatus: null,
          bytes: null,
          checkedAt: new Date().toISOString(),
          note: "Unexpected check failure",
        },
  )
  for (const r of results) cache.set(r.key, r)
  await persist(results)
  log.info("source refresh complete", {
    live: results.filter((r) => r.status === "live").length,
    degraded: results.filter((r) => r.status === "degraded").length,
  })
  return results
}

/** Current status per source; "unknown" until the first refresh completes. */
export function getSourceStatus(): SourceCheckResult[] {
  return SOURCE_REGISTRY.map((spec) => {
    const hit = cache.get(spec.key)
    return (
      hit ?? {
        key: spec.key,
        name: spec.name,
        url: spec.url,
        status: "unknown",
        httpStatus: null,
        bytes: null,
        checkedAt: new Date(0).toISOString(),
        note: "First refresh has not completed yet",
      }
    )
  })
}

/** Boot the self-sufficient pipeline. Idempotent — safe to call once per process. */
export function startPipeline(): void {
  if (timer) return
  void refreshSources().catch((err) =>
    log.error("initial source refresh failed", { error: String(err) }),
  )
  timer = setInterval(() => {
    void refreshSources().catch((err) =>
      log.error("scheduled source refresh failed", { error: String(err) }),
    )
  }, REFRESH_INTERVAL_MS)
  timer.unref?.()
}
