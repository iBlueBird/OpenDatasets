import definitions from '../data/researchCollections.json'
import type { DatasetMetadata } from '../types/dataset'

export interface ResearchCollectionEntry {
  datasetSlug: string
  rationale: string
}

export interface ResearchCollection {
  slug: string
  title: string
  description: string
  researchNotes: string
  entries: ResearchCollectionEntry[]
}

export const researchCollections: ResearchCollection[] = definitions

export function getResearchCollection(slug: string | undefined) {
  return researchCollections.find((collection) => collection.slug === slug)
}

/** Keep curated order and preserve missing entries rather than silently hiding them. */
export function resolveCollectionEntries(collection: ResearchCollection, catalog: DatasetMetadata[]) {
  const bySlug = new Map(catalog.map((dataset) => [dataset.slug, dataset]))
  return collection.entries.map((entry) => ({
    ...entry,
    dataset: bySlug.get(entry.datasetSlug) ?? null,
  }))
}
