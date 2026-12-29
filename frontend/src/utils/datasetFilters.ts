import { matchesLexicalSearch, searchRelevance, prepareSearchCatalog } from './searchEngine.ts'
import { matchesResearchFacet } from './searchFacets.ts'
import type {
  CategoryId,
  DatasetMetadata,
  DatasetModality,
  LicenseStatus,
} from '../types/dataset'

import { CATEGORIES, matchesCategory } from './catalogTaxonomy.ts'
import type { SortOption } from './filterParams.ts'
export * from './catalogTaxonomy.ts'
export * from './filterParams.ts'

/** Match the shared weighted lexical engine for all search entry points. */
export function matchesSearch(dataset: DatasetMetadata, query: string): boolean {
  return matchesLexicalSearch(dataset, query)
}

export function matchesModality(
  dataset: DatasetMetadata,
  modality: DatasetModality | string | null,
): boolean {
  if (!modality) {
    return true
  }
  const modalities = Array.isArray(dataset.modalities) ? dataset.modalities : []
  return modalities.includes(modality as DatasetModality)
}

export function matchesTask(dataset: DatasetMetadata, task: string | null): boolean {
  if (!task) {
    return true
  }
  const tasks = Array.isArray(dataset.tasks) ? dataset.tasks : []
  return tasks.includes(task)
}

/**
 * Determine if a dataset matches a selected license status filter.
 * Accurately differentiates between open, non-commercial, public domain,
 * custom permissive, proprietary, and unspecified/unknown statuses.
 */
export function matchesLicense(
  dataset: DatasetMetadata,
  licenseStatus: LicenseStatus | string | null,
): boolean {
  if (!licenseStatus) {
    return true
  }
  const status = dataset.license?.status
  if (!status) {
    return licenseStatus === 'unknown' || licenseStatus === 'unspecified_by_source'
  }
  return status === licenseStatus
}

/**
 * Determine if a dataset matches a selected publication year filter.
 * Uses the verified dates.published field. If no year filter is provided,
 * returns true (records with missing years remain visible when no year filter is active).
 * When a year filter is active, only records with verified matching publication year are included.
 */
export function matchesYear(dataset: DatasetMetadata, year: string | null): boolean {
  if (!year) {
    return true
  }
  const published = dataset.dates?.published
  if (!published || typeof published !== 'string') {
    return false
  }
  return published.startsWith(year)
}

export interface DatasetFilterCriteria {
  searchQuery?: string
  category?: CategoryId | null
  modality?: string | null
  task?: string | null
  license?: LicenseStatus | string | null
  year?: string | null
  language?: string | null
  format?: string | null
  geo?: string | null
}

/**
 * Filter a list of datasets applying search, category, modality, task, license, and year constraints together.
 */
export function filterDatasets(
  datasets: DatasetMetadata[],
  criteria: DatasetFilterCriteria,
): DatasetMetadata[] {
  const {
    searchQuery = '',
    category = null,
    modality = null,
    task = null,
    license = null,
    year = null,
    language = null,
    format = null,
    geo = null,
  } = criteria

  prepareSearchCatalog(datasets, searchQuery)
  return datasets.filter((dataset) => {
    if (!matchesCategory(dataset, category)) {
      return false
    }
    if (!matchesModality(dataset, modality)) {
      return false
    }
    if (!matchesTask(dataset, task)) {
      return false
    }
    if (!matchesLicense(dataset, license)) {
      return false
    }
    if (!matchesYear(dataset, year)) {
      return false
    }
    return matchesResearchFacet(dataset, 'language', language)
      && matchesResearchFacet(dataset, 'format', format)
      && matchesResearchFacet(dataset, 'geo', geo)
      && matchesSearch(dataset, searchQuery)
  })
}

/**
 * Calculate the count of datasets belonging to each category.
 */
export function countDatasetsPerCategory(
  datasets: DatasetMetadata[],
): Record<CategoryId, number> {
  const counts: Record<CategoryId, number> = {
    'computer-vision': 0,
    'natural-language-processing': 0,
    'audio-speech': 0,
    'tabular-time-series': 0,
    'multimodal-generative': 0,
    'evaluation-benchmarks': 0,
    'graph': 0,
  }

  for (const ds of datasets) {
    for (const cat of CATEGORIES) {
      if (matchesCategory(ds, cat.id)) {
        counts[cat.id] += 1
      }
    }
  }

  return counts
}

export function getAvailableModalities(datasets: DatasetMetadata[]): string[] {
  const set = new Set<string>()
  for (const ds of datasets) {
    if (Array.isArray(ds.modalities)) {
      for (const m of ds.modalities) {
        if (m) set.add(m)
      }
    }
  }
  return Array.from(set).sort()
}

export function getAvailableTasks(datasets: DatasetMetadata[]): string[] {
  const set = new Set<string>()
  for (const ds of datasets) {
    if (Array.isArray(ds.tasks)) {
      for (const t of ds.tasks) {
        if (t) set.add(t)
      }
    }
  }
  return Array.from(set).sort()
}

/**
 * Derive available license statuses directly from the catalog metadata.
 */
export function getAvailableLicenseStatuses(datasets: DatasetMetadata[]): LicenseStatus[] {
  const set = new Set<LicenseStatus>()
  for (const ds of datasets) {
    if (ds.license?.status) {
      set.add(ds.license.status)
    } else {
      set.add('unknown')
    }
  }

  const preferredOrder: LicenseStatus[] = [
    'verified_open',
    'public_domain',
    'verified_non_commercial',
    'custom_permissive',
    'unspecified_by_source',
    'proprietary',
    'unknown',
  ]

  const result: LicenseStatus[] = []
  for (const status of preferredOrder) {
    if (set.has(status)) {
      result.push(status)
      set.delete(status)
    }
  }
  const remaining = Array.from(set).sort()
  return [...result, ...remaining]
}

/**
 * Extract available publication years from catalog datasets.
 * Returns unique 4-digit years sorted in descending chronological order.
 */
export function getAvailablePublicationYears(datasets: DatasetMetadata[]): string[] {
  const yearSet = new Set<string>()
  for (const ds of datasets) {
    const published = ds.dates?.published
    if (published && typeof published === 'string' && /^[0-9]{4}/.test(published)) {
      yearSet.add(published.slice(0, 4))
    }
  }
  return Array.from(yearSet).sort((a, b) => b.localeCompare(a))
}

/** Catalog-wide counts, independent of the active query. Multi-valued
 * modality/task values count each dataset once; missing years are omitted. */
export function getCatalogFacetCounts(datasets: DatasetMetadata[]) {
  const modality = new Map<string,number>(), task = new Map<string,number>()
  const license = new Map<string,number>(), year = new Map<string,number>()
  const add = (map: Map<string,number>, value: string) => map.set(value, (map.get(value) ?? 0) + 1)
  for (const dataset of datasets) {
    for (const value of new Set(Array.isArray(dataset.modalities) ? dataset.modalities : [])) if (value) add(modality,value)
    for (const value of new Set(Array.isArray(dataset.tasks) ? dataset.tasks : [])) if (value) add(task,value)
    add(license,dataset.license?.status || 'unknown')
    const published = dataset.dates?.published
    if (published && /^[0-9]{4}(?:-|$)/.test(published)) add(year,published.slice(0,4))
  }
  return { modality, task, license, year }
}

/**
 * Helper to extract 4-digit publication year as a number from published dates or BibTeX.
 */
export function getDatasetNumericYear(dataset: DatasetMetadata): number | null {
  if (dataset.dates?.published) {
    const match = dataset.dates.published.match(/\b(\d{4})\b/)
    if (match) return parseInt(match[1], 10)
  }
  if (dataset.citation?.bibtex) {
    const match = dataset.citation.bibtex.match(/year\s*=\s*[{"]?(\d{4})[}"]?/i)
    if (match) return parseInt(match[1], 10)
  }
  return null
}

/**
 * Helper to extract total sample count as a number.
 */
export function getDatasetSampleCount(dataset: DatasetMetadata): number | null {
  const total = dataset.sample_count?.total
  if (typeof total === 'number' && !Number.isNaN(total)) {
    return total
  }
  return null
}

/** Shared relevance score for matching and ranking. */
export function computeSearchRelevance(dataset: DatasetMetadata, query: string): number {
  return searchRelevance(dataset, query)
}

/**
 * Sorts datasets according to requested SortOption.
 * Non-mutating, stable tie-breaking, with missing values placed last.
 * When sort is 'default' and a non-empty searchQuery is provided, sorts by relevance descending.
 */
export function sortDatasets(
  datasets: DatasetMetadata[],
  sort: SortOption = 'default',
  searchQuery?: string,
): DatasetMetadata[] {
  const cleanQuery = searchQuery?.trim() || ''

  if (sort === 'default') {
    if (!cleanQuery) {
      return datasets.slice()
    }

    // Default sort with non-empty search query: order by search relevance descending,
    // with deterministic tie-breaking (alphabetically by name, then slug).
    return datasets.map(dataset => ({ dataset, score: computeSearchRelevance(dataset, cleanQuery) }))
      .sort((a, b) => b.score - a.score
        || a.dataset.name.localeCompare(b.dataset.name, undefined, { sensitivity: 'base' })
        || a.dataset.slug.localeCompare(b.dataset.slug))
      .map(item => item.dataset)
  }

  return [...datasets].sort((a, b) => {
    switch (sort) {
      case 'name-asc': {
        const cmp = a.name.localeCompare(b.name, undefined, { sensitivity: 'base' })
        return cmp !== 0 ? cmp : a.slug.localeCompare(b.slug)
      }
      case 'name-desc': {
        const cmp = b.name.localeCompare(a.name, undefined, { sensitivity: 'base' })
        return cmp !== 0 ? cmp : a.slug.localeCompare(b.slug)
      }
      case 'year-desc': {
        const yearA = getDatasetNumericYear(a)
        const yearB = getDatasetNumericYear(b)
        if (yearA !== null && yearB !== null) {
          return yearB !== yearA ? yearB - yearA : a.name.localeCompare(b.name)
        }
        if (yearA !== null) return -1
        if (yearB !== null) return 1
        return a.name.localeCompare(b.name)
      }
      case 'year-asc': {
        const yearA = getDatasetNumericYear(a)
        const yearB = getDatasetNumericYear(b)
        if (yearA !== null && yearB !== null) {
          return yearA !== yearB ? yearA - yearB : a.name.localeCompare(b.name)
        }
        if (yearA !== null) return -1
        if (yearB !== null) return 1
        return a.name.localeCompare(b.name)
      }
      case 'samples-desc': {
        const countA = getDatasetSampleCount(a)
        const countB = getDatasetSampleCount(b)
        if (countA !== null && countB !== null) {
          return countB !== countA ? countB - countA : a.name.localeCompare(b.name)
        }
        if (countA !== null) return -1
        if (countB !== null) return 1
        return a.name.localeCompare(b.name)
      }
      case 'samples-asc': {
        const countA = getDatasetSampleCount(a)
        const countB = getDatasetSampleCount(b)
        if (countA !== null && countB !== null) {
          return countA !== countB ? countA - countB : a.name.localeCompare(b.name)
        }
        if (countA !== null) return -1
        if (countB !== null) return 1
        return a.name.localeCompare(b.name)
      }
      default:
        return 0
    }
  })
}
