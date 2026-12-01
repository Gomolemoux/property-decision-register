// ─── POST /api/analyse ───────────────────────────────────────────────────────
// The engine endpoint: validates the property input, runs the decision engine,
// then applies the live validity-gate context (degraded sources cost
// confidence and are declared as assumptions — see contracts/engine/liveContext).

import { Hono } from "hono";
import { z } from "zod";
import { analyze } from "@contracts/engine/engine";
import { applyLiveDataContext } from "@contracts/engine/liveContext";
import { getSourceStatus } from "../lib/pipeline";

const inputSchema = z.object({
  address: z.string().min(1).max(500),
  askingPrice: z.number().positive().max(1e12),
  municipality: z.string().min(1).max(100),
  archetype: z.enum([
    "suburban-formal",
    "township-formal",
    "rdp-title",
    "informal-tenure",
    "peri-urban",
    "inner-city-unit",
    "industrial-land",
    "agricultural",
  ]),
  titleStatus: z.enum([
    "full-title",
    "rdp-title-restricted",
    "rdp-title-clear",
    "no-title",
    "sectional-title",
    "unknown",
  ]),
  erfSizeM2: z.number().positive().nullable(),
  backRooms: z.number().int().min(0).max(50),
  backRoomRentEach: z.number().min(0).max(1e6),
  existingFormalRent: z.number().min(0).max(1e7),
  tenanted: z.boolean(),
  valuationRollValue: z.number().positive().nullable(),
  lastTransferPrice: z.number().positive().nullable(),
  lastTransferYear: z.number().int().min(1900).max(2100).nullable(),
  intentSignals: z.array(
    z.enum([
      "catalytic-adjacent",
      "tod-corridor",
      "rezoning-proposed",
      "bulk-infrastructure",
      "none-identified",
    ]),
  ),
  sezOverride: z
    .enum(["operational", "construction", "announced", "stalled", "none"])
    .nullable(),
});

export const analyseRoutes = new Hono();

analyseRoutes.post("/", async (c) => {
  let body: unknown;
  try {
    body = await c.req.json();
  } catch {
    return c.json({ error: "Request body must be valid JSON" }, 400);
  }
  const parsed = inputSchema.safeParse(body);
  if (!parsed.success) {
    return c.json(
      {
        error: "Invalid property input",
        issues: parsed.error.issues.map((i) => ({
          path: i.path.join("."),
          message: i.message,
        })),
      },
      400,
    );
  }
  const report = analyze(parsed.data);
  const response = applyLiveDataContext(report, getSourceStatus());
  return c.json(response);
});
