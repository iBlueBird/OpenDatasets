import { describe, expect, it } from 'vitest'
import { renderToString } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { CATEGORIES } from '../utils/catalogTaxonomy'
import { researchCollections } from '../utils/researchCollections'
import { HomeDiscovery } from './HomeDiscovery'

describe('homepage Vision-first mosaic cards', () => {
  it('keeps one accessible link and one decorative icon per card, with no arrow', () => {
    const html = renderToString(<MemoryRouter><HomeDiscovery categoryCounts={null} /></MemoryRouter>)
    expect(html.match(/<a\b[^>]*class="home-discovery-card home-discovery-category"/g)).toHaveLength(CATEGORIES.length)
    expect(html.match(/<a\b[^>]*class="home-discovery-card home-discovery-collection"/g)).toHaveLength(researchCollections.length)
    expect(html.match(/<svg\b/g)).toHaveLength(CATEGORIES.length + researchCollections.length)
    expect(html.match(/aria-hidden="true"/g)).toHaveLength(CATEGORIES.length + researchCollections.length)
    expect(html).not.toContain('lucide-arrow-right')
    expect(html.match(/>Browse datasets<\/span>/g)).toHaveLength(CATEGORIES.length)
    expect(html).toContain('aria-label="Dataset categories"')
    expect(html).toContain('aria-label="Research collections"')
    expect(html.indexOf('data-category="computer-vision"')).toBeLessThan(html.indexOf('data-category="natural-language-processing"'))
    expect(html.indexOf('data-category="evaluation-benchmarks"')).toBeLessThan(html.indexOf('data-category="audio-speech"'))
    expect(html).toContain('aria-describedby="home-category-description-computer-vision"')
    expect(html).toContain('aria-label="Computer Vision, Browse datasets"')
  })
})
