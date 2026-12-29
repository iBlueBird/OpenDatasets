import type { DatasetMetadata } from '../types/dataset'
import { matchesCategory, CATEGORIES } from './catalogTaxonomy.ts'

export const MIN_RELATED_SCORE = 15

export interface ScoredDataset {
  dataset: DatasetMetadata
  score: number
  reasons: string[]
}

/**
 * Normalize an identifier or slug for family stem extraction.
 * Strips release version suffixes (e.g. -v1, -v2, -10, -100, -1k, -21k, -mini, -tiny, -subset, -benchmark, -2024).
 */
export function extractFamilyStem(slugOrId: string): string {
  const clean = slugOrId.toLowerCase().trim()
  return clean
    .replace(
      /[-_](v?\d+(\.\d+)?k?|\d+k?|benchmark|subset|full|train|test|val|mini|tiny|base|large|part\d+|edition|\d{4})$/i,
      '',
    )
    .trim()
}

/**
 * Normalize URLs for comparison (case-insensitive, strip trailing slashes).
 */
function normalizeUrl(url: string | undefined): string {
  if (!url) return ''
  try {
    const parsed = new URL(url)
    return `${parsed.hostname.toLowerCase()}${parsed.pathname.replace(/\/+$/, '').toLowerCase()}`
  } catch {
    return url.trim().toLowerCase().replace(/\/+$/, '')
  }
}

/**
 * Normalize DOI string for comparison.
 */
function normalizeDoi(doi: string | undefined): string {
  if (!doi) return ''
  return doi
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\/(dx\.)?doi\.org\//i, '')
    .replace(/\/+$/, '')
}

const GENERIC_SOURCE_ROOTS = new Set(['github.com', 'huggingface.co'])
const GENERIC_TAGS = new Set(['dataset', 'open-data', 'machine-learning', 'ml', 'benchmark', 'evaluation'])
const NAME_ORDER = new Intl.Collator('en-US', { sensitivity: 'base' })
const SLUG_ORDER = new Intl.Collator('en-US')

function prepareRelatedDataset(dataset: DatasetMetadata) {
  return {
    dataset,
    stem: extractFamilyStem(dataset.slug || dataset.id),
    doi: normalizeDoi(dataset.citation?.doi),
    paper: normalizeUrl(dataset.citation?.paper_url),
    refs: (dataset.source_references || []).map((r) => normalizeUrl(r.url)),
    targetRefs: new Set((dataset.source_references || [])
      .map((r) => normalizeUrl(r.url))
      // normalizeUrl strips trailing slashes. Exclude only the exact provider roots,
      // never another host or path containing the provider's name.
      .filter((url) => url && !GENERIC_SOURCE_ROOTS.has(url))),
    tasks: new Set((dataset.tasks || []).map((t) => t.toLowerCase())),
    modalities: new Set((dataset.modalities || []).map((m) => m.toLowerCase())),
    taskLabels: (dataset.tasks || []).map((label) => [label.toLowerCase(), label] as const),
    modalityLabels: (dataset.modalities || []).map((label) => [label.toLowerCase(), label] as const),
    tagLabels: (dataset.tags || []).map((label) => [label.toLowerCase(), label] as const)
      .filter(([key]) => !GENERIC_TAGS.has(key)),
    categories: CATEGORIES.map((c) => c.id).filter((id) => matchesCategory(dataset, id)),
    publisher: dataset.publisher?.name?.trim().toLowerCase(),
    tags: new Set((dataset.tags || []).map((t) => t.toLowerCase()).filter((t) => !GENERIC_TAGS.has(t))),
  }
}

type RelatedProfile = ReturnType<typeof prepareRelatedDataset>

/**
 * Compute the relatedness score between a target dataset and a candidate dataset.
 * Returns 0 if candidate is the target or if score is below MIN_RELATED_SCORE.
 */
export function computeRelatednessScore(
  target: DatasetMetadata,
  candidate: DatasetMetadata,
): { score: number; reasons: string[] } {
  const reasons: string[] = []
  const score = scorePrepared(prepareRelatedDataset(target), prepareRelatedDataset(candidate), reasons)
  return { score, reasons }
}

/** Count overlaps with their original labels only when a caller needs reasons. */
function overlap(
  keys: Set<string>,
  labels: readonly (readonly [string, string])[],
  reason: string,
  reasons?: string[],
): number {
  let count = 0
  const matching = reasons ? [] as string[] : undefined
  for (const [key, label] of labels) {
    if (keys.has(key)) {
      count++
      matching?.push(label)
    }
  }
  if (matching?.length) reasons?.push(`${reason}: ${matching.join(', ')}`)
  return count
}

/** Shared score-only fast path avoids allocating explanations for each build-time pair. */
function scorePrepared(a: RelatedProfile, b: RelatedProfile, reasons?: string[]): number {
  const target = a.dataset
  const candidate = b.dataset
  if (candidate.id === target.id || candidate.slug === target.slug ||
      (target.id && candidate.id && candidate.id.toLowerCase() === target.id.toLowerCase())) return 0

  let score = 0
  if (a.stem.length >= 3 && a.stem === b.stem) {
    score += 40
    reasons?.push(`Shared dataset family stem: ${a.stem}`)
  } else if (
    (target.slug && candidate.slug &&
      (candidate.slug.startsWith(target.slug + '-') || target.slug.startsWith(candidate.slug + '-'))) ||
    (target.id && candidate.id &&
      (candidate.id.startsWith(target.id + '-') || target.id.startsWith(candidate.id + '-')))
  ) {
    score += 35
    reasons?.push('Direct prefix family match')
  }
  if (a.doi && a.doi === b.doi) {
    score += 50
    reasons?.push(`Shared citation DOI: ${a.doi}`)
  }
  if (a.paper && a.paper === b.paper) {
    score += 45
    reasons?.push('Shared primary paper URL')
  }
  for (const url of b.refs) {
    if (url && a.targetRefs.has(url)) {
      score += 30
      reasons?.push('Shared reference repository/archive URL')
      break
    }
  }
  const taskCount = overlap(a.tasks, b.taskLabels, 'Shared tasks', reasons)
  const modalityCount = overlap(a.modalities, b.modalityLabels, 'Shared modalities', reasons)
  score += taskCount * 15 + modalityCount * 8
  let categoryCount = 0
  const categories = reasons ? [] as string[] : undefined
  for (const category of a.categories) {
    if (b.categories.includes(category)) {
      categoryCount++
      categories?.push(category)
    }
  }
  score += categoryCount * 5
  if (categories?.length) reasons?.push(`Shared categories: ${categories.join(', ')}`)
  if (a.publisher && a.publisher === b.publisher && a.publisher !== 'unknown' && a.publisher !== 'community' &&
      (modalityCount > 0 || taskCount > 0 || score >= 35)) {
    score += 10
    reasons?.push(`Shared publisher: ${target.publisher.name}`)
  }
  score += overlap(a.tags, b.tagLabels, 'Shared tags', reasons) * 3
  return score
}

/**
 * Get up to `maxRecommendations` related datasets for a target dataset from the catalog.
 * Excludes target, prevents duplicates, enforces MIN_RELATED_SCORE threshold,
 * and uses deterministic ranking (score desc, name asc, slug asc).
 */
export function getRelatedDatasets(
  target: DatasetMetadata,
  catalog: DatasetMetadata[],
  maxRecommendations: number = 4,
): DatasetMetadata[] {
  if (!target || !catalog || catalog.length === 0) {
    return []
  }

  return createRelatedDatasetResolver(catalog)(target, maxRecommendations)
}

/** Reusable resolver for a validated immutable catalog snapshot (build generation).
 * Keeps the original scoring, reasons, and explicit deterministic en-US tie order.
 */
export function createRelatedDatasetResolver(catalog: DatasetMetadata[]) {
  const seenSlugs = new Set<string>()
  const prepared = new Map<DatasetMetadata, RelatedProfile>()
  for (const candidate of catalog) {
    if (!candidate || seenSlugs.has(candidate.slug)) continue
    seenSlugs.add(candidate.slug)
    prepared.set(candidate, prepareRelatedDataset(candidate))
  }

  return (target: DatasetMetadata, maxRecommendations = 4): DatasetMetadata[] => {
    const targetProfile = prepared.get(target) ?? prepareRelatedDataset(target)
    // Keep only the best K rather than sorting a potentially huge catalog on every page.
    // The normal detail generator requests K=4.
    const limit = Math.max(0, Math.floor(maxRecommendations))
    if (limit === 0) return []
    const top: { dataset: DatasetMetadata; score: number }[] = []
    const compare = (a: typeof top[number], b: typeof top[number]) =>
      b.score - a.score ||
      NAME_ORDER.compare(a.dataset.name, b.dataset.name) ||
      SLUG_ORDER.compare(a.dataset.slug, b.dataset.slug)
    for (const [candidate, profile] of prepared) {
      const score = scorePrepared(targetProfile, profile)
      if (score < MIN_RELATED_SCORE || (top.length === limit && score < top[top.length - 1].score)) continue
      const entry = { dataset: candidate, score }
      if (top.length === limit && compare(entry, top[top.length - 1]) >= 0) continue
      const insertAt = top.findIndex(item => compare(entry, item) < 0)
      if (insertAt === -1) top.push(entry)
      else top.splice(insertAt, 0, entry)
      if (top.length > limit) top.pop()
    }
    return top.map(item => item.dataset)
  }
}
