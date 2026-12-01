// ─── /api/health + /api/openapi.json ─────────────────────────────────────────
// Machine-readable API surface. The OpenAPI document is the "extension port":
// Kimi plugins, Claude MCP bridges, and other agents can mount it to discover
// and call the engine without reading the codebase.

import { Hono } from "hono";
import { getSourceStatus } from "../lib/pipeline";
import { SOURCE_REGISTRY } from "../lib/pipeline";
import { verifyReferenceIntegrity } from "@contracts/engine/liveContext";

export const metaRoutes = new Hono();

metaRoutes.get("/health", (c) => {
  const sources = getSourceStatus();
  const integrityErrors = verifyReferenceIntegrity();
  return c.json({
    ok: integrityErrors.length === 0,
    uptimeSec: Math.round(process.uptime()),
    referenceIntegrity: integrityErrors.length === 0 ? "ok" : integrityErrors,
    sourcesRegistered: SOURCE_REGISTRY.length,
    sourcesLive: sources.filter((s) => s.status === "live").length,
    sourcesDegraded: sources.filter((s) => s.status === "degraded").length,
    sourcesUnknown: sources.filter((s) => s.status === "unknown").length,
    generatedAt: new Date().toISOString(),
  });
});

const openApiDoc = {
  openapi: "3.0.3",
  info: {
    title: "SA Property Mogul Decision Engine API",
    version: "1.0.0",
    description:
      "Intersectional property intelligence for South African residential and industrial property. " +
      "Evaluates a property across five data layers (formal transactional, municipal intent, " +
      "economic-zone proximity, informal/suppressed market, legal friction) and returns a " +
      "BUY/HOLD/PASS verdict with a confidence score. A self-sufficient pipeline continuously " +
      "re-verifies the public documentation backing the reference data (SARS duty tables, SEZ " +
      "registries, municipal planning portals); when a validity gate fails, the affected report " +
      "degrades its confidence honestly instead of silently relying on stale data.",
  },
  servers: [{ url: "/" }],
  paths: {
    "/api/analyse": {
      post: {
        operationId: "analyseProperty",
        summary: "Analyse a property and return the decision report",
        description:
          "Runs the five-layer decision engine on a property input and returns the verdict, " +
          "scores, red flags, assumptions and the live data-source context.",
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/PropertyInput" },
              example: {
                address: "12 Example Street, Khayelitsha",
                askingPrice: 450000,
                municipality: "cape-town",
                archetype: "township-formal",
                titleStatus: "full-title",
                erfSizeM2: 220,
                backRooms: 5,
                backRoomRentEach: 3000,
                existingFormalRent: 0,
                tenanted: true,
                valuationRollValue: 380000,
                lastTransferPrice: null,
                lastTransferYear: null,
                intentSignals: ["none-identified"],
                sezOverride: null,
              },
            },
          },
        },
        responses: {
          "200": {
            description: "Decision report with live data context",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/AnalyseResponse" },
              },
            },
          },
          "400": {
            description: "Invalid property input — issues array describes each violation",
          },
        },
      },
    },
    "/api/sources/status": {
      get: {
        operationId: "getSourceStatus",
        summary: "Validity-gate status for every registered public document",
        description:
          "Returns the latest check result per source. 'unknown' means the first refresh " +
          "has not completed yet; 'degraded' includes which gate failed (G1 HTTP, G2 bytes, G3 keywords).",
        responses: {
          "200": {
            description: "Array of source check results",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    sources: {
                      type: "array",
                      items: { $ref: "#/components/schemas/SourceCheckResult" },
                    },
                    generatedAt: { type: "string", format: "date-time" },
                  },
                },
              },
            },
          },
        },
      },
    },
    "/api/sources/refresh": {
      post: {
        operationId: "refreshSources",
        summary: "Force an immediate re-verification of all sources",
        description:
          "The pipeline refreshes automatically on boot and every 6 hours; this endpoint " +
          "triggers a cycle now. Returns per-source gate results plus live/degraded counts.",
        responses: {
          "200": { description: "Refresh results" },
        },
      },
    },
    "/api/import-listing": {
      post: {
        operationId: "importListing",
        summary: "Extract free data from a Property24 listing URL",
        description:
          "Fetches one user-supplied listing page and returns a ListingSnapshot: price, address, " +
          "bedrooms/bathrooms, floor size, rates and levies, agent provenance, data-quality warnings, " +
          "and a prefilled engine input. This is the live market layer — current asking prices as " +
          "sellers publish them. Single user-supplied URLs only; no bulk crawling.",
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["url"],
                properties: { url: { type: "string", format: "uri" } },
              },
              example: {
                url: "https://www.property24.com/for-sale/gardens/cape-town/western-cape/9145/117632003",
              },
            },
          },
        },
        responses: {
          "200": {
            description: "ListingSnapshot with suggestedInput; errors array is empty on full success",
          },
          "422": { description: "URL unsupported, unreachable, or no listing data extractable" },
        },
      },
    },
    "/api/health": {
      get: {
        operationId: "healthCheck",
        summary: "Service health, reference-data integrity and pipeline counters",
        responses: { "200": { description: "Health summary" } },
      },
    },
  },
  components: {
    schemas: {
      PropertyInput: {
        type: "object",
        required: [
          "address",
          "askingPrice",
          "municipality",
          "archetype",
          "titleStatus",
          "erfSizeM2",
          "backRooms",
          "backRoomRentEach",
          "existingFormalRent",
          "tenanted",
          "valuationRollValue",
          "lastTransferPrice",
          "lastTransferYear",
          "intentSignals",
          "sezOverride",
        ],
        properties: {
          address: { type: "string" },
          askingPrice: { type: "number", description: "Asking price in ZAR" },
          municipality: {
            type: "string",
            description: "Municipality key, e.g. 'cape-town', 'johannesburg', 'musina'",
          },
          archetype: {
            type: "string",
            enum: [
              "suburban-formal",
              "township-formal",
              "rdp-title",
              "informal-tenure",
              "peri-urban",
              "inner-city-unit",
              "industrial-land",
              "agricultural",
            ],
          },
          titleStatus: {
            type: "string",
            enum: [
              "full-title",
              "rdp-title-restricted",
              "rdp-title-clear",
              "no-title",
              "sectional-title",
              "unknown",
            ],
          },
          erfSizeM2: { type: ["number", "null"] },
          backRooms: {
            type: "integer",
            description: "Back-room / backyard rental units on the erf",
          },
          backRoomRentEach: {
            type: "number",
            description: "Monthly rent per back-room in ZAR (typical band R1,500–R5,500)",
          },
          existingFormalRent: { type: "number" },
          tenanted: { type: "boolean" },
          valuationRollValue: {
            type: ["number", "null"],
            description: "Municipal valuation roll value in ZAR, if known",
          },
          lastTransferPrice: { type: ["number", "null"] },
          lastTransferYear: { type: ["integer", "null"] },
          intentSignals: {
            type: "array",
            items: {
              type: "string",
              enum: [
                "catalytic-adjacent",
                "tod-corridor",
                "rezoning-proposed",
                "bulk-infrastructure",
                "none-identified",
              ],
            },
          },
          sezOverride: {
            type: ["string", "null"],
            enum: ["operational", "construction", "announced", "stalled", "none", null],
          },
        },
      },
      SourceCheckResult: {
        type: "object",
        properties: {
          key: { type: "string" },
          name: { type: "string" },
          url: { type: "string" },
          status: { type: "string", enum: ["live", "degraded", "unknown"] },
          httpStatus: { type: ["integer", "null"] },
          bytes: { type: ["integer", "null"] },
          checkedAt: { type: "string", format: "date-time" },
          note: { type: "string", description: "Gate outcome, e.g. 'Gate G3 failed: keywords missing'" },
        },
      },
      AnalyseResponse: {
        type: "object",
        properties: {
          report: { type: "object", description: "Full EngineReport — see the /api/analyse example" },
          generatedAt: { type: "string", format: "date-time" },
          dataSources: {
            type: "array",
            items: { $ref: "#/components/schemas/SourceCheckResult" },
          },
          liveAdjustments: {
            type: "array",
            items: { type: "string" },
            description: "Confidence taxes applied because a relevant validity gate failed",
          },
        },
      },
    },
  },
} as const;

metaRoutes.get("/openapi.json", (c) => c.json(openApiDoc));
