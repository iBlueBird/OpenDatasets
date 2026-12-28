import { describe, expect, it } from 'vitest'
import { canonicalUrl, datasetMetadata, datasetSlug, staticMetadata } from '../seo/pageMetadata'
import { CATEGORIES } from '../utils/datasetFilters'
import type { DatasetMetadata } from '../types/dataset'

const sample: DatasetMetadata = {
  schema_version: '1.0.0', id: 'sample', slug: 'sample', name: 'Sample Dataset',
  description: 'A research dataset.\n Metadata only.',
  homepage_url: 'https://example.org/sample',
  publisher: { name: 'Example University', type: 'academic' },
  modalities: ['vision'], tasks: ['image-classification'], tags: ['image-classification', 'benchmark'],
  source_references: [],
  license: { name: 'CC BY 4.0', status: 'verified_open', url: 'https://creativecommons.org/licenses/by/4.0/' },
  verification: { status: 'verified' },
  citation: { paper_url: 'https://example.org/paper', doi: '10.1234/paper', authors: ['Paper Author'] },
}

describe('page-specific metadata', () => {
  it('identifies the homepage as a metadata catalog, not a raw-data host', () => {
    expect(staticMetadata('/')?.structuredData?.['@type']).toBe('DataCatalog')
    expect(staticMetadata('/')?.route).toBe('')
    expect(canonicalUrl('')).toBe('https://ibluebird.github.io/OpenDatasets/')
  })

  it('matches every category and keeps query-independent canonical URLs', () => {
    for (const category of CATEGORIES) {
      expect(staticMetadata('/datasets/' + category.id + '/')?.title).toContain(category.name)
      expect(datasetSlug('/datasets/' + category.id + '/')).toBeUndefined()
    }
    expect(staticMetadata('/compare')?.indexable).toBe(false)
    expect(staticMetadata('/unknown')).toBeUndefined()
    expect(staticMetadata('/toString')).toBeUndefined()
  })

  it('normalizes legacy and historical dataset entry points', () => {
    expect(datasetSlug('/dataset/sample/')).toBe('sample')
    expect(datasetSlug('/datasets/sample')).toBe('sample')
    expect(datasetSlug('/dataset/weatherbench2')).toBe('weatherbench-2')
    expect(datasetSlug('/datasets/uci-online-shoppers-intention')).toBe('online-shoppers-purchasing-intention')
    expect(datasetSlug('/dataset/%2F')).toBeUndefined()
    expect(datasetSlug('/dataset/%E0')).toBeUndefined()
  })

  it('uses real record metadata and avoids claiming a paper DOI or raw distribution', () => {
    const metadata = datasetMetadata(sample)
    expect(metadata.title).toBe('Sample Dataset | OpenDatasets')
    expect(metadata.description).toBe('A research dataset. Metadata only.')
    expect(metadata.structuredData).toMatchObject({
      '@type': 'Dataset',
      url: canonicalUrl('dataset/sample'),
      sameAs: sample.homepage_url,
      license: sample.license.url,
      keywords: ['image-classification', 'benchmark'],
      citation: sample.citation?.paper_url,
    })
    for (const key of ['creator', 'identifier', 'contentUrl', 'distribution']) {
      expect(metadata.structuredData).not.toHaveProperty(key)
    }
  })

  it('does not emit a license claim for unverified, ambiguous, or non-HTTP URLs', () => {
    const records: DatasetMetadata[] = [
      { ...sample, verification: { status: 'provisional' } },
      { ...sample, license: { ...sample.license, status: 'unknown' } },
      { ...sample, license: { ...sample.license, url: 'javascript:alert(1)' } },
    ]
    for (const record of records) expect(datasetMetadata(record).structuredData).not.toHaveProperty('license')
    for (const homepage_url of ['javascript:alert(1)', 'https://name:secret@example.org', 'https://example.org:0', 'https://example.org/a b', 'https:///example.org']) {
      expect(datasetMetadata({ ...sample, homepage_url }).structuredData).not.toHaveProperty('sameAs')
    }
  })
})
