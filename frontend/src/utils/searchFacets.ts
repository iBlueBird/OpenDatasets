import type { DatasetMetadata } from '../types/dataset'

export type ResearchFacet = 'language' | 'format' | 'geo'
export interface ResearchFacetOption { value: string; label: string; count: number }

const LANGUAGE_CODES: Record<string,string> = {
  ara:'ar', ben:'bn', cat:'ca', ces:'cs', cym:'cy', deu:'de', eng:'en',
  fas:'fa', fra:'fr', hau:'ha', ibo:'ig', ind:'id', ita:'it', jpn:'ja',
  kin:'rw', lav:'lv', mon:'mn', nld:'nl', nya:'ny', por:'pt', ron:'ro',
  rus:'ru', spa:'es', swa:'sw', swe:'sv', tam:'ta', tsn:'tn', tur:'tr',
  twi:'tw', wol:'wo', xho:'xh', yor:'yo', zho:'zh', zul:'zu',
}
const displayNames = typeof Intl.DisplayNames === 'function' ? new Intl.DisplayNames(['en'], { type: 'language' }) : undefined

export function normalizeFacetValue(facet: ResearchFacet, raw: string): string {
  if (raw.length > 240) return ''
  const value = raw.normalize('NFKC').trim().toLowerCase().replace(/\s+/g, ' ')
  if (!value || value.length > 120 || Array.from(raw).some(c => c.charCodeAt(0) < 32 || c.charCodeAt(0) === 127)) return ''
  if (facet === 'language') {
    if (!/^[a-z]{2,3}(?:-[a-z0-9]{2,8})*$/u.test(value) || value === 'und') return ''
    const [base,...subtags] = value.split('-')
    return [LANGUAGE_CODES[base] ?? base,...subtags].join('-')
  }
  return value
}

function labelFor(facet: ResearchFacet, raw: string, value: string): string {
  if (facet !== 'language') return raw.trim()
  if (value === 'mul') return 'Multiple languages (mul)'
  try { return `${displayNames?.of(value) ?? value} (${value})` }
  catch { return value }
}

function valuesFor(dataset: DatasetMetadata, facet: ResearchFacet): string[] {
  // These fields describe dataset coverage, never publisher nationality or
  // license terms. Only explicit fields of reviewed metadata are eligible.
  if (dataset.verification?.status !== 'verified') return []
  const values = facet === 'language' ? dataset.languages
    : facet === 'format' ? dataset.size?.file_formats : dataset.geographic_coverage
  return Array.isArray(values) ? values.filter((x): x is string => typeof x === 'string') : []
}

export function matchesResearchFacet(dataset: DatasetMetadata, facet: ResearchFacet, requested?: string | null): boolean {
  if (!requested) return true
  const expected = normalizeFacetValue(facet, requested)
  return Boolean(expected) && valuesFor(dataset, facet).some(value => normalizeFacetValue(facet,value) === expected)
}

export function getResearchFacetOptions(datasets: DatasetMetadata[], facet: ResearchFacet): ResearchFacetOption[] {
  const counts = new Map<string,ResearchFacetOption>()
  for (const dataset of datasets) {
    const seen = new Set<string>()
    for (const raw of valuesFor(dataset,facet)) {
      const value = normalizeFacetValue(facet,raw)
      if (!value || seen.has(value)) continue
      seen.add(value)
      const option = counts.get(value)
      if (option) option.count++
      else counts.set(value,{value,label:labelFor(facet,raw,value),count:1})
    }
  }
  return [...counts.values()].sort((a,b)=>a.label.localeCompare(b.label,'en') || a.value.localeCompare(b.value))
}
