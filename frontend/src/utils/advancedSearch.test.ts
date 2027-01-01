import { describe, expect, it } from 'vitest'
import type { DatasetMetadata } from '../types/dataset'
import { filterDatasets, sortDatasets, parseFilterParams, serializeFilterParams, matchesSearch, computeSearchRelevance, getCatalogFacetCounts } from './datasetFilters'
import { isOneEditApart, normalizeSearchText, prepareSearchCatalog, searchSuggestions, warmSearchCatalog } from './searchEngine'
import { getResearchFacetOptions, matchesResearchFacet } from './searchFacets'
import { queryDatasets } from '../services/datasetSearchService'

function record(slug: string, values: Partial<DatasetMetadata> = {}): DatasetMetadata {
  return {
    schema_version: '1.0.0', slug, id: slug, name: slug, description: '',
    homepage_url: 'https://example.org/' + slug, publisher: { name: 'Lab', type: 'academic' },
    modalities: ['nlp'], tasks: [], tags: [],
    license: { status: 'verified_open', name: 'MIT' },
    verification: { status: 'verified' }, source_references: [],
    ...values,
  }
}
const bn = record('bangla-ner', {
  name: 'Bangla NER Corpus', tasks: ['named-entity-recognition'], languages: ['ben', 'bn'],
  geographic_coverage: ['Bangladesh'], size: { status: 'unknown', file_formats: ['JSON', 'json', 'tar.gz'] },
  dates: { published: '2025-02-01' },
})
const en = record('english-ner', { tasks: ['named-entity-recognition'], languages: ['eng'], geographic_coverage: ['United States'], size: { status: 'verified', file_formats: ['csv'] } })
const broad = record('bengali-news', { description: 'Archive about named entity recognition and Bengali news', languages: ['bn'] })
const image = record('cifar-10', { name: 'CIFAR-10 Images', modalities: ['vision'], tasks: ['image-classification'] })
const image100 = record('cifar-100', { name: 'CIFAR-100 Images', modalities: ['vision'], tasks: ['image-classification'] })
const speech = record('librispeech', { name: 'LibriSpeech', modalities: ['audio'], tasks: ['speech-recognition'] })
const provisional = record('provisional', { verification: { status: 'provisional' }, languages: ['bn'], geographic_coverage: ['Bangladesh'], size: { status: 'verified', file_formats: ['JSON'] } })
const catalog = [broad, en, bn, image100, image, speech, provisional]
function search(query: string): string[] {
  return sortDatasets(filterDatasets(catalog,{searchQuery:query}),'default',query).map(x=>x.slug)
}

describe('Phase 4 lexical search',()=>{
  it('normalizes Unicode without dropping Bengali vowel marks',()=>{
    expect(normalizeSearchText('  ＣＩＦＡＲ–10 বাংলা  ')).toBe('cifar 10 বাংলা')
  })
  it('keeps meaningful programming-language punctuation',()=>{
    expect(normalizeSearchText('C++ C#')).toBe('c++ c#')
    expect(matchesSearch(record('cpp',{name:'C++ examples'}),'C++')).toBe(true)
    expect(matchesSearch(bn,'C++')).toBe(false)
  })
  it('retains exact and compact identity matching with strongest result first',()=>{
    expect(search('cifar10')[0]).toBe('cifar-10')
    expect(computeSearchRelevance(image,'CIFAR-10')).toBeGreaterThan(computeSearchRelevance(broad,'CIFAR-10'))
  })
  it('matches terms across fields and uses Bengali and acronym alternatives',()=>{
    expect(search('bengali NER')[0]).toBe('bangla-ner')
    expect(search('বাংলা named entity recognition')).toContain('bangla-ner')
    expect(search('bengali NER')).not.toContain('english-ner')
  })
  it('supports acronym to phrase and phrase to acronym',()=>{
    expect(search('ASR')).toContain('librispeech')
    expect(search('automatic speech recognition')).toContain('librispeech')
  })
  it('recovers one edit and adjacent transposition without confusing numeric IDs',()=>{
    expect(isOneEditApart('imagnet','imagenet')).toBe(true)
    expect(isOneEditApart('libirspeech','librispeech')).toBe(true)
    expect(isOneEditApart('foo','foo')).toBe(false)
    expect(isOneEditApart('cifar','other')).toBe(false)
    expect(search('cifaar10')).toEqual(['cifar-10'])
    expect(search('libirspeech')).toEqual(['librispeech'])
    expect(search('cifaar100')).toEqual(['cifar-100'])
  })
  it('requires all distinct query terms, and avoids arbitrary unrelated matches',()=>{
    expect(search('bengali waveform quuxzz')).toEqual([])
    expect(search('')).toEqual(catalog.map(x=>x.slug))
    expect(search('***')).toEqual([])
  })
  it('keeps explicit sorts and category filters independent from ranking',()=>{
    const matches = filterDatasets(catalog,{ searchQuery:'image classification',category:'computer-vision' })
    expect(sortDatasets(matches,'name-desc','image classification').map(x=>x.slug)).toEqual(['cifar-100','cifar-10'])
  })
  it('does not lose prior substring matching when index has no token candidate',()=>{
    expect(search('rispeec')).toContain('librispeech')
  })
  it('returns deterministic, bounded, unique suggestion names',()=>{
    prepareSearchCatalog(catalog,'libirspeech')
    expect(searchSuggestions(catalog,'libirspeech')).toEqual(['LibriSpeech'])
    expect(searchSuggestions(catalog,'L')).toEqual([])
    expect(searchSuggestions(catalog,'cifar',1)).toHaveLength(1)
    expect(searchSuggestions(catalog,'CIFAR-10 Images')).not.toContain('CIFAR-10 Images')
  })
  it('prefers a leading dataset name over an incidental title token for tied typo suggestions',()=>{
    const primary = record('imagenet-1k', { name: 'ImageNet (ILSVRC 2012)' })
    const incidental = record('transfer-learning-skin-cancer', {
      name: 'Dataset and Code for Transfer Learning Approaches for EfficientNetV2 B0 and ImageNet skin cancer classification in convolutional neural network',
    })
    const examples = [incidental, primary]
    prepareSearchCatalog(examples, 'imagnet')
    // The lexical result score remains unchanged; only autocomplete ties differ.
    expect(computeSearchRelevance(primary, 'imagnet')).toBe(computeSearchRelevance(incidental, 'imagnet'))
    expect(searchSuggestions(examples, 'imagnet')).toEqual([primary.name, incidental.name])
    expect(searchSuggestions(examples, 'imagenet')).toEqual([primary.name, incidental.name])
  })
  it('preserves full-sort autocomplete parity with duplicate names, ties and bounded limits',()=>{
    const records = [
      ...Array.from({length: 36}, (_, i) => record('fixture-'+i, {
        name: 'Dataset ' + (i % 18),
        description: i % 2 === 0 ? 'Image classification' : '',
        tasks: i > 18 ? ['classification', 'dataset'] : ['dataset'],
      })),
      record('im-1', {name: 'ImageNet (primary)'}),
      record('im-2', {name: 'Dataset for ImageNet analysis'}),
      record('dataset', {name: 'Dataset'}),
      record('bn-1', {name: 'বাংলা গবেষণা'}),
    ].reverse()
    // Reference implementation: sort every positive result before deduplication.
    const reference = (items: DatasetMetadata[], query: string, limit: number) => {
      const normalized = normalizeSearchText(query.slice(0,240))
      if (normalized.length < 2) return []
      const typo = (value: string) => value.length >= 5 && value.length <= 48 && /^[a-z]+$/.test(value)
      const ranked = items.map(dataset => ({ dataset, score: computeSearchRelevance(dataset,query) }))
        .filter(x=>x.score>0 && normalizeSearchText(x.dataset.name)!==normalized)
        .map(x=>{
          const first=normalizeSearchText(x.dataset.name).split(' ')[0]
          return {...x, leadingTypo:Number(typo(normalized)&&typo(first)&&isOneEditApart(normalized,first))}
        })
        .sort((a,b)=>b.score-a.score || b.leadingTypo-a.leadingTypo
          || a.dataset.name.localeCompare(b.dataset.name) || a.dataset.slug.localeCompare(b.dataset.slug))
      return [...new Set(ranked.map(x=>x.dataset.name))].slice(0,Math.max(0,Math.min(10,limit)))
    }
    for (const items of [records, [...records].reverse()]) {
      for (const query of ['dataset','classification','imagnet','বাংলা','***','d']) {
        prepareSearchCatalog(items,query)
        for(const limit of [0,1,2,6,10,12,2.9,NaN]) {
          expect(searchSuggestions(items,query,limit)).toEqual(reference(items,query,limit))
        }
      }
    }
  })
  it('warms in bounded slices and finishes an incomplete index when a query arrives',()=>{
    const large = Array.from({length:100},(_,i)=>record('mock-'+i))
    expect(warmSearchCatalog(large)).toBe(false)
    expect(filterDatasets(large,{searchQuery:'mock-99'}).map(x=>x.slug)).toContain('mock-99')
    expect(warmSearchCatalog(large)).toBe(true)
  })
  it('invalidates query results when the catalog changes and preserves independent single-document search',()=>{
    prepareSearchCatalog(catalog,'new-benchmark')
    expect(matchesSearch(bn,'new-benchmark')).toBe(false)
    const fresh = record('new-benchmark')
    expect(filterDatasets([fresh],{searchQuery:'new-benchmark'})).toEqual([fresh])
    expect(matchesSearch(fresh,'new-benchmark')).toBe(true)
  })
  it('bounds query work and keeps unrelated URL parameters',()=>{
    const long='cat '.repeat(1000)
    expect(parseFilterParams(serializeFilterParams({searchQuery:long},'saved=true&ref=docs')).searchQuery.length).toBeLessThanOrEqual(240)
    const params=serializeFilterParams({searchQuery:'বাংলা',language:'BEN',format:'Tar.Gz',geo:' Bangladesh '},'saved=true&ref=docs')
    expect(params.get('saved')).toBe('true')
    expect(params.get('ref')).toBe('docs')
    expect(parseFilterParams(params)).toMatchObject({searchQuery:'বাংলা',language:'bn',format:'tar.gz',geo:'bangladesh'})
    expect(parseFilterParams('language=%3Cbad%3E&format=%00bad&geo=%00bad')).toMatchObject({language:'',format:'',geo:''})
  })
})

describe('Research facets from explicitly reviewed metadata',()=>{
  it('canonicalizes ISO variants and case, excludes missing and provisional coverage, deduplicates counts',()=>{
    expect(getResearchFacetOptions(catalog,'language').find(x=>x.value==='bn')?.count).toBe(2)
    expect(getResearchFacetOptions(catalog,'format').find(x=>x.value==='json')?.count).toBe(1)
    expect(getResearchFacetOptions(catalog,'geo').find(x=>x.value==='bangladesh')?.count).toBe(1)
    expect(matchesResearchFacet(provisional,'language','bn')).toBe(false)
    expect(matchesResearchFacet(record('unknown',{languages:['und']}),'language','und')).toBe(false)
    expect(matchesResearchFacet(bn,'format','JSON')).toBe(true)
    expect(matchesResearchFacet(bn,'geo','Bangladesh')).toBe(true)
  })
  it('counts existing catalog-wide facets without double-counting tags or inferring years',()=>{
    const counts=getCatalogFacetCounts([bn, {...bn, tasks:['named-entity-recognition','named-entity-recognition']},en])
    expect(counts.task.get('named-entity-recognition')).toBe(3)
    expect(counts.year.get('2025')).toBe(2)
    expect(counts.license.get('verified_open')).toBe(3)
  })
  it('combines all filters exactly, preserves URL params and cleared values',async()=>{
    const criteria=parseFilterParams('q=bengali+NER&modality=nlp&task=named-entity-recognition&license=verified_open&year=2025&language=ben&format=json&geo=Bangladesh')
    expect(filterDatasets(catalog,criteria)).toEqual([bn])
    const result=await queryDatasets({criteria,datasets:catalog})
    expect(result.items).toEqual([bn])
    expect(result.facets.availableLanguages.some(x=>x.value==='bn')).toBe(true)
    expect(serializeFilterParams({language:'',format:'',geo:''},'language=bn&format=json&geo=Bangladesh&saved=true').toString()).toBe('saved=true')
  })
  it('does not infer regional coverage from a publisher or transpose language from description',()=>{
    const implicit = record('implicit',{description:'Bengali text in Bangladesh',publisher:{name:'Bangladesh',type:'academic'}})
    expect(matchesResearchFacet(implicit,'geo','Bangladesh')).toBe(false)
    expect(matchesResearchFacet(implicit,'language','bn')).toBe(false)
  })
})
