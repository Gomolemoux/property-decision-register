import { describe, it, expect } from 'vitest'
import { applyLiveDataContext, verifyReferenceIntegrity } from './liveContext'
import { analyze, DEFAULT_INPUT } from './engine'
import type { PropertyInput, SourceCheckResult } from './types'

const input: PropertyInput = {
  ...DEFAULT_INPUT,
  address: 'Test',
  askingPrice: 450_000,
  municipality: 'cape-town',
  archetype: 'township-formal',
  titleStatus: 'full-title',
  backRooms: 5,
  backRoomRentEach: 3000,
  valuationRollValue: 380_000,
  lastTransferPrice: 210_000,
  lastTransferYear: 2019,
}

const src = (key: string, status: SourceCheckResult['status']): SourceCheckResult => ({
  key,
  name: `${key} source`,
  url: 'https://example.test',
  status,
  httpStatus: 200,
  bytes: 5000,
  checkedAt: new Date().toISOString(),
  note: 'test',
})

describe('applyLiveDataContext', () => {
  const report = analyze(input)

  it('taxes confidence when a relevant source is degraded', () => {
    const out = applyLiveDataContext(report, [src('sars', 'degraded')])
    expect(out.liveAdjustments).toHaveLength(1)
    expect(out.report.confidencePct).toBe(report.confidencePct - 3)
    expect(out.report.assumptions).toContain(out.liveAdjustments[0])
  })

  it('ignores degraded sources irrelevant to this municipality', () => {
    const out = applyLiveDataContext(report, [src('musina-sez', 'degraded')])
    expect(out.liveAdjustments).toHaveLength(0)
    expect(out.report.confidencePct).toBe(report.confidencePct)
  })

  it('taxes each relevant degraded source, floored at 25', () => {
    const degraded = [
      src('sars', 'degraded'),
      src('dtic', 'degraded'),
      src('capetown-msdf', 'degraded'),
      src('atlantis-sez', 'degraded'),
    ]
    const out = applyLiveDataContext(report, degraded)
    expect(out.liveAdjustments).toHaveLength(4)
    expect(out.report.confidencePct).toBe(Math.max(25, report.confidencePct - 12))
  })

  it('never taxes for sources that are merely unknown', () => {
    const out = applyLiveDataContext(report, [src('sars', 'unknown')])
    expect(out.liveAdjustments).toHaveLength(0)
  })
})

describe('verifyReferenceIntegrity', () => {
  it('passes on the shipped reference data (guards the Musina-class bug)', () => {
    expect(verifyReferenceIntegrity()).toEqual([])
  })
})
