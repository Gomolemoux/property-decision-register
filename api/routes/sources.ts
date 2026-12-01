// ─── /api/sources ────────────────────────────────────────────────────────────
// Validity-gate transparency endpoints. The dashboard banner and the
// "documentation register" UI read these; extensions can poll them to check
// whether the engine's baked reference layer is currently verified live.

import { Hono } from "hono";
import { getSourceStatus, refreshSources } from "../lib/pipeline";

export const sourcesRoutes = new Hono();

sourcesRoutes.get("/status", (c) => {
  return c.json({
    sources: getSourceStatus(),
    generatedAt: new Date().toISOString(),
  });
});

// Manual refresh — used by tests and by operators after fixing a source URL.
// The scheduled pipeline does this automatically every 6h; this endpoint is
// the escape hatch.
sourcesRoutes.post("/refresh", async (c) => {
  const results = await refreshSources();
  return c.json({
    sources: results,
    live: results.filter((r) => r.status === "live").length,
    degraded: results.filter((r) => r.status === "degraded").length,
    generatedAt: new Date().toISOString(),
  });
});
