import { describe, expect, it } from 'vitest'
import { renderToString } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { CATEGORIES } from '../utils/catalogTaxonomy'
import { researchCollections } from '../utils/researchCollections'
import { HomeDiscovery } from './HomeDiscovery'

describe('homepage soft discovery cards', () => {
  it('keeps one accessible link and one decorative icon per card, with no arrow', () => {
    const html = renderToString(<MemoryRouter><HomeDiscovery categoryCounts={null} /></MemoryRouter>)
    expect(html.match(/<a\b[^>]*class="home-discovery-card home-discovery-raised /g)).toHaveLength(CATEGORIES.length)
    expect(html.match(/<a\b[^>]*class="home-discovery-card home-discovery-inset /g)).toHaveLength(researchCollections.length)
    expect(html.match(/<svg\b/g)).toHaveLength(CATEGORIES.length + researchCollections.length)
    expect(html.match(/aria-hidden="true"/g)).toHaveLength(CATEGORIES.length + researchCollections.length)
    expect(html).not.toContain('lucide-arrow-right')
    expect(html.match(/>Browse datasets<\/span>/g)).toHaveLength(CATEGORIES.length)
    expect(html).toContain('aria-label="Dataset categories"')
    expect(html).toContain('aria-label="Research collections"')
  })
})
