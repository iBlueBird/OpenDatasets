import type { CategoryId } from '../types/dataset'
import { CATEGORIES } from '../utils/catalogTaxonomy'
import { CATALOG_VERSION } from './catalogService'

export type HomeCategoryCounts = Readonly<Record<CategoryId, number>>

/**
 * Read the existing generated API v1 category listing. Never load the full
 * catalog just to decorate the homepage, or guess counts on an API failure.
 */
export async function fetchHomeCategoryCounts(signal?: AbortSignal): Promise<HomeCategoryCounts> {
  const response = await fetch(
    `${import.meta.env.BASE_URL}api/v1/categories.json?v=${CATALOG_VERSION}`,
    { headers: { Accept: 'application/json' }, signal },
  )
  if (!response.ok) throw new Error('Failed to load category counts')

  const data: unknown = await response.json()
  if (!Array.isArray(data) || data.length !== CATEGORIES.length) {
    throw new Error('Invalid category counts')
  }
  const knownIds = new Set<string>(CATEGORIES.map(category => category.id))
  const counts = new Map<string, number>()
  for (const entry of data) {
    if (typeof entry !== 'object' || entry === null || Array.isArray(entry)) {
      throw new Error('Invalid category counts')
    }
    const { id, dataset_count: count } = entry as Record<string, unknown>
    if (typeof id !== 'string' || !knownIds.has(id) || counts.has(id) ||
        typeof count !== 'number' || !Number.isSafeInteger(count) || count < 0) {
      throw new Error('Invalid category counts')
    }
    counts.set(id, count)
  }
  return Object.fromEntries(counts) as HomeCategoryCounts
}
