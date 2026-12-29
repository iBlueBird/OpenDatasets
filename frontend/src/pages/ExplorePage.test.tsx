import { describe, expect, it } from 'vitest'
import { renderToString } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { ExplorePage } from './ExplorePage'
import { researchCollections } from '../utils/researchCollections'

describe('ExplorePage discovery UI', () => {
  it('keeps search and collection navigation available before the catalog loads', () => {
    const html = renderToString(
      <MemoryRouter basename="/OpenDatasets" initialEntries={['/OpenDatasets/explore']}>
        <ExplorePage />
      </MemoryRouter>,
    )
    expect(html).toContain('role="search"')
    expect(html).toContain('for="explore-search"')
    expect(html).toContain('Loading dataset catalog...')
    expect(html).toMatch(/<fieldset[^>]+disabled=""/)
    for (const filter of ['modality', 'task', 'license', 'year']) {
      expect(html).toContain(`for="explore-${filter}"`)
    }
    expect(html).toContain('href="/OpenDatasets/datasets"')
    expect(html).toContain('href="/OpenDatasets/collections"')
    for (const collection of researchCollections) {
      expect(html).toContain(`href="/OpenDatasets/collections/${collection.slug}"`)
    }
  })
})
