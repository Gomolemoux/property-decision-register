# Property Decision Register — SA Mogul Engine

Intersectional property intelligence for South African property. A property is
not a price — it is a node in a system. The engine reads each property across
five data layers and returns a **BUY / HOLD / PASS** verdict with declared
confidence, itemised assumptions, and a red-flag register:

1. **Formal transactional** — valuation-roll divergence, deeds-lag flips
2. **Municipal intent** — MSDF execution posture, TOD corridors, catalytic projects
3. **Economic-zone proximity** — SEZ operational status (operational tenants are demand; announced-but-stalled zones are narrative)
4. **Informal / suppressed market** — back-room rental cash flow priced on payback years, never cap rates
5. **Legal friction** — RDP pre-emptive clauses, PIE Act exposure, title status, rates clearance

## Architecture

```
contracts/engine/     Decision engine + reference data — shared verbatim by
                      frontend and backend (the only allowed boundary crossing)
api/                  Hono backend: REST routes, tRPC scaffolding
api/lib/pipeline.ts   Automated validity-gate pipeline (see below)
db/schema.ts          MySQL persistence for source-check results (Drizzle ORM)
src/                  React 19 + Vite + Tailwind frontend ("deeds register" UI)
public/lens.html      Mogul Lens: standalone progressive-disclosure dashboard
```

## The self-sufficient data pipeline

The engine's reference layer (SARS transfer-duty brackets, SEZ designations,
municipal posture) is baked in — and continuously re-verified against public
documentation:

- On server boot, and **every 6 hours** after, the pipeline re-fetches each
  registered public document (SARS duty table, dtic SEZ list, SEZ operator
  sites, municipal portals).
- Every fetch passes **three validity gates**: G1 HTTP 200, G2 minimum payload
  size, G3 expected keyword presence.
- Results persist to MySQL (`source_checks` table); if the database is
  unreachable the in-memory cache keeps serving and the log records why.
- When a gate fails for a source **relevant** to a property being analysed, the
  report is taxed −3 confidence per failed gate and the degraded layer is
  declared as an assumption line. A self-sufficient system never silently
  relies on stale data.

Check the gates live: `GET /api/sources/status`.

## API (extension ports)

Machine-readable surface for plugins and agents. The full OpenAPI 3.0 document
is served at **`GET /api/openapi.json`** — point Kimi plugins, Claude MCP
bridges, or any HTTP client at it.

| Endpoint | Method | Purpose |
|---|---|---|
| `/api/analyse` | POST | Run the five-layer engine on a `PropertyInput`, returns `AnalyseResponse` |
| `/api/import-listing` | POST | Extract free data (price, address, floor size, rates/levies, agent provenance) from a user-supplied Property24 listing URL and prefill the engine input — the live market layer |
| `/api/sources/status` | GET | Latest validity-gate result per registered document |
| `/api/sources/refresh` | POST | Force an immediate re-verification cycle |
| `/api/health` | GET | Uptime, reference-data integrity, pipeline counters |
| `/api/openapi.json` | GET | OpenAPI 3.0 document (the extension port) |

Example:

```bash
curl -X POST http://localhost:3000/api/analyse \
  -H 'content-type: application/json' \
  -d '{"address":"Erf 8821, Makhaza, Khayelitsha","askingPrice":450000,
       "municipality":"cape-town","archetype":"township-formal",
       "titleStatus":"full-title","erfSizeM2":220,"backRooms":5,
       "backRoomRentEach":3000,"existingFormalRent":0,"tenanted":true,
       "valuationRollValue":380000,"lastTransferPrice":210000,
       "lastTransferYear":2019,"intentSignals":["tod-corridor"],
       "sezOverride":null}'
```

## Development

```bash
npm install
npm run dev        # HMR dev server on http://localhost:3000
npm run check      # TypeScript, zero errors required
npm run test       # 42 unit tests: engine, live-context, validity gates
npm run db:push    # Sync schema to MySQL (DATABASE_URL in .env)
npm run build      # → dist/public (frontend) + dist/boot.js (bundled server)
npm start          # Production server on http://localhost:3000
```

## Honest data boundaries

Deeds Office, Lightstone and TPN data are **paid, authenticated products** with
no public API. This app does not fake access to them. What the live pipeline
verifies is the **public documentation** that backs the reference layer —
SARS tables, dtic designations, SEZ operator evidence, municipal portals — and
it degrades confidence honestly when verification fails. Deeds-level fields
(last transfer price, valuation roll) are user-supplied inputs; each blank is
declared as an assumption and costs confidence.

The listing importer reads **one user-supplied URL at a time**, on request —
the free, publicly rendered markup of a listing page (schema.org JSON-LD plus
labelled fields: price, address, beds/baths, floor size, rates, levies, agent,
date-posted). Listing pages sit outside Property24's robots.txt disallow list,
but bulk crawling would breach terms of use, so the importer deliberately does
not crawl. Data-quality defects in the source markup are flagged, never
silently corrected (example: the reference listing ships swapped
latitude/longitude).

## Push to GitHub

```bash
git remote add origin git@github.com:<you>/property-decision-register.git
git push -u origin main
git push origin v1.0.0   # tagged release — CI runs check + tests + build on push
```

Then in the GitHub UI: **Releases → Draft a new release → choose tag v1.0.0**.
Attach the source ZIP (`property-decision-register-v1.0.0.zip`, produced by
`git archive`) if you want a one-click download that does not require git.

`.env` (database credentials, OAuth secrets) is gitignored; copy `.env.example`
and fill it in for a fresh checkout. Do not commit secrets.
