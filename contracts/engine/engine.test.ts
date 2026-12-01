import { describe, it, expect } from 'vitest'
import { analyze, DEFAULT_INPUT } from './engine'
import { transferDuty, SEZS, MUNICIPALITIES, FORMALIZATION_DISCOUNT } from './referenceData'
import type { PropertyInput } from './types'

const base = (over: Partial<PropertyInput>): PropertyInput => ({ ...DEFAULT_INPUT, ...over })

// ─── Transfer duty (2025/26 SARS brackets) ──────────────────────────────────

describe('transferDuty', () => {
  it('charges nothing at or below the threshold', () => {
    expect(transferDuty(1_210_000)).toBe(0)
    expect(transferDuty(450_000)).toBe(0)
  })
  it('applies 3% on the excess in the first bracket', () => {
    expect(transferDuty(1_663_800)).toBeCloseTo(13_614, 2)
  })
  it('applies 6% band correctly', () => {
    expect(transferDuty(2_329_300)).toBeCloseTo(53_544, 2)
  })
  it('applies 8% band correctly', () => {
    expect(transferDuty(2_994_800)).toBeCloseTo(106_784, 2)
  })
  it('applies 11% band on a mid-bracket price', () => {
    // 106,784 + 0.11 × (3,000,000 − 2,994,800) = 107,356
    expect(transferDuty(3_000_000)).toBeCloseTo(107_356, 2)
  })
  it('applies 13% above the top bracket', () => {
    expect(transferDuty(13_310_000)).toBeCloseTo(1_241_456, 2)
    expect(transferDuty(15_000_000)).toBeCloseTo(1_241_456 + 0.13 * 1_690_000, 2)
  })
})

// ─── Khayelitsha specimen: strong informal cash flow → BUY ──────────────────

const khayelitsha = base({
  address: 'Erf 8821, Makhaza, Khayelitsha',
  askingPrice: 450_000,
  municipality: 'cape-town',
  archetype: 'township-formal',
  titleStatus: 'full-title',
  erfSizeM2: 220,
  backRooms: 5,
  backRoomRentEach: 3000,
  tenanted: true,
  valuationRollValue: 380_000,
  lastTransferPrice: 210_000,
  lastTransferYear: 2019,
  intentSignals: ['tod-corridor'],
})

describe('analyze — township cash-flow house', () => {
  const r = analyze(khayelitsha)

  it('models cash income without cap-rate logic', () => {
    expect(r.arbitrage.annualCashIncome).toBe(180_000)
    expect(r.arbitrage.paybackYears).toBeCloseTo(2.5, 1)
  })
  it('returns BUY', () => {
    expect(r.verdict).toBe('BUY')
  })
  it('scores system position high on operational SEZ + leading municipality + TOD signal', () => {
    expect(r.systemPosition.score).toBe(10)
  })
  it('identifies the informal cash buyer with no mismatch', () => {
    expect(r.marginalBuyer).toBe('informal-cash-buyer')
    expect(r.marginalBuyerMismatch).toBe(false)
  })
  it('flags PIE exposure because the property is tenanted', () => {
    expect(r.redFlags.some((f) => f.code === 'PIE-EXPOSURE')).toBe(true)
  })
  it('carries no assumptions when every fact is supplied', () => {
    expect(r.assumptions).toHaveLength(0)
  })
  it('holds confidence in the declared band', () => {
    expect(r.confidencePct).toBe(78)
  })
})

// ─── Musina specimen: stalled SEZ narrative + RDP restriction → PASS ────────

const musina = base({
  address: 'House 7, Nancefield, Musina',
  askingPrice: 680_000,
  municipality: 'musina',
  archetype: 'rdp-title',
  titleStatus: 'rdp-title-restricted',
  erfSizeM2: 300,
  backRooms: 2,
  backRoomRentEach: 1800,
  intentSignals: ['none-identified'],
})

describe('analyze — stalled-SEZ narrative trap', () => {
  const r = analyze(musina)

  it('returns PASS', () => {
    expect(r.verdict).toBe('PASS')
  })
  it('penalises the stalled SEZ instead of rewarding the narrative', () => {
    expect(r.systemPosition.drivers.some((d) => d.includes('stalled'))).toBe(true)
    expect(r.systemPosition.score).toBeLessThanOrEqual(3)
  })
  it('raises the RDP pre-emptive clause as a high-severity flag', () => {
    const flag = r.redFlags.find((f) => f.code === 'RDP-PREEMPT')
    expect(flag?.severity).toBe('high')
  })
  it('declares missing roll and deeds history as assumptions', () => {
    expect(r.assumptions.some((a) => a.includes('valuation roll'))).toBe(true)
    expect(r.assumptions.some((a) => a.includes('deeds'))).toBe(true)
  })
  it('finds Musina in the municipality registry (reference integrity)', () => {
    expect(MUNICIPALITIES.some((m) => m.key === 'musina')).toBe(true)
  })
})

// ─── Atlantis specimen: operational SEZ industrial yard → HOLD ──────────────

describe('analyze — SEZ-adjacent industrial yard', () => {
  const r = analyze(
    base({
      address: 'Yard 14, Atlantis Industrial',
      askingPrice: 2_800_000,
      municipality: 'cape-town',
      archetype: 'industrial-land',
      titleStatus: 'full-title',
      erfSizeM2: 4200,
      existingFormalRent: 22_000,
      tenanted: true,
      valuationRollValue: 2_400_000,
      lastTransferPrice: 1_950_000,
      lastTransferYear: 2021,
      intentSignals: ['catalytic-adjacent', 'bulk-infrastructure'],
    }),
  )

  it('returns HOLD (formal-logic price, strong system position)', () => {
    expect(r.verdict).toBe('HOLD')
  })
  it('identifies the logistics operator as marginal buyer', () => {
    expect(r.marginalBuyer).toBe('logistics-operator')
    expect(r.marginalBuyerMismatch).toBe(false)
  })
  it('matches the Atlantis SEZ to the municipality', () => {
    expect(r.sezAssessment.nearestSez).toBe('Atlantis SEZ')
    expect(r.sezAssessment.status).toBe('operational')
    expect(r.sezAssessment.sectorMatch).toBe(true)
  })
})

// ─── Divergence gates ───────────────────────────────────────────────────────

describe('valuation-roll divergence', () => {
  it('flags roll >25% above asking as possible underpricing', () => {
    const r = analyze(base({ askingPrice: 400_000, valuationRollValue: 520_000 }))
    expect(r.valuationRollDivergencePct).toBeCloseTo(30, 1)
    expect(r.arbitrage.drivers.some((d) => d.includes('ABOVE asking'))).toBe(true)
  })
  it('flags roll >25% below asking as seller ahead of fiscal intent', () => {
    const r = analyze(base({ askingPrice: 1_000_000, valuationRollValue: 600_000 }))
    expect(r.valuationRollDivergencePct).toBeCloseTo(-40, 1)
    expect(r.arbitrage.drivers.some((d) => d.includes('BELOW asking'))).toBe(true)
  })
  it('treats ±25% as no signal', () => {
    const r = analyze(base({ askingPrice: 500_000, valuationRollValue: 450_000 }))
    expect(r.arbitrage.drivers.some((d) => d.includes('no divergence signal'))).toBe(true)
  })
})

// ─── Marginal-buyer mismatch rules ──────────────────────────────────────────

describe('marginal-buyer mismatch', () => {
  it('downgrades HOLD→PASS when informal buyer faces formal-logic price above the pool ceiling', () => {
    const r = analyze(
      base({
        askingPrice: 1_000_000,
        archetype: 'township-formal',
        backRooms: 2,
        backRoomRentEach: 3000,
        intentSignals: ['catalytic-adjacent', 'tod-corridor'],
      }),
    )
    expect(r.marginalBuyer).toBe('informal-cash-buyer')
    expect(r.marginalBuyerMismatch).toBe(true)
    expect(r.verdict).toBe('PASS')
  })
})

// ─── Legal friction layer ───────────────────────────────────────────────────

describe('legal friction flags', () => {
  it('treats no-title as high severity with a cash-flow valuation directive', () => {
    const r = analyze(base({ titleStatus: 'no-title' }))
    const flag = r.redFlags.find((f) => f.code === 'NO-TITLE')
    expect(flag?.severity).toBe('high')
  })
  it('applies the formalization discount by title status', () => {
    expect(FORMALIZATION_DISCOUNT['no-title']).toBe(0.35)
    expect(FORMALIZATION_DISCOUNT['full-title']).toBe(0)
  })
  it('warns on rent above the informal band', () => {
    const r = analyze(base({ backRooms: 1, backRoomRentEach: 7000 }))
    expect(r.redFlags.some((f) => f.code === 'RENT-OPTIMISM')).toBe(true)
  })
  it('adds transfer duty friction above the threshold', () => {
    const r = analyze(base({ askingPrice: 1_500_000 }))
    expect(r.redFlags.some((f) => f.code === 'TRANSFER-DUTY')).toBe(true)
  })
})

// ─── Confidence bounds ──────────────────────────────────────────────────────

describe('confidence bounds', () => {
  it('floors confidence at 25', () => {
    const r = analyze(
      base({ municipality: 'other', titleStatus: 'unknown', askingPrice: 50_000 }),
    )
    expect(r.confidencePct).toBeGreaterThanOrEqual(25)
  })
  it('never exceeds 92', () => {
    expect(analyze(khayelitsha).confidencePct).toBeLessThanOrEqual(92)
  })
})

// ─── Reference data integrity ───────────────────────────────────────────────

describe('reference data', () => {
  it('every SEZ municipality exists in the registry', () => {
    const keys = new Set(MUNICIPALITIES.map((m) => m.key))
    for (const sez of SEZS) {
      for (const m of sez.municipalities) expect(keys.has(m)).toBe(true)
    }
  })
})
