// Thin REST client for the decision-engine API.
// The backend runs the same engine from contracts/ and attaches the live
// validity-gate context (see api/routes/analyse.ts).

import type { AnalyseResponse, ImportListingResponse, PropertyInput, SourceCheckResult } from "@contracts/engine/types";

export async function importListing(url: string): Promise<ImportListingResponse> {
  const res = await fetch("/api/import-listing", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ url }),
  });
  const body = await res.json().catch(() => null);
  if (!res.ok) {
    throw new Error(
      Array.isArray(body?.errors) ? body.errors.join("; ") : `Import failed (HTTP ${res.status})`,
    );
  }
  return body as ImportListingResponse;
}

export async function analyseProperty(input: PropertyInput): Promise<AnalyseResponse> {
  const res = await fetch("/api/analyse", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(input),
  });
  if (!res.ok) {
    const detail = await res.json().catch(() => null);
    throw new Error(
      detail?.error
        ? `${detail.error}${detail.issues ? `: ${detail.issues.map((i: { message: string }) => i.message).join("; ")}` : ""}`
        : `Analysis failed (HTTP ${res.status})`,
    );
  }
  return (await res.json()) as AnalyseResponse;
}

export async function fetchSourceStatus(): Promise<SourceCheckResult[]> {
  const res = await fetch("/api/sources/status");
  if (!res.ok) throw new Error(`Source status failed (HTTP ${res.status})`);
  const body = (await res.json()) as { sources: SourceCheckResult[] };
  return body.sources;
}
