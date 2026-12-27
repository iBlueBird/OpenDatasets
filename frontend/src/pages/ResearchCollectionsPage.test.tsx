/// <reference types="node" />
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { renderToString } from 'react-dom/server'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { Header } from '../components/Header'
import { Footer } from '../components/Footer'
import { ExplorePage } from './ExplorePage'
import { ResearchCollectionsPage } from './ResearchCollectionsPage'
import { ResearchCollectionDetailPage } from './ResearchCollectionDetailPage'
import { researchCollections, resolveCollectionEntries } from '../utils/researchCollections'
import type { DatasetMetadata } from '../types/dataset'

// pretest generates this file from the actual source metadata.
const catalog = JSON.parse(readFileSync(resolve('public/data/catalog.json'), 'utf8')) as DatasetMetadata[]

function detail(slug: string, records = catalog) {
  return renderToString(
    <MemoryRouter basename="/OpenDatasets" initialEntries={[`/OpenDatasets/collections/${slug}`]}>
      <Routes>
        <Route path="/collections/:slug" element={<ResearchCollectionDetailPage initialCatalog={records} />} />
      </Routes>
    </MemoryRouter>,
  )
}

describe('Research collections', () => {
  it('uses unique safe collection slugs and current, checked catalog records', () => {
    expect(new Set(researchCollections.map((c) => c.slug)).size).toBe(researchCollections.length)
    expect(researchCollections.map((c) => c.slug)).toEqual([
      'computer-vision', 'medical-ai', 'bangla-nlp', 'multimodal-ai', 'climate-earth-observation',
    ])
    for (const collection of researchCollections) {
      expect(collection.slug).toMatch(/^[a-z0-9-]+$/)
      expect(collection.title.length).toBeGreaterThan(0)
      expect(collection.description.length).toBeGreaterThan(0)
      expect(collection.researchNotes.length).toBeGreaterThan(0)
      expect(collection.entries.length).toBeGreaterThan(0)
      const seen = new Set<string>()
      for (const entry of resolveCollectionEntries(collection, catalog)) {
        expect(entry.dataset, entry.datasetSlug).not.toBeNull()
        expect(entry.dataset?.verification.status).toBe('verified')
        expect(entry.dataset?.source_references.length).toBeGreaterThan(0)
        expect(entry.rationale.length).toBeGreaterThan(0)
        expect(seen.has(entry.datasetSlug)).toBe(false)
        seen.add(entry.datasetSlug)
      }
    }
  })

  it('includes only Bengali-language NLP records in the Bangla NLP list', () => {
    const collection = researchCollections.find((c) => c.slug === 'bangla-nlp')!
    for (const entry of resolveCollectionEntries(collection, catalog)) {
      expect(entry.dataset?.modalities).toContain('nlp')
      expect(entry.dataset?.languages).toContain('bn')
    }
  })

  it('links to the index from navigation and Explore', () => {
    const html = renderToString(
      <MemoryRouter basename="/OpenDatasets" initialEntries={['/OpenDatasets/explore']}>
        <Header />
        <ExplorePage />
        <Footer />
      </MemoryRouter>,
    )
    expect(html.match(/href="\/OpenDatasets\/collections"/g)?.length).toBe(3)
  })

  it('renders all collections and correct routes under GitHub Pages base path', () => {
    const html = renderToString(
      <MemoryRouter basename="/OpenDatasets" initialEntries={['/OpenDatasets/collections']}>
        <ResearchCollectionsPage />
      </MemoryRouter>,
    )
    for (const collection of researchCollections) {
      expect(html).toContain(`href="/OpenDatasets/collections/${collection.slug}"`)
      expect(html.replaceAll('<!-- -->', '')).toContain(`${collection.entries.length} selected datasets`)
    }
    expect(html).toContain('Research Collections')
    expect(html).toContain('does not host or grant rights to raw datasets')
  })

  it.each(researchCollections)('renders curated rationale and canonical dataset links for $slug', (collection) => {
    const html = detail(collection.slug)
    for (const entry of collection.entries) {
      expect(html).toContain(`href="/OpenDatasets/dataset/${entry.datasetSlug}"`)
    }
    expect(html).toContain('Research &amp; evaluation considerations')
    expect(html).toContain('Why included:')
    expect(html).toContain('Metadata checked')
  })

  it('uses the curated order even when catalog order differs', () => {
    const collection = researchCollections[0]
    expect(resolveCollectionEntries(collection, [...catalog].reverse()).map((entry) => entry.datasetSlug))
      .toEqual(collection.entries.map((entry) => entry.datasetSlug))
  })

  it('does not silently hide missing records or link to absent datasets', () => {
    const html = detail('computer-vision', [])
    expect(html).toContain('Record unavailable in the current catalog:')
    expect(html).not.toContain('href="/OpenDatasets/dataset/')
  })

  it('renders a friendly not-found state for unknown slugs', () => {
    expect(detail('unknown')).toContain('Collection Not Found')
  })
})
