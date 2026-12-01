// ─── SA Property Mogul Decision Engine — types ──────────────────────────────
// Shared by the frontend and the backend API (contracts/ is the only place
// both sides may import from).

export type Archetype =
  | 'suburban-formal'
  | 'township-formal'
  | 'rdp-title'
  | 'informal-tenure'
  | 'peri-urban'
  | 'inner-city-unit'
  | 'industrial-land'
  | 'agricultural'

export type TitleStatus =
  | 'full-title'
  | 'rdp-title-restricted'
  | 'rdp-title-clear'
  | 'no-title'
  | 'sectional-title'
  | 'unknown'

export type IntentSignal =
  | 'catalytic-adjacent'
  | 'tod-corridor'
  | 'rezoning-proposed'
  | 'bulk-infrastructure'
  | 'none-identified'

export type SezStatus = 'operational' | 'construction' | 'announced' | 'stalled' | 'none'

export interface PropertyInput {
  address: string
  askingPrice: number
  municipality: string
  archetype: Archetype
  titleStatus: TitleStatus
  erfSizeM2: number | null
  backRooms: number
  backRoomRentEach: number
  existingFormalRent: number
  tenanted: boolean
  valuationRollValue: number | null
  lastTransferPrice: number | null
  lastTransferYear: number | null
  intentSignals: IntentSignal[]
  sezOverride: SezStatus | null
}

export type Verdict = 'BUY' | 'HOLD' | 'PASS'

export type MarginalBuyer = 'formal-bondholder' | 'informal-cash-buyer' | 'logistics-operator' | 'smallholder-farmer'

export interface RedFlag {
  code: string
  severity: 'low' | 'medium' | 'high'
  issue: string
  mitigation: string
}

export interface LayerScore {
  score: number
  drivers: string[]
}

export interface MunicipalIntentReading {
  direction: 'leading' | 'neutral' | 'lagging' | 'hostile'
  narrative: string
}

export interface EngineReport {
  input: PropertyInput
  assumptions: string[]
  systemPosition: LayerScore
  arbitrage: LayerScore & {
    annualCashIncome: number
    informalYieldPct: number | null
    paybackYears: number | null
    formalizationAdjustmentPct: number
  }
  municipalIntent: MunicipalIntentReading
  sezAssessment: {
    nearestSez: string | null
    status: SezStatus
    sectorMatch: boolean
    note: string
  }
  marginalBuyer: MarginalBuyer
  marginalBuyerMismatch: boolean
  valuationRollDivergencePct: number | null
  redFlags: RedFlag[]
  verdict: Verdict
  confidencePct: number
  rationale: string
  flippers: string[]
}

// ── Live data context: what the API attaches to every report ────────────────

export type SourceHealth = 'live' | 'degraded' | 'unknown'

export interface SourceCheckResult {
  key: string
  name: string
  url: string
  status: SourceHealth
  httpStatus: number | null
  bytes: number | null
  checkedAt: string        // ISO timestamp
  note: string
}

export interface AnalyseResponse {
  report: EngineReport
  generatedAt: string
  dataSources: SourceCheckResult[]
  liveAdjustments: string[]  // confidence taxes applied because a gate failed
}

// ── Listing import: structured data extracted from a public listing page ────
// Free, publicly rendered data (schema.org JSON-LD + labelled page fields).
// This is the live market layer: what sellers are asking right now, as distinct
// from deeds records (what was paid) and valuation rolls (fiscal intent).

export interface ListingSnapshot {
  url: string
  listingNumber: string | null
  name: string | null
  propertyType: string | null       // schema.org @type: Apartment, House, ...
  streetAddress: string | null
  suburb: string | null
  citySlug: string | null           // from URL path, e.g. 'cape-town'
  province: string | null
  latitude: number | null
  longitude: number | null
  bedrooms: number | null
  bathrooms: number | null
  floorSizeM2: number | null
  priceZar: number | null
  ratesMonthlyZar: number | null    // municipal rates shown on the listing
  leviesMonthlyZar: number | null   // sectional-title levies — real holding cost
  petsAllowed: boolean | null
  agentName: string | null
  agentAgency: string | null
  imageUrl: string | null
  datePosted: string | null      // ISO date the listing was first published
  fetchedAt: string
  warnings: string[]                // data-quality findings in the source markup
  suggestedInput: PropertyInput     // engine input prefilled from the listing
}

export interface ImportListingResponse {
  snapshot: ListingSnapshot | null
  errors: string[]
}
