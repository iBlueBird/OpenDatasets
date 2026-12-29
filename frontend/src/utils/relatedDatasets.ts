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
 * Returns 0 for the target itself; the resolver applies MIN_RELATED_SCORE.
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

type PostingIndex = Map<string, number[]>

function post(index: PostingIndex, key: string | undefined, candidate: number) {
  if (key === undefined) return
  const existing = index.get(key)
  if (existing) existing.push(candidate)
  else index.set(key, [candidate])
}

function forPrefixes(value: string, visit: (prefix: string) => void) {
  for (let i = value.indexOf('-'); i !== -1; i = value.indexOf('-', i + 1)) {
    if (i > 0) visit(value.slice(0, i))
  }
}

/** Reusable resolver for a validated immutable catalog snapshot (build generation).
 * Keeps the original scoring, reasons, and explicit deterministic en-US tie order.
 */
export function createRelatedDatasetResolver(catalog: DatasetMetadata[]) {
  const seenSlugs = new Set<string>()
  const prepared = new Map<DatasetMetadata, RelatedProfile>()
  const profiles: RelatedProfile[] = []
  const stem: PostingIndex = new Map(), doi: PostingIndex = new Map(), paper: PostingIndex = new Map()
  const references: PostingIndex = new Map(), tasks: PostingIndex = new Map(), modalities: PostingIndex = new Map()
  const categories: PostingIndex = new Map(), publishers: PostingIndex = new Map(), tags: PostingIndex = new Map()
  const ids: PostingIndex = new Map(), slugs: PostingIndex = new Map()
  const idPrefixes: PostingIndex = new Map(), slugPrefixes: PostingIndex = new Map()
  for (const candidate of catalog) {
    if (!candidate || seenSlugs.has(candidate.slug)) continue
    seenSlugs.add(candidate.slug)
    const profile = prepareRelatedDataset(candidate)
    prepared.set(candidate, profile)
    const index = profiles.length
    profiles.push(profile)
    if (profile.stem.length >= 3) post(stem, profile.stem, index)
    if (profile.doi) post(doi, profile.doi, index)
    if (profile.paper) post(paper, profile.paper, index)
    for (const url of profile.targetRefs) post(references, url, index)
    // Candidate label multiplicity is significant in the original score.
    for (const [key] of profile.taskLabels) post(tasks, key, index)
    for (const [key] of profile.modalityLabels) post(modalities, key, index)
    for (const category of profile.categories) post(categories, category, index)
    post(publishers, profile.publisher, index)
    for (const [key] of profile.tagLabels) post(tags, key, index)
    post(ids, candidate.id, index)
    post(slugs, candidate.slug, index)
    forPrefixes(candidate.id || '', key => post(idPrefixes, key, index))
    forPrefixes(candidate.slug || '', key => post(slugPrefixes, key, index))
  }
  // Broad task/category postings may still yield quadratic work across all targets.
  // Accumulate only exact matching features, without scoring unrelated pairs or
  // repeatedly traversing candidate metadata. Scratch allocation is O(N).
  return (target: DatasetMetadata, maxRecommendations = 4): DatasetMetadata[] => {
    const a = prepared.get(target) ?? prepareRelatedDataset(target)
    const limit = Math.max(0, Math.floor(maxRecommendations))
    if (limit === 0) return []
    const scores = new Float64Array(profiles.length)
    const flags = new Uint8Array(profiles.length)
    const touched: number[] = []
    const add = (i: number, value: number) => {
      if (!scores[i]) touched.push(i)
      scores[i] += value
    }
    const addPosting = (index: PostingIndex, key: string, score: number, flag = 0) => {
      for (const i of index.get(key) ?? []) {
        add(i, score)
        flags[i] |= flag
      }
    }
    const addPrefix = (i: number) => {
      if (flags[i] & 1) return
      flags[i] |= 1
      add(i, 35)
    }
    addPosting(stem, a.stem, 40, 1)
    for (const [value, exact, descendants] of [
      [target.slug, slugs, slugPrefixes],
      [target.id, ids, idPrefixes],
    ] as const) {
      if (!value) continue
      for (const i of descendants.get(value) ?? []) addPrefix(i)
      forPrefixes(value, prefix => {
        for (const i of exact.get(prefix) ?? []) addPrefix(i)
      })
    }
    addPosting(doi, a.doi, 50)
    addPosting(paper, a.paper, 45)
    for (const url of a.targetRefs) {
      for (const i of references.get(url) ?? []) {
        if (flags[i] & 2) continue
        flags[i] |= 2
        add(i, 30)
      }
    }
    for (const task of a.tasks) addPosting(tasks, task, 15, 4)
    for (const modality of a.modalities) addPosting(modalities, modality, 8, 4)
    for (const category of a.categories) addPosting(categories, category, 5)
    if (a.publisher && a.publisher !== 'unknown' && a.publisher !== 'community') {
      for (const i of publishers.get(a.publisher) ?? []) {
        if ((flags[i] & 4) || scores[i] >= 35) add(i, 10)
      }
    }
    for (const tag of a.tags) addPosting(tags, tag, 3)
    const top: { dataset: DatasetMetadata; score: number; index: number }[] = []
    const compare = (x: typeof top[number], y: typeof top[number]) =>
      y.score - x.score ||
      NAME_ORDER.compare(x.dataset.name, y.dataset.name) ||
      SLUG_ORDER.compare(x.dataset.slug, y.dataset.slug) || x.index - y.index
    for (const i of touched) {
      const score = scores[i]
      if (score < MIN_RELATED_SCORE || (top.length === limit && score < top[top.length - 1].score)) continue
      const candidate = profiles[i].dataset
      if (candidate.id === target.id || candidate.slug === target.slug ||
          (target.id && candidate.id && candidate.id.toLowerCase() === target.id.toLowerCase())) continue
      const entry = { dataset: candidate, score, index: i }
      if (top.length === limit && compare(entry, top[top.length - 1]) >= 0) continue
      const insertAt = top.findIndex(item => compare(entry, item) < 0)
      if (insertAt === -1) top.push(entry)
      else top.splice(insertAt, 0, entry)
      if (top.length > limit) top.pop()
    }
    return top.map(item => item.dataset)
  }
}
