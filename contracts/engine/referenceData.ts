// ─── South African reference data ───────────────────────────────────────────
// Baked-in knowledge snapshot. The backend's live pipeline independently
// verifies a subset of these claims against public documentation; degraded
// gates are surfaced in the report's liveAdjustments.

import type { Archetype, SezStatus } from './types'

export interface SezRecord {
  name: string
  province: string
  municipalities: string[]
  status: SezStatus
  sectors: string[]
  note: string
}

export const SEZS: SezRecord[] = [
  { name: 'Coega SEZ', province: 'Eastern Cape', municipalities: ['nelson-mandela-bay'], status: 'operational', sectors: ['logistics', 'automotive', 'agro-processing', 'energy'], note: 'Largest SEZ; deep-water Ngqura port; sustained operational tenant base.' },
  { name: 'East London IDZ', province: 'Eastern Cape', municipalities: ['buffalo-city'], status: 'operational', sectors: ['automotive', 'agro-processing', 'manufacturing'], note: 'Operational since 2002; anchored by automotive OEM supply chain.' },
  { name: 'Dube TradePort SEZ', province: 'KwaZulu-Natal', municipalities: ['ethekwini'], status: 'operational', sectors: ['logistics', 'agri-zone', 'aerospace', 'electronics'], note: 'Aerotropolis around King Shaka; active cargo and SEZ tenants.' },
  { name: 'Richards Bay IDZ', province: 'KwaZulu-Natal', municipalities: ['umhlathuze'], status: 'operational', sectors: ['heavy industry', 'minerals beneficiation', 'port logistics'], note: 'Phase 1 operational; expansion phases rolling out.' },
  { name: 'Atlantis SEZ', province: 'Western Cape', municipalities: ['cape-town'], status: 'operational', sectors: ['greentech', 'renewable manufacturing'], note: 'Greentech mandate; operational with anchor manufacturers.' },
  { name: 'Saldanha Bay IDZ', province: 'Western Cape', municipalities: ['saldanha-bay'], status: 'operational', sectors: ['oil & gas services', 'marine fabrication', 'logistics'], note: 'Operational freeport-linked zone; demand cyclical with energy sector.' },
  { name: 'TASEZ (Tshwane Automotive SEZ)', province: 'Gauteng', municipalities: ['tshwane'], status: 'operational', sectors: ['automotive'], note: 'Phase 1 fully let around Ford Silverton; strongest SEZ demand signal in Gauteng.' },
  { name: 'OR Tambo SEZ / Gauteng IDZ', province: 'Gauteng', municipalities: ['ekurhuleni'], status: 'operational', sectors: ['aerotropolis logistics', 'jewellery', 'pharma'], note: 'Precincts phased; OR Tambo cargo anchor operational.' },
  { name: 'Musina-Makhado SEZ', province: 'Limpopo', municipalities: ['musina', 'makhado'], status: 'stalled', sectors: ['metallurgical', 'energy'], note: 'Announced mega-site; prolonged delays and financing uncertainty — treat as narrative, not demand.' },
  { name: 'Nkomazi SEZ', province: 'Mpumalanga', municipalities: ['nkomazi'], status: 'announced', sectors: ['agro-processing'], note: 'Designated; tenant pipeline unconfirmed.' },
  { name: 'Bojanala SEZ', province: 'North West', municipalities: ['rustenburg', 'madibeng'], status: 'announced', sectors: ['platinum beneficiation'], note: 'Designated; development pace slow.' },
  { name: 'Upington SEZ', province: 'Northern Cape', municipalities: ['khara-hais'], status: 'announced', sectors: ['solar manufacturing', 'agro-processing'], note: 'Designated; leverages solar corridor but tenant base thin.' },
  { name: 'Free State SEZ (Harrismith logistics)', province: 'Free State', municipalities: ['maluti-a-phofung'], status: 'announced', sectors: ['logistics', 'agro-processing'], note: 'N3 corridor logic sound; operationalisation pending.' },
  { name: 'Vaal / Sedibeng SEZ', province: 'Gauteng', municipalities: ['emfuleni', 'midvaal'], status: 'announced', sectors: ['agro-processing', 'renewables'], note: 'Designated on paper; municipal fiscal distress in region is a drag.' },
]

export interface MunicipalityRecord {
  key: string
  name: string
  province: string
  fiscalStress: 'low' | 'moderate' | 'high'
  intentPosture: 'leading' | 'neutral' | 'lagging'
  notes: string
}

export const MUNICIPALITIES: MunicipalityRecord[] = [
  { key: 'cape-town', name: 'City of Cape Town', province: 'Western Cape', fiscalStress: 'low', intentPosture: 'leading', notes: 'Strong MSDF execution; TOD corridors and catalytic projects (e.g. foreshore, Philippi) actively gazetted.' },
  { key: 'johannesburg', name: 'City of Johannesburg', province: 'Gauteng', fiscalStress: 'moderate', intentPosture: 'neutral', notes: 'Nodal development policy active; execution uneven across regions.' },
  { key: 'tshwane', name: 'City of Tshwane', province: 'Gauteng', fiscalStress: 'moderate', intentPosture: 'neutral', notes: 'TASEZ anchor in Silverton; capital budget pressure persists.' },
  { key: 'ekurhuleni', name: 'City of Ekurhuleni', province: 'Gauteng', fiscalStress: 'moderate', intentPosture: 'neutral', notes: 'Aerotropolis strategy around OR Tambo; logistics corridor intent is real.' },
  { key: 'ethekwini', name: 'eThekwini', province: 'KwaZulu-Natal', fiscalStress: 'moderate', intentPosture: 'neutral', notes: 'Dube TradePort and port expansion drive northern corridor; service-delivery strain post-2022.' },
  { key: 'nelson-mandela-bay', name: 'Nelson Mandela Bay', province: 'Eastern Cape', fiscalStress: 'moderate', intentPosture: 'neutral', notes: 'Coega anchor; township demand deep but municipal capacity thin.' },
  { key: 'buffalo-city', name: 'Buffalo City', province: 'Eastern Cape', fiscalStress: 'moderate', intentPosture: 'neutral', notes: 'East London IDZ anchor.' },
  { key: 'mangaung', name: 'Mangaung', province: 'Free State', fiscalStress: 'moderate', intentPosture: 'lagging', notes: 'Fiscal recovery plan in place; intent execution lags.' },
  { key: 'umhlathuze', name: 'City of uMhlathuze', province: 'KwaZulu-Natal', fiscalStress: 'moderate', intentPosture: 'neutral', notes: 'Richards Bay industrial anchor.' },
  { key: 'saldanha-bay', name: 'Saldanha Bay', province: 'Western Cape', fiscalStress: 'low', intentPosture: 'neutral', notes: 'IDZ-linked; small rates base but functional administration.' },
  { key: 'emfuleni', name: 'Emfuleni', province: 'Gauteng', fiscalStress: 'high', intentPosture: 'lagging', notes: 'Deep fiscal distress; rates-clearance timing risk elevated.' },
  { key: 'msunduzi', name: 'Msunduzi (Pietermaritzburg)', province: 'KwaZulu-Natal', fiscalStress: 'high', intentPosture: 'lagging', notes: 'Under administration historically; execution weak.' },
  { key: 'rustenburg', name: 'Rustenburg', province: 'North West', fiscalStress: 'moderate', intentPosture: 'neutral', notes: 'Platinum belt demand; Bojanala SEZ announced.' },
  { key: 'madibeng', name: 'Madibeng (Brits)', province: 'North West', fiscalStress: 'high', intentPosture: 'lagging', notes: 'Shares the Bojanala SEZ designation with Rustenburg; platinum belt demand but administration strained.' },
  { key: 'nkomazi', name: 'Nkomazi (Malalane)', province: 'Mpumalanga', fiscalStress: 'moderate', intentPosture: 'lagging', notes: 'Nkomazi SEZ designated for agro-processing; tenant pipeline unconfirmed.' },
  { key: 'khara-hais', name: '//Khara Hais (Upington)', province: 'Northern Cape', fiscalStress: 'moderate', intentPosture: 'neutral', notes: 'Solar corridor node; Upington SEZ designated but tenant base thin.' },
  { key: 'maluti-a-phofung', name: 'Maluti-a-Phofung (Harrismith)', province: 'Free State', fiscalStress: 'high', intentPosture: 'lagging', notes: 'N3 logistics corridor logic is sound; municipal fiscal distress is a documented drag on execution.' },
  { key: 'midvaal', name: 'Midvaal', province: 'Gauteng', fiscalStress: 'low', intentPosture: 'leading', notes: 'One of the best-run municipalities in Gauteng; shares the Vaal/Sedibeng SEZ designation.' },
  { key: 'polokwane', name: 'Polokwane', province: 'Limpopo', fiscalStress: 'moderate', intentPosture: 'neutral', notes: 'Regional growth node.' },
  { key: 'musina', name: 'Musina', province: 'Limpopo', fiscalStress: 'high', intentPosture: 'lagging', notes: 'Border town; Musina-Makhado SEZ designated but stalled — expectations have outrun delivery for years.' },
  { key: 'makhado', name: 'Makhado (Louis Trichardt)', province: 'Limpopo', fiscalStress: 'moderate', intentPosture: 'lagging', notes: 'Shares the Musina-Makhado SEZ designation; execution uncertain.' },
  { key: 'mbombela', name: 'Mbombela', province: 'Mpumalanga', fiscalStress: 'moderate', intentPosture: 'neutral', notes: 'Regional services hub.' },
  { key: 'george', name: 'George', province: 'Western Cape', fiscalStress: 'low', intentPosture: 'leading', notes: 'Fast-growing secondary city; semigration demand.' },
  { key: 'stellenbosch', name: 'Stellenbosch', province: 'Western Cape', fiscalStress: 'low', intentPosture: 'leading', notes: 'High-demand Winelands node.' },
  { key: 'other', name: 'Other / unlisted municipality', province: '—', fiscalStress: 'moderate', intentPosture: 'neutral', notes: 'No baked-in profile; engine treats intent layer as an assumption.' },
]

export const INFORMAL_RENT_BANDS = {
  low: 1500,
  typical: 3000,
  high: 5500,
}

export const ARCHETYPE_MARGINAL_BUYER: Record<Archetype, 'formal-bondholder' | 'informal-cash-buyer' | 'logistics-operator' | 'smallholder-farmer'> = {
  'suburban-formal': 'formal-bondholder',
  'township-formal': 'informal-cash-buyer',
  'rdp-title': 'informal-cash-buyer',
  'informal-tenure': 'informal-cash-buyer',
  'peri-urban': 'smallholder-farmer',
  'inner-city-unit': 'formal-bondholder',
  'industrial-land': 'logistics-operator',
  'agricultural': 'smallholder-farmer',
}

export const FORMALIZATION_DISCOUNT: Record<string, number> = {
  'full-title': 0,
  'sectional-title': 0,
  'rdp-title-clear': 0.05,
  'rdp-title-restricted': 0.15,
  'no-title': 0.35,
  'unknown': 0.20,
}

// Transfer duty brackets (2025/26 SARS table). The live pipeline validates
// this against the SARS website; if the gate degrades, the report says so.
export function transferDuty(price: number): number {
  if (price <= 1_210_000) return 0
  if (price <= 1_663_800) return 0.03 * (price - 1_210_000)
  if (price <= 2_329_300) return 13_614 + 0.06 * (price - 1_663_800)
  if (price <= 2_994_800) return 53_544 + 0.08 * (price - 2_329_300)
  if (price <= 13_310_000) return 106_784 + 0.11 * (price - 2_994_800)
  return 1_241_456 + 0.13 * (price - 13_310_000)
}
