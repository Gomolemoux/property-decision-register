// ─── SA Property Mogul Decision Engine — core ───────────────────────────────
// Encodes the analytical rules of the adopted framework:
//  R1  Never reduce an informal cash-flow asset to a cap rate. Model cash
//      income in its own currency of operation, then apply a formalization
//      discount/premium.
//  R2  Municipal valuation roll = fiscal intent, not market truth. Divergence
//      from price is a mispricing signal, flagged either way.
//  R3  SEZ proximity ≠ appreciation. Operational tenants drive demand;
//      announced-but-stalled zones are narrative.
//  R4  Always identify the marginal buyer in 3–5 years. If the property's
//      cash-flow logic and its price logic belong to different buyers, the
//      mismatch itself is the finding.

import {
  ARCHETYPE_MARGINAL_BUYER,
  FORMALIZATION_DISCOUNT,
  MUNICIPALITIES,
  SEZS,
  transferDuty,
} from './referenceData'
import type {
  EngineReport,
  IntentSignal,
  LayerScore,
  MarginalBuyer,
  MunicipalIntentReading,
  PropertyInput,
  RedFlag,
  SezStatus,
  Verdict,
} from './types'

const clamp = (v: number, lo = 1, hi = 10) => Math.max(lo, Math.min(hi, v))

const INTENT_WEIGHTS: Record<IntentSignal, number> = {
  'catalytic-adjacent': 3,
  'tod-corridor': 2.5,
  'rezoning-proposed': 2,
  'bulk-infrastructure': 1.5,
  'none-identified': 0,
}

const SEZ_SCORE: Record<SezStatus, number> = {
  operational: 3,
  construction: 2,
  announced: 0.5,
  stalled: -1,
  none: 0,
}

function findSez(municipalityKey: string) {
  return SEZS.find((s) => s.municipalities.includes(municipalityKey)) ?? null
}

function sezSectorMatch(archetype: PropertyInput['archetype'], sezName: string | null): boolean {
  if (!sezName) return false
  if (archetype === 'industrial-land') return true
  if (archetype === 'township-formal' || archetype === 'rdp-title' || archetype === 'informal-tenure') return true
  return false
}

function scoreSystemPosition(input: PropertyInput, sezStatus: SezStatus, sezName: string | null): LayerScore {
  const drivers: string[] = []
  let score = 4

  for (const sig of input.intentSignals) {
    const w = INTENT_WEIGHTS[sig]
    if (w > 0) {
      score += w * 0.8
      drivers.push(`Municipal intent: ${sig.replace(/-/g, ' ')} (+${(w * 0.8).toFixed(1)})`)
    }
  }
  if (input.intentSignals.length === 0 || input.intentSignals.includes('none-identified')) {
    drivers.push('No municipal intent signals identified — no option value from planning layer')
  }

  const sezDelta = SEZ_SCORE[sezStatus]
  if (sezName && sezStatus !== 'none') {
    score += sezDelta
    if (sezStatus === 'operational') drivers.push(`${sezName} is operational — real tenant demand (+${sezDelta})`)
    if (sezStatus === 'construction') drivers.push(`${sezName} under construction — approaching activation (+${sezDelta})`)
    if (sezStatus === 'announced') drivers.push(`${sezName} announced but not operating — narrative only (+${sezDelta})`)
    if (sezStatus === 'stalled') drivers.push(`${sezName} stalled — subtract for stranded expectations (${sezDelta})`)
  }

  const muni = MUNICIPALITIES.find((m) => m.key === input.municipality)
  if (muni?.intentPosture === 'leading') { score += 1; drivers.push(`${muni.name} has a leading MSDF execution record (+1)`) }
  if (muni?.intentPosture === 'lagging') { score -= 1; drivers.push(`${muni.name} lags on MSDF execution (−1)`) }

  return { score: Math.round(clamp(score) * 10) / 10, drivers }
}

function scoreArbitrage(input: PropertyInput) {
  const drivers: string[] = []
  const annualCashIncome =
    input.backRooms * input.backRoomRentEach * 12 + input.existingFormalRent * 12

  const informalYieldPct = input.askingPrice > 0 ? (annualCashIncome / input.askingPrice) * 100 : null
  const paybackYears = annualCashIncome > 0 ? input.askingPrice / annualCashIncome : null
  const formalizationAdjustmentPct = FORMALIZATION_DISCOUNT[input.titleStatus] ?? 0.2

  let score = 3

  if (paybackYears !== null) {
    if (paybackYears <= 4) { score += 4; drivers.push(`Cash payback ${paybackYears.toFixed(1)} yrs — exceptional informal yield`) }
    else if (paybackYears <= 6) { score += 3; drivers.push(`Cash payback ${paybackYears.toFixed(1)} yrs — strong informal yield`) }
    else if (paybackYears <= 8) { score += 1.5; drivers.push(`Cash payback ${paybackYears.toFixed(1)} yrs — acceptable informal yield`) }
    else if (paybackYears <= 12) { score += 0; drivers.push(`Cash payback ${paybackYears.toFixed(1)} yrs — priced at formal logic, no arbitrage`) }
    else { score -= 2; drivers.push(`Cash payback ${paybackYears.toFixed(1)} yrs — price outruns cash-flow reality`) }
  } else {
    drivers.push('No rental income modelled — arbitrage layer relies on price-side signals only')
    score -= 0.5
  }

  let valuationRollDivergencePct: number | null = null
  if (input.valuationRollValue && input.askingPrice > 0) {
    valuationRollDivergencePct =
      ((input.valuationRollValue - input.askingPrice) / input.askingPrice) * 100
    if (valuationRollDivergencePct > 25) {
      score += 1.5
      drivers.push(`Valuation roll sits ${valuationRollDivergencePct.toFixed(0)}% ABOVE asking — municipal fiscal value exceeds price; possible underpricing (+1.5)`)
    } else if (valuationRollDivergencePct < -25) {
      score -= 1
      drivers.push(`Valuation roll sits ${Math.abs(valuationRollDivergencePct).toFixed(0)}% BELOW asking — seller ahead of fiscal intent (−1)`)
    } else {
      drivers.push(`Valuation roll within ±25% of asking — no divergence signal`)
    }
  }

  if (input.lastTransferPrice && input.lastTransferYear && input.askingPrice > 0) {
    const growth = input.askingPrice / input.lastTransferPrice
    const years = Math.max(1, new Date().getFullYear() - input.lastTransferYear)
    const cagr = Math.pow(growth, 1 / years) - 1
    if (cagr > 0.25 && years <= 3) {
      score -= 1
      drivers.push(`Asking implies ${(cagr * 100).toFixed(0)}%/yr growth over a ${years}-yr hold with no recorded catalyst — deeds-lag flip risk (−1)`)
    }
  }

  if (input.backRooms >= 4) {
    score += 0.5
    drivers.push(`${input.backRooms} back-rooms = a differentiated income asset class, not a house (+0.5)`)
  }

  return {
    score: Math.round(clamp(score) * 10) / 10,
    drivers,
    annualCashIncome,
    informalYieldPct: informalYieldPct === null ? null : Math.round(informalYieldPct * 10) / 10,
    paybackYears: paybackYears === null ? null : Math.round(paybackYears * 10) / 10,
    formalizationAdjustmentPct,
  }
}

function readMunicipalIntent(input: PropertyInput): MunicipalIntentReading {
  const muni = MUNICIPALITIES.find((m) => m.key === input.municipality)
  const hasSignal = input.intentSignals.some((s) => s !== 'none-identified')

  if (!muni || input.municipality === 'other') {
    return {
      direction: 'neutral',
      narrative: hasSignal
        ? 'Unlisted municipality, but you have identified planning signals on the ground. Verify them directly against the MSDF and SPLUMA land use scheme — in small municipalities the documents are the only source of truth.'
        : 'Unlisted municipality with no planning signals supplied. This layer is unverified — treat the MSDF as required reading before committing capital.',
    }
  }
  if (hasSignal && muni.intentPosture === 'leading') {
    return { direction: 'leading', narrative: `${muni.name} executes on its MSDF, and your signals place this property inside active planning intent. Municipal intent is a leading indicator here — the market typically prices it 2–4 years late. ${muni.notes}` }
  }
  if (hasSignal && muni.intentPosture === 'neutral') {
    return { direction: 'neutral', narrative: `Signals identified, but ${muni.name} executes unevenly. Confirm the signal is gazetted (not just drafted) before assigning it option value. ${muni.notes}` }
  }
  if (hasSignal && muni.intentPosture === 'lagging') {
    return { direction: 'lagging', narrative: `Signals exist on paper, but ${muni.name} lags on execution. Treat intent as a distant option, not a near-term catalyst. ${muni.notes}` }
  }
  return {
    direction: muni.intentPosture === 'leading' ? 'neutral' : muni.intentPosture,
    narrative: hasSignal ? muni.notes : `No property-specific intent signals identified. ${muni.name}: ${muni.notes}`,
  }
}

function resolveMarginalBuyer(input: PropertyInput, paybackYears: number | null): {
  buyer: MarginalBuyer
  mismatch: boolean
} {
  let buyer = ARCHETYPE_MARGINAL_BUYER[input.archetype]

  if (paybackYears !== null && paybackYears <= 8 && input.backRooms >= 2) {
    buyer = 'informal-cash-buyer'
  }
  if (input.archetype === 'industrial-land') buyer = 'logistics-operator'

  const formalLogicPrice = paybackYears === null || paybackYears > 12
  let mismatch = false
  if (buyer === 'informal-cash-buyer' && formalLogicPrice && input.askingPrice > 900_000) mismatch = true
  if (buyer === 'formal-bondholder' && paybackYears !== null && paybackYears <= 5) mismatch = true
  if (buyer === 'logistics-operator' && input.archetype !== 'industrial-land') mismatch = true

  return { buyer, mismatch }
}

function buildRedFlags(input: PropertyInput, muniFiscalStress: string): RedFlag[] {
  const flags: RedFlag[] = []

  if (input.titleStatus === 'rdp-title-restricted') {
    flags.push({
      code: 'RDP-PREEMPT',
      severity: 'high',
      issue: 'RDP pre-emptive clause: resale within 8 years of first transfer requires the property be offered back to the state. Transaction may be voidable.',
      mitigation: 'Pull the title deed; confirm the 8-year window has lapsed before offer.',
    })
  }
  if (input.titleStatus === 'no-title') {
    flags.push({
      code: 'NO-TITLE',
      severity: 'high',
      issue: 'No registered title. This is cash-built equity — a legitimate asset class, but transfer happens via processes other than deeds registration.',
      mitigation: 'Value on cash flow, not comparables; explore tenure regularisation as the value unlock.',
    })
  }
  if (input.titleStatus === 'unknown') {
    flags.push({
      code: 'TITLE-UNKNOWN',
      severity: 'medium',
      issue: 'Title status unverified.',
      mitigation: 'Deeds search before any offer — this is a cheap, decisive check.',
    })
  }
  if (input.tenanted) {
    flags.push({
      code: 'PIE-EXPOSURE',
      severity: 'medium',
      issue: 'Occupants in place: PIE Act eviction protections apply. "Vacant on transfer" clauses are not self-executing.',
      mitigation: 'Price in 6–18 months of possession risk; negotiate occupant exit as a condition precedent.',
    })
  }
  if (input.backRooms > 0 && (input.archetype === 'suburban-formal' || input.archetype === 'inner-city-unit')) {
    flags.push({
      code: 'ZONING-MISMATCH',
      severity: 'medium',
      issue: 'Back-room rental on formally zoned residential property may breach the land use scheme and insurance terms.',
      mitigation: 'Check scheme rights for additional dwelling units / consent use.',
    })
  }
  if (muniFiscalStress === 'high') {
    flags.push({
      code: 'RATES-CLEARANCE',
      severity: 'medium',
      issue: 'Municipality in fiscal distress: rates clearance figures can take months, stalling transfer.',
      mitigation: 'Start clearance applications early; add a long-stop date to the offer.',
    })
  }
  if (input.archetype === 'agricultural') {
    flags.push({
      code: 'SUBDIVISION-ACT',
      severity: 'medium',
      issue: 'Subdivision of Agricultural Land Act restricts subdivision and certain sales of farm portions.',
      mitigation: 'Confirm Act 70 of 1970 consent requirements with a conveyancer.',
    })
  }
  const duty = transferDuty(input.askingPrice)
  if (duty > 0) {
    flags.push({
      code: 'TRANSFER-DUTY',
      severity: 'low',
      issue: `Transfer duty ≈ R${Math.round(duty).toLocaleString('en-ZA')} plus conveyancing and FICA compliance burden.`,
      mitigation: 'Friction is a moat for buyers who can absorb it — budget it, do not fear it.',
    })
  }
  if (input.backRoomRentEach > 0 && input.backRoomRentEach > 5500) {
    flags.push({
      code: 'RENT-OPTIMISM',
      severity: 'low',
      issue: `R${input.backRoomRentEach}/month per back-room is above the typical informal band (R1,500–R5,500). Verify with on-the-ground comparables.`,
      mitigation: 'Walk the street; ask three neighbours what rooms actually let for.',
    })
  }
  return flags
}

function synthesizeVerdict(
  systemScore: number,
  arbScore: number,
  mismatch: boolean,
  buyer: MarginalBuyer,
  redFlags: RedFlag[],
  paybackYears: number | null,
): { verdict: Verdict; baseConfidence: number } {
  const composite = 0.45 * arbScore + 0.40 * systemScore + 0.15 * 5
  const highFlags = redFlags.filter((f) => f.severity === 'high').length

  let verdict: Verdict
  if (composite >= 6.5 && highFlags === 0) verdict = 'BUY'
  else if (composite >= 5.2) verdict = 'HOLD'
  else verdict = 'PASS'

  if (mismatch && buyer === 'informal-cash-buyer' && verdict === 'BUY') verdict = 'HOLD'
  if (mismatch && buyer === 'informal-cash-buyer' && verdict === 'HOLD' && (paybackYears === null || paybackYears > 12)) verdict = 'PASS'
  if (mismatch && buyer === 'formal-bondholder' && verdict === 'HOLD') verdict = 'BUY'

  let baseConfidence = 62 + Math.abs(composite - 5.5) * 6
  if (mismatch) baseConfidence -= 8
  baseConfidence -= highFlags * 7

  return { verdict, baseConfidence }
}

function buildFlippers(
  input: PropertyInput,
  verdict: Verdict,
  sezStatus: SezStatus,
  sezName: string | null,
): string[] {
  const flippers: string[] = []
  if (verdict !== 'BUY') {
    if (sezStatus === 'announced' || sezStatus === 'stalled') {
      flippers.push(`Operational tenant announcement at ${sezName ?? 'the nearest SEZ'} — converting narrative into payroll demand`)
    }
    if (!input.intentSignals.some((s) => s !== 'none-identified')) {
      flippers.push('Gazetting of an MSDF corridor or catalytic project touching this erf — planning intent becoming binding')
    }
    if (input.titleStatus === 'no-title' || input.titleStatus === 'rdp-title-restricted') {
      flippers.push('Title deed regularisation — formalising tenure unlocks the formal-buyer pool and reprices the asset')
    }
    if (input.backRooms < 5) {
      flippers.push(`Verified back-room rental expansion (target: payback under 6 years) — each added room at band rent shifts the cash-flow logic`)
    }
  } else {
    flippers.push('Adverse rezoning or scheme amendment stripping additional-dwelling rights')
    if (sezStatus === 'operational') flippers.push('Anchor tenant exit at the SEZ — the demand driver reverses')
    flippers.push('Valuation roll re-rating well above transfer price without income growth — fiscal drag on net yield')
  }
  return flippers
}

function buildRationale(
  verdict: Verdict,
  buyer: MarginalBuyer,
  mismatch: boolean,
  intent: MunicipalIntentReading,
  sezNote: string,
  paybackYears: number | null,
): string {
  const buyerLabel = {
    'formal-bondholder': 'a formal bondholder',
    'informal-cash-buyer': 'a cash buyer from the informal economy',
    'logistics-operator': 'an industrial logistics operator',
    'smallholder-farmer': 'a smallholder or lifestyle buyer',
  }[buyer]

  const cashSentence =
    paybackYears !== null
      ? `On cash-flow logic the asset repays its price in ${paybackYears.toFixed(1)} years`
      : 'No income was modelled, so the cash layer is silent'

  const mismatchSentence = mismatch
    ? ` The critical finding is a pricing-logic mismatch: the price speaks to one buyer class while the 3–5 year marginal buyer is another — that gap, not the asset itself, drives the risk.`
    : ''

  return (
    `${cashSentence}, while the municipal intent layer reads ${intent.direction} and the economic-zone layer reports: ${sezNote} ` +
    `The marginal buyer in 3–5 years is ${buyerLabel}, which determines which pricing logic governs exit value.${mismatchSentence} ` +
    `The ${verdict} call is the interaction of these three layers — cash flow, municipal intent, and buyer logic — not any single metric.`
  )
}

function arbitrageVal(input: PropertyInput): number | null {
  if (!input.valuationRollValue || input.askingPrice <= 0) return null
  return Math.round(((input.valuationRollValue - input.askingPrice) / input.askingPrice) * 1000) / 10
}

export function analyze(input: PropertyInput): EngineReport {
  const assumptions: string[] = []
  if (input.municipality === 'other') assumptions.push('Municipality unlisted — fiscal posture and MSDF execution assumed neutral (confidence cost applied)')
  if (input.valuationRollValue === null) assumptions.push('No valuation roll entry supplied — fiscal-intent divergence unverified')
  if (input.lastTransferPrice === null) assumptions.push('No deeds transfer history supplied — deeds-lag signal unverified')
  if (input.titleStatus === 'unknown') assumptions.push('Title status unknown — legal layer partially unverified')
  if (input.erfSizeM2 === null) assumptions.push('Erf size not supplied — densification option value unmodelled')

  const sezRecord = findSez(input.municipality)
  const sezStatus: SezStatus = input.sezOverride ?? sezRecord?.status ?? 'none'
  const sezName = sezRecord?.name ?? null
  const sectorMatch = sezSectorMatch(input.archetype, sezName)
  const sezNote = !sezName
    ? 'no designated SEZ activates this municipality;'
    : sezStatus === 'operational'
      ? `${sezName} is operational with a live tenant base;`
      : sezStatus === 'stalled'
        ? `${sezName} is designated but stalled — a narrative, not a demand driver;`
        : sezStatus === 'construction'
          ? `${sezName} is under construction and approaching activation;`
          : `${sezName} is designated but not yet operating;`

  const systemPosition = scoreSystemPosition(input, sezStatus, sezName)
  const arbitrage = scoreArbitrage(input)
  const municipalIntent = readMunicipalIntent(input)
  const { buyer, mismatch } = resolveMarginalBuyer(input, arbitrage.paybackYears)
  const muni = MUNICIPALITIES.find((m) => m.key === input.municipality)
  const redFlags = buildRedFlags(input, muni?.fiscalStress ?? 'moderate')

  const { verdict, baseConfidence } = synthesizeVerdict(
    systemPosition.score,
    arbitrage.score,
    mismatch,
    buyer,
    redFlags,
    arbitrage.paybackYears,
  )

  const confidencePct = Math.round(Math.max(25, Math.min(92, baseConfidence - assumptions.length * 4)))

  return {
    input,
    assumptions,
    systemPosition,
    arbitrage,
    municipalIntent,
    sezAssessment: { nearestSez: sezName, status: sezStatus, sectorMatch, note: sezNote },
    marginalBuyer: buyer,
    marginalBuyerMismatch: mismatch,
    valuationRollDivergencePct: arbitrageVal(input),
    redFlags,
    verdict,
    confidencePct,
    rationale: buildRationale(verdict, buyer, mismatch, municipalIntent, sezNote, arbitrage.paybackYears),
    flippers: buildFlippers(input, verdict, sezStatus, sezName),
  }
}

export const DEFAULT_INPUT: PropertyInput = {
  address: '',
  askingPrice: 0,
  municipality: 'cape-town',
  archetype: 'township-formal',
  titleStatus: 'full-title',
  erfSizeM2: null,
  backRooms: 0,
  backRoomRentEach: 0,
  existingFormalRent: 0,
  tenanted: false,
  valuationRollValue: null,
  lastTransferPrice: null,
  lastTransferYear: null,
  intentSignals: [],
  sezOverride: null,
}
