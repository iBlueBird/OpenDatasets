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
      'computer-vision', 'medical-ai', 'bangla-nlp', 'english-nlp', 'multimodal-ai', 'climate-earth-observation',
      'speech-audio', 'graph-learning', 'wearable-activity-recognition',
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

  it('includes only English-language NLP records in the English NLP list', () => {
    const collection = researchCollections.find((c) => c.slug === 'english-nlp')!
    for (const entry of resolveCollectionEntries(collection, catalog)) {
      expect(entry.dataset?.modalities).toContain('nlp')
      expect(entry.dataset?.languages).toContain('en')
    }
  })

  it('preserves curated memberships and separates new research areas by modality', () => {
    const expected = { 'computer-vision': 8, 'medical-ai': 10, 'bangla-nlp': 10, 'english-nlp': 12,
      'multimodal-ai': 9, 'climate-earth-observation': 9, 'speech-audio': 7,
      'graph-learning': 7, 'wearable-activity-recognition': 7 }
    const originalMembership = {
      'computer-vision': ['pascal-voc', 'ms-coco', 'lvis', 'ade20k', 'cityscapes', 'bdd100k', 'mot17'],
      'medical-ai': ['medmnist-v2', 'brats-2021', 'nih-chestxray14', 'chexpert', 'isic-2018', 'uci-oct-color-fundus-healthy-eyes', 'early-stage-diabetes-bangladesh', 'uci-z-alizadeh-sani-cad'],
      'bangla-nlp': ['bangla-nlp-multi-task', 'potrika', 'bengali-ner', 'ud-bengali-bru', 'banglagec', 'banglarqa', 'ku-banglanli', 'banglanmt'],
      'multimodal-ai': ['refcoco', 'textvqa', 'docvqa', 'chartqa', 'vizwiz-vqa', 'mmmu', 'a-okvqa'],
      'climate-earth-observation': ['sen12ms', 'sen12-flood', 'reben-bigearthnet-v2', 'dynamicearthnet', 'earthnet2021', 'weatherbench-2', 'camels-gb'],
    }
    for (const [slug, entries] of Object.entries(originalMembership)) {
      const collection = researchCollections.find((c) => c.slug === slug)!
      expect(collection.entries.slice(0, entries.length).map((e) => e.datasetSlug)).toEqual(entries)
    }
    const allEntries = researchCollections.flatMap((c) => c.entries.map((e) => e.datasetSlug))
    expect(allEntries.length).toBe(79)
    expect(new Set(allEntries).size).toBe(79)
    for (const collection of researchCollections) {
      expect(collection.entries.length).toBe(expected[collection.slug as keyof typeof expected])
      const records = resolveCollectionEntries(collection, catalog)
      if (collection.slug === 'speech-audio') {
        expect(records.every(({ dataset }) => dataset?.modalities.includes('audio'))).toBe(true)
      }
      if (collection.slug === 'graph-learning') {
        expect(records.every(({ dataset }) => dataset?.modalities.includes('graph'))).toBe(true)
      }
      if (collection.slug === 'wearable-activity-recognition') {
        expect(records.every(({ dataset }) => dataset?.modalities.includes('sensor'))).toBe(true)
      }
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
