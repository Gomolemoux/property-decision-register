// ─── POST /api/import-listing ────────────────────────────────────────────────
// Reads one user-supplied Property24 listing URL and returns the extracted
// ListingSnapshot plus a prefilled engine input. This is the live market layer:
// current asking prices, as sellers publish them.

import { Hono } from "hono";
import { z } from "zod";
import { importListing } from "../lib/listingImport";

const schema = z.object({ url: z.string().url() });

export const listingRoutes = new Hono();

listingRoutes.post("/", async (c) => {
  let body: unknown;
  try {
    body = await c.req.json();
  } catch {
    return c.json({ error: "Request body must be valid JSON" }, 400);
  }
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: "A valid listing URL is required" }, 400);
  }
  const result = await importListing(parsed.data.url);
  if (result.errors.length > 0 && result.snapshot === null) {
    return c.json({ errors: result.errors }, 422);
  }
  return c.json(result);
});
