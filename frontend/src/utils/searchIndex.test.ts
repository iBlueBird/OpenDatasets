import { describe, expect, it } from 'vitest'
import type { DatasetMetadata } from '../types/dataset'
import { prepareSearchCatalog, searchRelevance, warmSearchCatalog } from './searchEngine'

function record(slug: string, name = slug, overrides: Partial<DatasetMetadata> = {}): DatasetMetadata {
  return {
    schema_version: '1.0.0', slug, id: slug, name, description: 'Shared description about data',
    homepage_url: 'https://example.org/dataset', publisher: { name: 'Shared Lab', type: 'academic' },
    modalities: ['nlp'], tasks: ['named-entity-recognition'], tags: ['benchmark'],
    license: { status: 'verified_open', name: 'MIT' }, verification: { status: 'verified' },
    source_references: [], ...overrides,
  }
}
function scores(items: DatasetMetadata[], q: string) {
  prepareSearchCatalog(items, q)
  return items.map(item => searchRelevance(item, q))
}

describe('Phase 5 compact search index', () => {
  it('retains weighted words when the same term is repeated across differently weighted fields', () => {
    const identity = record('corpus-a', 'Benchmark', { tasks: ['benchmark'], tags: ['benchmark'], description: 'benchmark' })
    const task = record('corpus-b', 'Corpus B', { tasks: ['benchmark'], tags: ['benchmark'], description: 'benchmark' })
    const description = record('corpus-c', 'Corpus C', { tags: [], description: 'benchmark' })
    const result = scores([identity, task, description], 'benchmark')
    expect(result).toEqual([11090, 960, 75]) // Exact identity/topic and context weights.
  })
  it('uses global strong-vocabulary fallback with lazy weight materialization', () => {
    const typo = record('imagnet', 'Imagnet')
    const literal = record('imagenet', 'ImageNet')
    expect(scores([typo], 'imagenet')[0]).toBeGreaterThan(0)
    expect(scores([typo, literal], 'imagenet')[0]).toBe(0)
    expect(scores([typo], 'imagenet')[0]).toBeGreaterThan(0)
  })
  it('keeps prefix matching, numeric suffixes, and Unicode terms after incremental index warmup', () => {
    const records = Array.from({length: 150}, (_, i) => record('sample-'+i))
    records.push(record('cifar10', 'CIFAR-10'), record('cifar100', 'CIFAR-100'), record('bn', 'বাংলা গবেষণা'))
    expect(warmSearchCatalog(records)).toBe(false)
    expect(scores(records,'cifaar10').slice(-3).map(x=>x>0)).toEqual([true,false,false])
    expect(scores(records,'বাংল').at(-1)).toBeGreaterThan(0)
    expect(scores(records,'cifa').slice(-3).map(x=>x>0)).toEqual([true,true,false])
    expect(warmSearchCatalog(records)).toBe(true)
  })
  it('avoids cold index construction for punctuation-only input', () => {
    const data = Array.from({length: 100}, (_, i) => record('fixture-'+i))
    expect(scores(data,'***').every(x=>x===0)).toBe(true)
    expect(warmSearchCatalog(data)).toBe(false)
  })
  it('reuses repeated field text without losing distinct kind/weights or verified-only metadata', () => {
    const data = [
      record('a','Alpha',{languages:['bn'], geographic_coverage:['Bangladesh']}),
      record('b','Beta',{languages:['bn'], geographic_coverage:['Bangladesh'],verification:{status:'provisional'}}),
      record('c','Bangla',{tags:['bangla'],publisher:{name:'Bangla', type:'academic'}}),
    ]
    expect(scores(data,'বাংলা').map(x=>x>0)).toEqual([true,false,true])
    expect(scores(data,'Bangladesh').map(x=>x>0)).toEqual([true,false,false])
  })
})
