import type { CategoryId, LicenseStatus } from '../types/dataset'
import { CATEGORIES, VALID_LICENSE_STATUSES } from './catalogTaxonomy.ts'
import { normalizeFacetValue } from './searchFacets.ts'

export type SortOption =
  | 'default'
  | 'name-asc'
  | 'name-desc'
  | 'year-desc'
  | 'year-asc'
  | 'samples-desc'
  | 'samples-asc'

export interface SortOptionDefinition {
  id: SortOption
  label: string
}

export const SORT_OPTIONS: SortOptionDefinition[] = [
  { id: 'default', label: 'Default Order' },
  { id: 'name-asc', label: 'Name (A–Z)' },
  { id: 'name-desc', label: 'Name (Z–A)' },
  { id: 'year-desc', label: 'Newest Publication' },
  { id: 'year-asc', label: 'Oldest Publication' },
  { id: 'samples-desc', label: 'Largest Sample Count' },
  { id: 'samples-asc', label: 'Smallest Sample Count' },
]

export const VALID_SORT_OPTIONS: readonly SortOption[] = [
  'default',
  'name-asc',
  'name-desc',
  'year-desc',
  'year-asc',
  'samples-desc',
  'samples-asc',
]

export interface FilterState {
  searchQuery: string
  category: CategoryId | null
  modality: string
  task: string
  license: LicenseStatus | ''
  year: string
  language: string
  format: string
  geo: string
  sort: SortOption
}

export const DEFAULT_FILTER_STATE: FilterState = {
  searchQuery: '',
  category: null,
  modality: '',
  task: '',
  license: '',
  year: '',
  language: '',
  format: '',
  geo: '',
  sort: 'default',
}

/**
 * Determine whether any valid discovery criteria are currently active.
 * Used by Explore and Results pages to conditionally display dataset results.
 */
export function hasActiveFilterCriteria(filters: FilterState): boolean {
  return Boolean(
    filters.searchQuery.trim().length > 0 ||
      Boolean(filters.category) ||
      Boolean(filters.modality) ||
      Boolean(filters.task) ||
      Boolean(filters.license) ||
      Boolean(filters.year) || Boolean(filters.language) || Boolean(filters.format) || Boolean(filters.geo),
  )
}

/**
 * Safely parse and sanitize URL search parameters into a valid FilterState.
 * Invalid or unknown parameter values are ignored or sanitized to their defaults.
 */
export function parseFilterParams(
  searchParams: URLSearchParams | string,
): FilterState {
  const params =
    typeof searchParams === 'string'
      ? new URLSearchParams(searchParams)
      : searchParams

  // 1. Search Query
  const rawQ = params.get('q')
  const searchQuery = rawQ && rawQ.trim().length > 0 ? rawQ.slice(0, 240) : ''

  // 2. Category
  const rawCategory = params.get('category')?.trim().toLowerCase()
  const category =
    rawCategory && CATEGORIES.some((c) => c.id === rawCategory)
      ? (rawCategory as CategoryId)
      : null

  // 3. Modality (lowercase alphanumeric and hyphens)
  const rawModality = params.get('modality')?.trim().toLowerCase()
  const modality =
    rawModality && /^[a-z0-9-]+$/.test(rawModality) ? rawModality : ''

  // 4. Task (lowercase alphanumeric and hyphens)
  const rawTask = params.get('task')?.trim().toLowerCase()
  const task =
    rawTask && /^[a-z0-9-]+$/.test(rawTask) ? rawTask : ''

  // 5. License (must be a recognized LicenseStatus)
  const rawLicense = params.get('license')?.trim().toLowerCase()
  const license =
    rawLicense && (VALID_LICENSE_STATUSES as readonly string[]).includes(rawLicense)
      ? (rawLicense as LicenseStatus)
      : ''

  // 6. Published Year (4-digit string)
  const rawYear = params.get('year')?.trim()
  const year = rawYear && /^[0-9]{4}$/.test(rawYear) ? rawYear : ''

  // 7. Sort Option
  const rawSort = params.get('sort')?.trim().toLowerCase()
  const sort =
    rawSort && (VALID_SORT_OPTIONS as readonly string[]).includes(rawSort)
      ? (rawSort as SortOption)
      : 'default'

  return {
    searchQuery,
    category,
    modality,
    task,
    license,
    year,
    language: normalizeFacetValue('language', params.get('language') ?? ''),
    format: normalizeFacetValue('format', params.get('format') ?? ''),
    geo: normalizeFacetValue('geo', params.get('geo') ?? ''),
    sort,
  }
}

/**
 * Serialize FilterState into URLSearchParams, preserving unrelated query parameters
 * and removing empty/default parameters.
 */
export function serializeFilterParams(
  filters: Partial<FilterState>,
  existingParams?: URLSearchParams | string,
): URLSearchParams {
  const params = new URLSearchParams(
    typeof existingParams === 'string'
      ? existingParams
      : existingParams?.toString() || '',
  )

  // 1. Search Query
  if (filters.searchQuery !== undefined) {
    if (filters.searchQuery.trim().length > 0) {
      params.set('q', filters.searchQuery.slice(0, 240))
    } else {
      params.delete('q')
    }
  }

  // 2. Category
  if (filters.category !== undefined) {
    if (filters.category && CATEGORIES.some((c) => c.id === filters.category)) {
      params.set('category', filters.category)
    } else {
      params.delete('category')
    }
  }

  // 3. Modality
  if (filters.modality !== undefined) {
    if (filters.modality && filters.modality.trim().length > 0) {
      params.set('modality', filters.modality.trim().toLowerCase())
    } else {
      params.delete('modality')
    }
  }

  // 4. Task
  if (filters.task !== undefined) {
    if (filters.task && filters.task.trim().length > 0) {
      params.set('task', filters.task.trim().toLowerCase())
    } else {
      params.delete('task')
    }
  }

  // 5. License
  if (filters.license !== undefined) {
    if (
      filters.license &&
      (VALID_LICENSE_STATUSES as readonly string[]).includes(filters.license)
    ) {
      params.set('license', filters.license)
    } else {
      params.delete('license')
    }
  }

  // 6. Year
  if (filters.year !== undefined) {
    if (filters.year && /^[0-9]{4}$/.test(filters.year.trim())) {
      params.set('year', filters.year.trim())
    } else {
      params.delete('year')
    }
  }

  for (const facet of ['language', 'format', 'geo'] as const) {
    if (filters[facet] === undefined) continue
    const value = normalizeFacetValue(facet, filters[facet] ?? '')
    if (value) params.set(facet, value)
    else params.delete(facet)
  }

  // 7. Sort Option
  if (filters.sort !== undefined) {
    if (
      filters.sort &&
      filters.sort !== 'default' &&
      (VALID_SORT_OPTIONS as readonly string[]).includes(filters.sort)
    ) {
      params.set('sort', filters.sort)
    } else {
      params.delete('sort')
    }
  }

  return params
}
