import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { renderToString } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { HomePage } from './HomePage'
import { CATEGORIES } from '../utils/datasetFilters'
import { researchCollections } from '../utils/researchCollections'
import type { HomeCategoryCounts } from '../services/homeCategoryCounts'

describe('HomePage (Task 45 Dynamic Catalog Statistics)', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('renders dynamic milestone count when initialCount is provided', () => {
    const html = renderToString(
      <MemoryRouter>
        <HomePage initialCount={625} />
      </MemoryRouter>,
    )

    expect(html).toContain('625 research dataset records in the catalog')
    expect(html).not.toContain('600 research dataset records')
  })

  it('renders fallback milestone text when count is not yet loaded', () => {
    const html = renderToString(
      <MemoryRouter>
        <HomePage />
      </MemoryRouter>,
    )

    expect(html).toContain('Explore research dataset records')
  })

  it('preserves existing hero, feature pillars, architecture roadmap, and submit sections', () => {
    const html = renderToString(
      <MemoryRouter>
        <HomePage initialCount={625} />
      </MemoryRouter>,
    )

    expect(html).toContain('Discover &amp; Explore')
    expect(html).toContain('Machine Learning Datasets')
    expect(html).toContain('Explore Datasets')
    expect(html).toContain('About OpenDatasets')
    expect(html).toContain('Built for Modern Machine Learning Workflows')
    expect(html).toContain('Curated Discovery')
    expect(html).toContain('Metadata Validation')
    expect(html).toContain('Interactive Exploration')
    expect(html).toContain('Architecture &amp; Roadmap')
    expect(html).toContain('Contribute to OpenDatasets')
    expect(html).toContain('Submit Dataset')
  })
  it('exposes the search form and existing discovery routes under the Pages base', () => {
    const html = renderToString(
      <MemoryRouter basename="/OpenDatasets" initialEntries={['/OpenDatasets/']}>
        <HomePage initialCount={1400} />
      </MemoryRouter>,
    )
    expect(html).toContain('role="search"')
    expect(html).toContain('for="home-search"')
    expect(html).toContain('name="q"')
    expect(html).toContain('type="submit"')
    expect(html).toContain('from-indigo-600 to-violet-600 dark:from-indigo-400 dark:to-violet-400')
    for (const category of CATEGORIES) {
      expect(html).toContain(`href="/OpenDatasets/datasets/${category.id}"`)
    }
    for (const collection of researchCollections) {
      expect(html).toContain(`href="/OpenDatasets/collections/${collection.slug}"`)
    }
  })
  it('renders seven category and eight collection cards as separately labelled grids', () => {
    const counts = Object.fromEntries(CATEGORIES.map((cat, index) => [cat.id, index * 100 + 1])) as HomeCategoryCounts
    const html = renderToString(
      <MemoryRouter>
        <HomePage initialCount={1400} initialCategoryCounts={counts} />
      </MemoryRouter>,
    )
    expect(html).toContain('aria-labelledby="home-discovery-heading"')
    expect(html).toContain('aria-labelledby="home-collections-heading"')
    expect(html).toContain('aria-label="Dataset categories"')
    expect(html).toContain('aria-label="Research collections"')
    for (const [index, category] of CATEGORIES.entries()) {
      expect(html).toContain(category.name.replaceAll('&', '&amp;'))
      expect(html).toContain(index === 0 ? '1 dataset' : `${index * 100 + 1} datasets`)
    }
    for (const collection of researchCollections) {
      expect(html).toContain(collection.title.replaceAll('&', '&amp;'))
      expect(html).toContain(`${collection.entries.length} datasets`)
    }
  })

  it('keeps category links visible without inventing zero counts before loading', () => {
    const html = renderToString(<MemoryRouter><HomePage initialCount={1400} /></MemoryRouter>)
    expect(html.match(/>Browse datasets<\/span>/g)).toHaveLength(CATEGORIES.length)
    expect(html).not.toContain('>0 datasets<')
  })

})
