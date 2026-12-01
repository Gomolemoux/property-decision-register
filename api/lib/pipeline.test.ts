// Pipeline validity-gate tests with an injected mock fetcher.
// The real pipeline fetches live SA public documents; these tests verify the
// GATE LOGIC (G1 HTTP, G2 minBytes, G3 keywords) deterministically offline.

import { describe, it, expect } from "vitest";
import { refreshSources, getSourceStatus, SOURCE_REGISTRY } from "./pipeline";

type MockResponses = Record<
  string,
  { status: number; body: string }
>;

function mockFetch(responses: MockResponses): typeof fetch {
  return (async (url: string | URL | Request) => {
    const key = String(url);
    const r = responses[key];
    if (!r) throw new Error(`unmocked URL: ${key}`);
    return new Response(r.body, { status: r.status });
  }) as unknown as typeof fetch;
}

const bigValid = (kw: string) => `${kw} `.repeat(500);

describe("validity gates", () => {
  it("G1: non-200 degrades the source", async () => {
    const results = await refreshSources(
      mockFetch(
        Object.fromEntries(
          SOURCE_REGISTRY.map((s) => [s.url, { status: 503, body: "error" }]),
        ),
      ),
    );
    expect(results.every((r) => r.status === "degraded")).toBe(true);
    expect(results.every((r) => r.note.includes("Gate G1"))).toBe(true);
  });

  it("G2: a thin payload degrades the source", async () => {
    const results = await refreshSources(
      mockFetch(
        Object.fromEntries(
          SOURCE_REGISTRY.map((s) => [s.url, { status: 200, body: "ok" }]),
        ),
      ),
    );
    expect(results.every((r) => r.status === "degraded")).toBe(true);
    expect(results.every((r) => r.note.includes("Gate G2"))).toBe(true);
  });

  it("G3: missing keywords degrade the source even on a fat 200 payload", async () => {
    const results = await refreshSources(
      mockFetch(
        Object.fromEntries(
          SOURCE_REGISTRY.map((s) => [
            s.url,
            { status: 200, body: bigValid("unrelated-content") },
          ]),
        ),
      ),
    );
    expect(results.every((r) => r.status === "degraded")).toBe(true);
    expect(results.every((r) => r.note.includes("Gate G3"))).toBe(true);
  });

  it("all gates passing marks every source live", async () => {
    const results = await refreshSources(
      mockFetch(
        Object.fromEntries(
          SOURCE_REGISTRY.map((s) => [
            s.url,
            { status: 200, body: bigValid(s.keywords.join(" ")) },
          ]),
        ),
      ),
    );
    expect(results.every((r) => r.status === "live")).toBe(true);
    // and the cache now serves them
    expect(getSourceStatus().every((r) => r.status === "live")).toBe(true);
  });

  it("a fetch exception degrades rather than throws", async () => {
    const results = await refreshSources(
      (async () => {
        throw new Error("network unreachable");
      }) as unknown as typeof fetch,
    );
    expect(results.every((r) => r.status === "degraded")).toBe(true);
    expect(results.every((r) => r.note.includes("Fetch failed"))).toBe(true);
  });
});
