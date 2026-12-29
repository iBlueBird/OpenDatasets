/* eslint-disable no-control-regex -- Explicit control-character rejection is intentional for storage and safe exports. */
import type { DatasetMetadata } from '../types/dataset'

export interface Shortlist { id: string; name: string; slugs: string[] }
export const SHORTLIST_KEY = 'opendatasets_research_shortlists_v1'
export const SHORTLIST_EVENT = 'opendatasets-shortlists-changed'
const MAX_LISTS = 50
const MAX_ITEMS = 5000
const MAX_STORED_LENGTH = 2_000_000
const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/
const idPattern = /^[a-z0-9-]{1,100}$/

export function validShortlistName(value: string): string {
  const name = value.trim()
  if (!name || name.length > 80 || /[\x00-\x1f\x7f]/.test(name)) {
    throw new Error('Enter a name of 1–80 characters without control characters.')
  }
  return name
}

export function parseShortlists(raw: string | null): Shortlist[] {
  if (raw === null) return []
  if (raw.length > MAX_STORED_LENGTH) throw new Error('Stored shortlists exceed the local storage limit.')
  const result: unknown = JSON.parse(raw)
  if (!Array.isArray(result) || result.length > MAX_LISTS) throw new Error('Invalid shortlist storage.')
  const ids = new Set<string>()
  const names = new Set<string>()
  return result.map((entry) => {
    if (!entry || typeof entry !== 'object' || typeof entry.id !== 'string' ||
      !idPattern.test(entry.id) || typeof entry.name !== 'string' ||
      !Array.isArray(entry.slugs) || entry.slugs.length > MAX_ITEMS ||
      !entry.slugs.every((slug: unknown) => typeof slug === 'string' && slug.length <= 200 && slugPattern.test(slug))) {
      throw new Error('Invalid shortlist storage.')
    }
    const name = validShortlistName(entry.name)
    if (ids.has(entry.id) || names.has(name.toLowerCase())) throw new Error('Duplicate shortlist storage.')
    ids.add(entry.id)
    names.add(name.toLowerCase())
    return { id: entry.id, name, slugs: [...new Set<string>(entry.slugs)] }
  })
}

export function readShortlists(): Shortlist[] {
  if (typeof window === 'undefined') return []
  return parseShortlists(window.localStorage.getItem(SHORTLIST_KEY))
}

export type ShortlistAction =
  | { type: 'create'; id: string; name: string }
  | { type: 'rename'; id: string; name: string }
  | { type: 'delete'; id: string }
  | { type: 'toggle'; id: string; slug: string }
  | { type: 'add'; id: string; slugs: string[] }

export function changeShortlists(lists: Shortlist[], action: ShortlistAction): Shortlist[] {
  if (action.type === 'create') {
    if (lists.length >= MAX_LISTS) throw new Error('Limit reached: 50 shortlists.')
    const name = validShortlistName(action.name)
    if (lists.some(list => list.id === action.id || list.name.toLowerCase() === name.toLowerCase())) {
      throw new Error('A shortlist with this name already exists.')
    }
    return [...lists, { id: action.id, name, slugs: [] }]
  }
  const list = lists.find(item => item.id === action.id)
  if (!list) throw new Error('This shortlist no longer exists.')
  if (action.type === 'delete') return lists.filter(item => item.id !== action.id)
  let next: Shortlist
  if (action.type === 'rename') {
    const name = validShortlistName(action.name)
    if (lists.some(item => item.id !== list.id && item.name.toLowerCase() === name.toLowerCase())) {
      throw new Error('A shortlist with this name already exists.')
    }
    next = { ...list, name }
  } else {
    const slugs = action.type === 'add' ? [...new Set([...list.slugs, ...action.slugs])]
      : list.slugs.includes(action.slug) ? list.slugs.filter(s => s !== action.slug)
      : [...list.slugs, action.slug]
    if (slugs.length > MAX_ITEMS) throw new Error('Limit reached: 5,000 datasets per shortlist.')
    next = { ...list, slugs }
  }
  return lists.map(item => item.id === next.id ? next : item)
}

export function storeShortlistAction(action: ShortlistAction): Shortlist[] {
  const next = changeShortlists(readShortlists(), action)
  const serialized = JSON.stringify(next)
  const validated = parseShortlists(serialized)
  window.localStorage.setItem(SHORTLIST_KEY, serialized)
  window.dispatchEvent(new Event(SHORTLIST_EVENT))
  return validated
}

export type WorkspaceExportFormat = 'json' | 'csv' | 'bibtex'

export function resolveSelection(catalog: DatasetMetadata[], slugs: string[]) {
  const bySlug = new Map(catalog.map(record => [record.slug, record]))
  const records: DatasetMetadata[] = []
  const missingSlugs: string[] = []
  for (const slug of new Set(slugs)) {
    const record = bySlug.get(slug)
    if (record) records.push(record)
    else missingSlugs.push(slug)
  }
  return { records, missingSlugs }
}

/** Always quote CSV cells; prevent formulas even after leading whitespace/control characters. */
export function csvCell(value: unknown): string {
  let text = typeof value === 'string' ? value : value == null ? '' : JSON.stringify(value)
  if (/^[\s\uFEFF\u0000-\u001f]*[=+\-@＝＋－＠]/u.test(text) || /^[\t\r\n]/.test(text)) text = "'" + text
  return '"' + text.replace(/"/g, '""') + '"'
}

const CSV_FIELDS = ['catalog_version', 'selection_name', 'id', 'slug', 'name', 'homepage_url',
  'publisher', 'license', 'citation', 'source_references', 'record_json'] as const

export function makeWorkspaceExport(format: WorkspaceExportFormat, catalog: DatasetMetadata[], slugs: string[],
  name: string, version: string): { content: string; extension: string; mime: string; warning: string | null } {
  const { records, missingSlugs } = resolveSelection(catalog, slugs)
  if (!records.length) throw new Error('No available datasets to export.')
  const unavailable = missingSlugs.length ? `${missingSlugs.length} selected dataset(s) are unavailable in this catalog.` : ''
  if (format === 'json') {
    return { extension: 'json', mime: 'application/json', warning: unavailable || null,
      content: JSON.stringify({ format_version: '1.0', catalog_version: version,
        selection_name: name, selection: records.map(({ id, slug }) => ({ id, slug })),
        missing_slugs: missingSlugs, records }, null, 2) + '\n' }
  }
  if (format === 'csv') {
    const rows = records.map(record => [version, name, record.id, record.slug, record.name,
      record.homepage_url, record.publisher, record.license, record.citation, record.source_references, record])
    return { extension: 'csv', mime: 'text/csv;charset=utf-8', warning: unavailable || null,
      content: [CSV_FIELDS, ...rows].map(row => row.map(csvCell).join(',')).join('\r\n') + '\r\n' }
  }
  const supplied = records.filter(record => record.citation?.bibtex?.trim())
  const missing = records.filter(record => !record.citation?.bibtex?.trim())
  if (!supplied.length) throw new Error(`No supplied BibTeX citations for the ${records.length} available dataset(s).`)
  const safeComment = (value: string) => value.replace(/[\r\n\x00-\x1f\x7f]/g, ' ')
  const comments = [`% OpenDatasets catalog version: ${safeComment(version)}`,
    ...supplied.flatMap(record => [
      `% Dataset: ${safeComment(record.id)} / ${safeComment(record.slug)}`,
      ...record.source_references.map(source => `% Source: ${safeComment(source.url)}`),
    ]),
    ...missing.map(record => `% No supplied BibTeX: ${safeComment(record.slug)}`),
    ...missingSlugs.map(slug => `% Unavailable: ${safeComment(slug)}`)]
  const warning = [unavailable, missing.length ? `${missing.length} dataset(s) have no supplied BibTeX; omitted. Check citations and duplicate citation keys before use.` :
    'Check supplied citations and duplicate citation keys before use.'].filter(Boolean).join(' ')
  return { extension: 'bib', mime: 'text/plain;charset=utf-8', warning,
    content: comments.join('\n') + '\n\n' + supplied.map(record => record.citation!.bibtex!.trim()).join('\n\n') + '\n' }
}
