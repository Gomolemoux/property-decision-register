// ─── Live data context ───────────────────────────────────────────────────────
// The engine's baked reference data is a knowledge snapshot. The backend
// pipeline continuously re-verifies the underlying public documents
// (SARS duty tables, SEZ bulletins, MSDF portals). When a validity gate
// fails, the report itself must degrade honestly: an assumption line and a
// confidence tax per failed gate, exactly like user-side unknowns.

import type { AnalyseResponse, EngineReport, SourceCheckResult } from './types'
import { MUNICIPALITIES, SEZS } from './referenceData'

// Which registry source backs which baked claim.
export const SOURCE_RELEVANCE = {
  sars: { claim: 'transfer duty brackets', appliesTo: () => true },
  dtic: { claim: 'national SEZ designation list', appliesTo: () => true },
  'coega-sez': { claim: 'Coega operational status', appliesTo: (m: string) => m === 'nelson-mandela-bay' },
  'dube-sez': { claim: 'Dube TradePort operational status', appliesTo: (m: string) => m === 'ethekwini' },
  'atlantis-sez': { claim: 'Atlantis SEZ operational status', appliesTo: (m: string) => m === 'cape-town' },
  'capetown-msdf': { claim: 'Cape Town MSDF execution posture', appliesTo: (m: string) => m === 'cape-town' },
  'musina-sez': { claim: 'Musina municipality posture behind the stalled-SEZ narrative', appliesTo: (m: string) => m === 'musina' || m === 'makhado' },
} as const

export type SourceKey = keyof typeof SOURCE_RELEVANCE

const CONFIDENCE_TAX_PER_DEGRADED_SOURCE = 3

/**
 * Apply the validity-gate results to an engine report. Degraded sources that
 * are RELEVANT to this property cost confidence and are declared; degraded
 * sources that are irrelevant are listed in dataSources but do not tax.
 */
export function applyLiveDataContext(
  report: EngineReport,
  sources: SourceCheckResult[],
): AnalyseResponse {
  const liveAdjustments: string[] = []
  let confidence = report.confidencePct

  for (const src of sources) {
    if (src.status !== 'degraded') continue
    const relevance = SOURCE_RELEVANCE[src.key as SourceKey]
    if (!relevance) continue
    const relevant = relevance.appliesTo(report.input.municipality)
    if (!relevant) continue
    liveAdjustments.push(
      `Live verification failed for "${src.name}" (${relevance.claim}) — the report relies on the baked reference snapshot for this layer`,
    )
    confidence -= CONFIDENCE_TAX_PER_DEGRADED_SOURCE
  }

  const adjusted: EngineReport = {
    ...report,
    assumptions: [...report.assumptions, ...liveAdjustments],
    confidencePct: Math.max(25, confidence),
  }

  return {
    report: adjusted,
    generatedAt: new Date().toISOString(),
    dataSources: sources,
    liveAdjustments,
  }
}

// ── Reference-data integrity check ───────────────────────────────────────────
// A cheap self-test the pipeline runs on boot: every municipality referenced
// by an SEZ must exist in the municipality registry. If this fails, the baked
// data itself is suspect — a self-sufficient system refuses to silently
// analyse on corrupt inputs.
export function verifyReferenceIntegrity(): string[] {
  const errors: string[] = []
  const keys = new Set(MUNICIPALITIES.map((m) => m.key))
  for (const sez of SEZS) {
    for (const m of sez.municipalities) {
      if (!keys.has(m)) errors.push(`SEZ "${sez.name}" references unknown municipality "${m}"`)
    }
  }
  return errors
}
