import type { DatasetMetadata } from '../types/dataset'

/** Bounded Unicode lexical search. Catalog input is immutable after fetch. */
const MAX_QUERY_CHARS = 240
const MAX_QUERY_TERMS = 16

export function normalizeSearchText(value: string): string {
  return value.normalize('NFKC').toLowerCase().match(/\bc(?:\+\+|#)|[\p{L}\p{M}\p{N}]+/gu)?.join(' ') ?? ''
}

function compact(text: string): string {
  return text.replaceAll(' ', '')
}

const ALIAS_GROUPS: readonly (readonly string[])[] = [
  ['bangla', 'bengali', 'বাংলা'],
  ['tumor', 'tumour'],
  ['emotion', 'emotions', 'আবেগ'],
  ['sentiment', 'sentiment analysis'],
  ['natural language processing', 'nlp'],
  ['computer vision', 'cv', 'vision'],
  ['automatic speech recognition', 'speech recognition', 'asr', 'speech to text'],
  ['optical character recognition', 'ocr'],
  ['question answering', 'qa'],
  ['visual question answering', 'vqa'],
  ['named entity recognition', 'ner'],
  ['retrieval augmented generation', 'rag'],
  ['magnetic resonance imaging', 'mri'],
  ['chest x ray', 'chest radiograph', 'chest xray', 'cxr'],
  ['electrocardiogram', 'ecg'],
  ['graph neural network', 'gnn'],
  ['remote sensing', 'earth observation'],
  ['time series', 'timeseries'],
  ['forecast', 'forecasting'],
]

const aliases = new Map<string, readonly string[]>()
for (const group of ALIAS_GROUPS) for (const term of group) aliases.set(term, group)

const languageNames: Record<string, string> = {
  bn: 'bangla bengali বাংলা', ben: 'bangla bengali বাংলা',
  en: 'english', eng: 'english', hi: 'hindi', hin: 'hindi',
  ar: 'arabic', ara: 'arabic', zh: 'chinese mandarin', zho: 'chinese mandarin',
  es: 'spanish', spa: 'spanish', fr: 'french', fra: 'french',
  de: 'german', deu: 'german', ur: 'urdu', urd: 'urdu',
}

type FieldKind = 'identity' | 'task' | 'tag' | 'publisher' | 'metadata' | 'description'
interface Field { kind: FieldKind; text: string; compact: string; weight: number }
interface Document {
  fields: Field[]
  words: Map<string, number>
  typoWords: Map<string, number>
  identities: string[]
  literalText: string
  compactText: string
}

const WEIGHTS: Record<FieldKind, number> = {
  identity: 240, task: 110, tag: 95, publisher: 65, metadata: 60, description: 25,
}
const documents = new WeakMap<DatasetMetadata, Document>()

function strings(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((x): x is string => typeof x === 'string') : []
}

function documentFor(dataset: DatasetMetadata): Document {
  const cached = documents.get(dataset)
  if (cached) return cached
  const fields: Field[] = []
  const words = new Map<string, number>()
  const typoWords = new Map<string, number>()
  function add(kind: FieldKind, raw: unknown) {
    if (typeof raw !== 'string') return
    const text = normalizeSearchText(raw)
    if (!text) return
    const weight = WEIGHTS[kind]
    fields.push({ kind, text, compact: compact(text), weight })
    for (const token of text.split(' ')) {
      words.set(token, Math.max(words.get(token) ?? 0, weight))
      // Do not typo-match body text (too noisy and expensive).
      if (kind === 'identity' || kind === 'task' || kind === 'tag') {
        typoWords.set(token, Math.max(typoWords.get(token) ?? 0, weight))
      }
    }
  }
  for (const value of [dataset.name, dataset.id, dataset.slug]) add('identity', value)
  for (const value of strings(dataset.tasks)) add('task', value)
  for (const value of strings(dataset.tags)) add('tag', value)
  add('publisher', dataset.publisher?.name)
  for (const value of strings(dataset.modalities)) add('metadata', value)
  if (dataset.verification?.status === 'verified') {
    for (const value of strings(dataset.languages)) {
      add('metadata', value)
      add('metadata', languageNames[value.toLowerCase()])
    }
    for (const value of strings(dataset.geographic_coverage)) add('metadata', value)
    for (const value of strings(dataset.size?.file_formats)) add('metadata', value)
  }
  add('metadata', dataset.citation?.paper_title)
  add('metadata', dataset.license?.spdx_id)
  add('description', dataset.description)
  const doc = { fields, words, typoWords,
    identities: fields.filter(f => f.kind === 'identity').map(f => f.compact),
    literalText: fields.map(f => f.text).join('\0'),
    compactText: fields.filter(f => f.kind === 'identity' || f.kind === 'task' || f.kind === 'tag').map(f => f.compact).join('\0'),
  }
  documents.set(dataset, doc)
  return doc
}

interface Lexicon {
  cursor: number
  records: WeakSet<DatasetMetadata>
  words: Map<string, DatasetMetadata[]>
  typoWords: Set<string>
  identities: Map<string, DatasetMetadata[]>
}
const lexicons = new WeakMap<DatasetMetadata[], Lexicon>()
interface Expansion { prefixes: string[]; typos: string[] }

interface Query {
  raw: string
  text: string
  compact: string
  groups: string[][]
  scores: WeakMap<DatasetMetadata, number>
  lexicon?: Lexicon
  expansions: Map<string, Expansion>
  candidates?: Set<DatasetMetadata>
}
let recentQuery: Query | undefined

function compile(raw: string): Query {
  if (recentQuery?.raw === raw) return recentQuery
  const text = normalizeSearchText(raw.slice(0, MAX_QUERY_CHARS))
  const tokens = text.split(' ').filter(Boolean).slice(0, MAX_QUERY_TERMS)
  const groups: string[][] = []
  // Greedy longest known phrase. Single words remain independent AND terms.
  for (let i = 0; i < tokens.length;) {
    let term = tokens[i]
    let len = 1
    for (let n = Math.min(4, tokens.length - i); n > 1; n--) {
      const candidate = tokens.slice(i, i+n).join(' ')
      if (aliases.has(candidate)) { term = candidate; len = n; break }
    }
    groups.push([term, ...(aliases.get(term) ?? []).filter(x => x !== term)])
    i += len
  }
  recentQuery = { raw, text: tokens.join(' '), compact: compact(tokens.join(' ')), groups, scores: new WeakMap(), expansions: new Map() }
  return recentQuery
}

/** Cache vocabulary once per immutable catalog, then expand a query once.
 * This keeps typo/prefix matching out of the per-record hot path. */
function lexiconFor(datasets: DatasetMetadata[], batch = Infinity): Lexicon {
  let lexicon = lexicons.get(datasets)
  if (!lexicon) {
    lexicon = { cursor: 0, records: new WeakSet(), words: new Map(), typoWords: new Set(), identities: new Map() }
    lexicons.set(datasets, lexicon)
  }
  function post(map: Map<string,DatasetMetadata[]>, key: string, dataset: DatasetMetadata) {
    const items = map.get(key)
    if (items) items.push(dataset)
    else map.set(key,[dataset])
  }
  const end = Math.min(datasets.length, lexicon.cursor + batch)
  for (; lexicon.cursor < end; lexicon.cursor++) {
    const dataset = datasets[lexicon.cursor]
    lexicon.records.add(dataset)
    const doc = documentFor(dataset)
    for (const word of doc.words.keys()) post(lexicon.words,word,dataset)
    for (const word of doc.typoWords.keys()) lexicon.typoWords.add(word)
    for (const name of new Set(doc.identities)) post(lexicon.identities,name,dataset)
  }
  return lexicon
}

/** Warm in small idle slices. A query completes any remainder synchronously. */
export function warmSearchCatalog(datasets: DatasetMetadata[]): boolean {
  return datasets.length === 0 || lexiconFor(datasets, 48).cursor === datasets.length
}

export function prepareSearchCatalog(datasets: DatasetMetadata[], rawQuery: string): void {
  if (!rawQuery.trim()) return
  const q = compile(rawQuery)
  const lexicon = lexiconFor(datasets)
  if (q.lexicon !== lexicon) {
    q.lexicon = lexicon
    q.expansions.clear()
    q.scores = new WeakMap()
    q.candidates = candidateRecords(q,lexicon)
  }
}

/** One insertion/deletion/substitution or adjacent transposition; no numeric changes. */
export function isOneEditApart(a: string, b: string): boolean {
  if (a === b || Math.abs(a.length - b.length) > 1) return false
  if (a.length > b.length) return isOneEditApart(b, a)
  let i = 0
  while (i < a.length && a[i] === b[i]) i++
  if (a.length !== b.length) return a.slice(i) === b.slice(i + 1)
  return a.slice(i + 1) === b.slice(i + 1)
    || (i + 1 < a.length && a[i] === b[i+1] && a[i+1] === b[i] && a.slice(i+2) === b.slice(i+2))
}

function canTypo(token: string): boolean {
  return token.length >= 5 && token.length <= 48 && /^[a-z]+$/.test(token)
}

function expansions(q: Query, term: string): Expansion | undefined {
  if (!q.lexicon) return undefined
  const cached = q.expansions.get(term)
  if (cached) return cached
  const prefixAllowed = term.length >= 3 && !/^\d+$/.test(term)
  const prefixes = prefixAllowed ? [...q.lexicon.words.keys()].filter(w => w.startsWith(term)) : []
  // Fuzzy is a spelling fallback only when no strong vocabulary contains the
  // literal term. This avoids "cat" style incidental typo matches.
  const typos = canTypo(term) && !q.lexicon.typoWords.has(term)
    ? [...q.lexicon.typoWords].filter(w => canTypo(w) && isOneEditApart(term,w)) : []
  const result = { prefixes, typos }
  q.expansions.set(term,result)
  return result
}

// Union synonyms and lexical alternatives, intersect distinct terms. The
// literal phrase path below still admits legacy substring/identifier matches.
function intersect(sets: Set<DatasetMetadata>[]): Set<DatasetMetadata> {
  if (!sets.length) return new Set()
  sets.sort((a,b)=>a.size-b.size)
  const [smallest,...remaining] = sets
  return new Set([...smallest].filter(item=>remaining.every(set=>set.has(item))))
}

function candidateRecords(q: Query, index: Lexicon): Set<DatasetMetadata> {
  const groups: Set<DatasetMetadata>[] = []
  for (const group of q.groups) {
    const union = new Set<DatasetMetadata>()
    const add = (records?: Iterable<DatasetMetadata>) => { if (records) for (const record of records) union.add(record) }
    for (const term of group) {
      if (term.includes(' ')) {
        add(intersect(term.split(' ').map(word=>new Set(index.words.get(word)))))
        continue
      }
      add(index.words.get(term))
      const expanded = expansions(q,term)
      for (const word of expanded?.prefixes ?? []) add(index.words.get(word))
      for (const word of expanded?.typos ?? []) add(index.words.get(word))
      const mixed = /^([a-z]{4,})(\d+)$/.exec(term)
      if (mixed) for (const [name,records] of index.identities) {
        const match = /^([a-z]{4,})(\d+)$/.exec(name)
        if (match && mixed[2] === match[2] && isOneEditApart(mixed[1], match[1])) add(records)
      }
    }
    groups.push(union)
    if (!union.size) return union
  }
  return intersect(groups)
}

function matchTerm(doc: Document, term: string, q: Query, indexed: boolean): number {
  const exact = doc.words.get(term) ?? 0
  if (exact > 0) return exact
  let best = 0
  if (term.includes(' ')) {
    const padded = ` ${term} `
    for (const f of doc.fields) {
      if (` ${f.text} `.includes(padded)) best = Math.max(best, f.weight)
    }
    return best
  }
  const expanded = indexed ? expansions(q,term) : undefined
  if (expanded && expanded.prefixes.length <= doc.words.size) {
    for (const word of expanded.prefixes) best = Math.max(best, (doc.words.get(word) ?? 0) * 0.72)
  } else if (term.length >= 3 && !/^\d+$/.test(term)) {
    for (const [word, weight] of doc.words) {
      if (word.startsWith(term)) best = Math.max(best, weight * 0.72)
    }
  }
  if (best > 0) return best
  if (expanded) {
    for (const word of expanded.typos) best = Math.max(best, (doc.typoWords.get(word) ?? 0) * 0.35)
  } else if (canTypo(term)) {
    for (const [word, weight] of doc.typoWords) {
      if (canTypo(word) && isOneEditApart(term, word)) best = Math.max(best, weight * 0.35)
    }
  }
  // Mixed letter+number identifiers: tolerate a typo only in the alphabetic
  // portion and require precisely equal contiguous numeric suffixes.
  const mixed = /^([a-z]{4,})(\d+)$/.exec(term)
  if (mixed) for (const name of doc.identities) {
    const match = /^([a-z]{4,})(\d+)$/.exec(name)
    if (match && mixed[2] === match[2] && isOneEditApart(mixed[1], match[1])) best = Math.max(best, 90)
  }
  return best
}

function phraseScore(doc: Document, q: Query): number {
  let identity = 0, topic = 0, context = 0
  if (!q.text) return 0
  for (const f of doc.fields) {
    const compactMatch = q.compact.length >= 3 && f.compact.includes(q.compact)
    const literal = f.text.includes(q.text)
    if (f.kind === 'identity') {
      if (f.text === q.text) identity = Math.max(identity, 10000)
      else if (q.compact.length >= 3 && f.compact === q.compact) identity = Math.max(identity, 9000)
      else if (f.text.startsWith(q.text)) identity = Math.max(identity, 5000)
      else if (compactMatch && f.compact.startsWith(q.compact)) identity = Math.max(identity, 4500)
      else if (f.text.split(' ').some(w => w.startsWith(q.text))) identity = Math.max(identity, 4000)
      else if (literal) identity = Math.max(identity, 2000)
      else if (compactMatch) identity = Math.max(identity, 1800)
    } else if (f.kind === 'task' || f.kind === 'tag') {
      if (f.text === q.text || (q.compact.length >= 3 && f.compact === q.compact)) topic = Math.max(topic, f.kind === 'task' ? 800 : 700)
      else if (f.text.startsWith(q.text)) topic = Math.max(topic, 500)
      else if (literal || compactMatch) topic = Math.max(topic, 300)
    } else if (literal) {
      // Keep prior publisher and description ordering, add documented fields.
      context = Math.max(context, f.kind === 'publisher' ? 150 : f.kind === 'metadata' ? 100 : 50)
    }
  }
  return identity + topic + context
}

export function searchRelevance(dataset: DatasetMetadata, rawQuery: string): number {
  if (!rawQuery.trim()) return 0
  const q = compile(rawQuery)
  const old = q.scores.get(dataset)
  if (old !== undefined) return old
  if (!q.text) return 0
  const doc = documentFor(dataset)
  const indexed = q.lexicon?.records.has(dataset) ?? false
  const literal = doc.literalText.includes(q.text)
    || (q.compact.length >= 3 && doc.compactText.includes(q.compact))
  if (indexed && !literal && !q.candidates?.has(dataset)) {
    q.scores.set(dataset,0)
    return 0
  }
  const phrase = literal ? phraseScore(doc, q) : 0
  let sum = 0
  let all = true
  for (const group of q.groups) {
    let best = matchTerm(doc, group[0], q, indexed)
    if (best < 240) for (const alias of group.slice(1)) best = Math.max(best, matchTerm(doc, alias, q, indexed) * 0.82)
    if (!best) { all = false; break }
    sum += best
  }
  // The old phrase/identifier path remains compatible. New combined queries
  // require every term or its alias. Weight is averaged, not query-length biased.
  const score = phrase + (all ? sum / q.groups.length : 0)
  q.scores.set(dataset, score)
  return score
}

export function matchesLexicalSearch(dataset: DatasetMetadata, query: string): boolean {
  return !query.trim() || searchRelevance(dataset, query) > 0
}

/** Names only; no external requests, raw markup or historic user queries. */
export function searchSuggestions(datasets: DatasetMetadata[], query: string, limit = 6): string[] {
  const normalized = normalizeSearchText(query.slice(0, MAX_QUERY_CHARS))
  if (normalized.length < 2) return []
  const ranked = datasets.map(dataset => ({ dataset, score: searchRelevance(dataset, query) }))
    .filter(x => x.score > 0 && normalizeSearchText(x.dataset.name) !== normalized)
    .sort((a,b) => b.score-a.score || a.dataset.name.localeCompare(b.dataset.name) || a.dataset.slug.localeCompare(b.dataset.slug))
  return [...new Set(ranked.map(x => x.dataset.name))].slice(0, Math.max(0, Math.min(10, limit)))
}
