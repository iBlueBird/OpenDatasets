import type { DatasetMetadata } from '../types/dataset'
import { isValidHttpUrl } from '../utils/urlUtils'
import catalogVersion from '../data/catalogVersion.json'
import routes from '../seo/routes.json'

export interface FetchCatalogOptions {
  forceReload?: boolean
}

let catalogCache: DatasetMetadata[] | null = null
let inflightPromise: Promise<DatasetMetadata[]> | null = null

// One alias source shared by static SEO generation and client routing.
const DATASET_SLUG_ALIASES = new Map(Object.entries(routes.aliases))
export const CATALOG_VERSION = catalogVersion.version
const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/
const MAX_CACHED_DETAILS = 24

function resolveDatasetSlug(slug: string): string {
  const trimmed = slug.trim()
  return DATASET_SLUG_ALIASES.get(trimmed) ?? trimmed
}

function versionedDataUrl(path: string) {
  return `${import.meta.env.BASE_URL}data/${path}?v=${CATALOG_VERSION}`
}

export interface DatasetDetailSnapshot {
  version: string
  dataset: DatasetMetadata
  related: DatasetMetadata[]
}
const detailCache = new Map<string, DatasetDetailSnapshot>()
const detailInflight = new Map<string, Promise<DatasetDetailSnapshot | null>>()

/**
 * Lightweight runtime validation of essential dataset properties before rendering.
 * The Python JSON Schema (schemas/dataset.v1.schema.json) remains the canonical
 * full schema validation system.
 */
export function isValidDatasetRecord(record: unknown): record is DatasetMetadata {
  if (typeof record !== 'object' || record === null || Array.isArray(record)) {
    return false
  }

  const candidate = record as Record<string, unknown>

  // Essential string identifiers and titles
  if (typeof candidate.id !== 'string' || candidate.id.trim().length === 0) {
    return false
  }
  if (typeof candidate.slug !== 'string' || !SLUG_PATTERN.test(candidate.slug)) {
    return false
  }
  if (typeof candidate.name !== 'string' || candidate.name.trim().length === 0) {
    return false
  }
  if (typeof candidate.description !== 'string') {
    return false
  }
  if (!isValidHttpUrl(candidate.homepage_url)) {
    return false
  }

  // Publisher object
  if (
    typeof candidate.publisher !== 'object' ||
    candidate.publisher === null ||
    Array.isArray(candidate.publisher)
  ) {
    return false
  }
  const publisher = candidate.publisher as Record<string, unknown>
  if (typeof publisher.name !== 'string' || publisher.name.trim().length === 0) {
    return false
  }

  if (publisher.url !== undefined && !isValidHttpUrl(publisher.url)) {
    return false
  }

  // Modalities array (must contain at least one modality)
  if (!Array.isArray(candidate.modalities) || candidate.modalities.length === 0) {
    return false
  }

  // Tasks and tags arrays
  if (!Array.isArray(candidate.tasks)) {
    return false
  }
  if (!Array.isArray(candidate.tags)) {
    return false
  }

  // License object
  if (
    typeof candidate.license !== 'object' ||
    candidate.license === null ||
    Array.isArray(candidate.license)
  ) {
    return false
  }
  const license = candidate.license as Record<string, unknown>
  if (typeof license.status !== 'string' || typeof license.name !== 'string') {
    return false
  }

  if (license.url !== undefined && !isValidHttpUrl(license.url)) {
    return false
  }

  // Source references array
  if (!Array.isArray(candidate.source_references)) {
    return false
  }
  for (const reference of candidate.source_references) {
    if (
      typeof reference !== 'object' ||
      reference === null ||
      Array.isArray(reference) ||
      !isValidHttpUrl(reference.url) ||
      typeof reference.title !== 'string' ||
      typeof reference.type !== 'string'
    ) {
      return false
    }
  }

  // Citation links can also become external hrefs.
  if (candidate.citation !== undefined) {
    if (
      typeof candidate.citation !== 'object' ||
      candidate.citation === null ||
      Array.isArray(candidate.citation)
    ) {
      return false
    }
    const citation = candidate.citation as Record<string, unknown>
    if (citation.paper_url !== undefined && !isValidHttpUrl(citation.paper_url)) {
      return false
    }
    if (citation.doi !== undefined) {
      if (typeof citation.doi !== 'string') return false
      if (citation.doi.startsWith('http') && !isValidHttpUrl(citation.doi)) {
        return false
      }
    }
  }

  // Verification object
  if (
    typeof candidate.verification !== 'object' ||
    candidate.verification === null ||
    Array.isArray(candidate.verification)
  ) {
    return false
  }
  const verification = candidate.verification as Record<string, unknown>
  if (typeof verification.status !== 'string') {
    return false
  }

  return true
}

/**
 * Validates that data is a non-null array of valid dataset records.
 * Throws a descriptive Error if the data structure is malformed.
 */
export function validateCatalog(data: unknown): DatasetMetadata[] {
  if (!Array.isArray(data)) {
    throw new Error('Malformed dataset catalog: expected JSON array.')
  }

  for (let i = 0; i < data.length; i++) {
    const item = data[i]
    if (!isValidDatasetRecord(item)) {
      throw new Error(
        `Malformed dataset catalog: record at index ${i} is missing essential dataset properties.`,
      )
    }
  }

  return data as DatasetMetadata[]
}

/**
 * Fetch the dataset catalog from /data/catalog.json.
 * Validates the response at runtime and caches the result in-memory.
 */
export async function fetchCatalog(
  options: FetchCatalogOptions = {},
): Promise<DatasetMetadata[]> {
  if (options.forceReload) {
    catalogCache = null
  }

  if (catalogCache !== null) {
    return catalogCache
  }

  if (inflightPromise !== null) {
    return inflightPromise
  }

  inflightPromise = (async () => {
    try {
      const response = await fetch(versionedDataUrl('catalog.json'), {
        ...(options.forceReload ? { cache: 'reload' as const } : {}),
        headers: {
          Accept: 'application/json',
        },
      })

      if (!response.ok) {
        throw new Error(
          `Failed to load dataset catalog: HTTP ${response.status} (${response.statusText || 'Error'})`,
        )
      }

      let data: unknown
      try {
        data = await response.json()
      } catch (parseErr) {
        throw new Error(
          `Failed to parse dataset catalog: ${parseErr instanceof Error ? parseErr.message : 'Invalid JSON'}`,
          { cause: parseErr },
        )
      }

      const validated = validateCatalog(data)
      catalogCache = validated
      return catalogCache
    } finally {
      inflightPromise = null
    }
  })()

  return inflightPromise
}

/**
 * Retrieve the small generated count without transferring the full dataset catalog.
 * The count is derived from the exact same validated records at build time.
 */
export async function fetchCatalogCount(): Promise<number> {
  if (catalogCache !== null) return catalogCache.length
  const response = await fetch(versionedDataUrl('catalog-summary.json'), {
    headers: { Accept: 'application/json' },
  })
  if (!response.ok) throw new Error('Failed to load catalog summary')
  const data: unknown = await response.json()
  if (typeof data !== 'object' || data === null || !('dataset_count' in data) ||
      typeof data.dataset_count !== 'number' || !Number.isSafeInteger(data.dataset_count) ||
      data.dataset_count < 0) {
    throw new Error('Invalid catalog summary')
  }
  return data.dataset_count
}

/**
 * Fetch a single generated detail snapshot, including the same top four related
 * canonical records. Metadata and recommendations share a version and request.
 * Untrusted path input and snapshot contents are checked before rendering.
 */
export async function getDatasetDetail(
  slug: string | undefined | null,
  options: FetchCatalogOptions = {},
): Promise<DatasetDetailSnapshot | null> {
  if (typeof slug !== 'string') return null
  const canonical = resolveDatasetSlug(slug)
  if (!SLUG_PATTERN.test(canonical)) return null
  if (options.forceReload) detailCache.delete(canonical)
  const cached = detailCache.get(canonical)
  if (cached) {
    // Keep a bounded LRU; a long browsing session must not retain every detail.
    detailCache.delete(canonical)
    detailCache.set(canonical, cached)
    return cached
  }
  const existing = detailInflight.get(canonical)
  if (existing) return existing

  const pending = (async () => {
    const response = await fetch(
      versionedDataUrl(`datasets/${canonical}.json`),
      { headers: { Accept: 'application/json' }, ...(options.forceReload ? { cache: 'reload' as const } : {}) },
    )
    if (response.status === 404) return null
    if (!response.ok) throw new Error(`Failed to load dataset details: HTTP ${response.status}`)
    const value: unknown = await response.json()
    if (!value || typeof value !== 'object' || Array.isArray(value)) {
      throw new Error('Malformed dataset detail snapshot')
    }
    const snapshot = value as Partial<DatasetDetailSnapshot>
    if (snapshot.version !== CATALOG_VERSION) {
      throw new Error('Catalog version changed. Reload this page to refresh the catalog.')
    }
    if (!isValidDatasetRecord(snapshot.dataset) || snapshot.dataset.slug !== canonical ||
        !Array.isArray(snapshot.related) || snapshot.related.length > 4 ||
        snapshot.related.some(item => !isValidDatasetRecord(item) || item.slug === canonical ||
          item.id === snapshot.dataset?.id)) {
      throw new Error('Malformed dataset detail snapshot')
    }
    if (new Set(snapshot.related.map(item => item.id)).size !== snapshot.related.length ||
        new Set(snapshot.related.map(item => item.slug)).size !== snapshot.related.length) {
      throw new Error('Duplicate related dataset in detail snapshot')
    }
    return snapshot as DatasetDetailSnapshot
  })()
  detailInflight.set(canonical, pending)
  try {
    const snapshot = await pending
    if (snapshot && detailInflight.get(canonical) === pending) {
      detailCache.set(canonical, snapshot)
      if (detailCache.size > MAX_CACHED_DETAILS) {
        const oldest = detailCache.keys().next().value
        if (oldest !== undefined) detailCache.delete(oldest)
      }
    }
    return snapshot
  } finally {
    if (detailInflight.get(canonical) === pending) detailInflight.delete(canonical)
  }
}

/** Fast lookup for metadata consumers (such as document head generation). */
export async function getDatasetBySlug(
  slug: string | undefined | null,
  options: FetchCatalogOptions = {},
): Promise<DatasetMetadata | null> {
  if (typeof slug !== 'string') return null
  const canonical = resolveDatasetSlug(slug)
  if (!SLUG_PATTERN.test(canonical)) return null
  if (catalogCache && !options.forceReload) {
    return catalogCache.find((item) => item.slug === canonical) ?? null
  }
  return (await getDatasetDetail(canonical, options))?.dataset ?? null
}

/** Invalidate all in-memory metadata caches (primarily for tests). */
export function clearCatalogCache(): void {
  catalogCache = null
  inflightPromise = null
  detailCache.clear()
  detailInflight.clear()
}

/** Data-driven lookup, with no hardcoded list or full-catalog load on a deep link. */
export async function isDatasetSlugAsync(slug: string | null | undefined): Promise<boolean> {
  return (await getDatasetBySlug(slug)) !== null
}
