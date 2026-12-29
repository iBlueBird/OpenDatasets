import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import type { DatasetMetadata } from '../types/dataset'
import {
  fetchCatalog,
  fetchCatalogCount,
  getDatasetBySlug,
  clearCatalogCache,
  isValidDatasetRecord,
  validateCatalog,
  getDatasetDetail,
  CATALOG_VERSION,
  isDatasetSlugAsync,
} from './catalogService'

const validDataset: DatasetMetadata = {
  schema_version: '1.0.0',
  id: 'cifar-10',
  slug: 'cifar-10',
  name: 'CIFAR-10',
  description: '60,000 32x32 colour images in 10 classes.',
  homepage_url: 'https://www.cs.toronto.edu/~kriz/cifar.html',
  publisher: {
    name: 'University of Toronto',
    type: 'academic',
  },
  modalities: ['vision'],
  tasks: ['image-classification'],
  tags: ['benchmark', 'computer-vision'],
  license: {
    status: 'unspecified_by_source',
    name: 'Unspecified',
  },
  source_references: [
    {
      title: 'Official Homepage',
      url: 'https://www.cs.toronto.edu/~kriz/cifar.html',
      type: 'official_website',
    },
  ],
  verification: {
    status: 'verified',
  },
}

const validDataset2: DatasetMetadata = {
  schema_version: '1.0.0',
  id: 'iris',
  slug: 'iris',
  name: 'Iris Plants Database',
  description: '150 instances with 4 attributes.',
  homepage_url: 'https://archive.ics.uci.edu/dataset/53/iris',
  publisher: {
    name: 'UCI ML Repository',
    type: 'academic',
  },
  modalities: ['tabular'],
  tasks: ['tabular-classification'],
  tags: ['tabular', 'benchmark'],
  license: {
    status: 'verified_open',
    name: 'CC-BY-4.0',
  },
  source_references: [
    {
      title: 'UCI Page',
      url: 'https://archive.ics.uci.edu/dataset/53/iris',
      type: 'official_website',
    },
  ],
  verification: {
    status: 'verified',
  },
}

describe('Runtime Catalog Validation', () => {
  it('validates a complete valid dataset record', () => {
    expect(isValidDatasetRecord(validDataset)).toBe(true)
    expect(isValidDatasetRecord(validDataset2)).toBe(true)
  })

  it('rejects non-object candidates', () => {
    expect(isValidDatasetRecord(null)).toBe(false)
    expect(isValidDatasetRecord(undefined)).toBe(false)
    expect(isValidDatasetRecord('not-an-object')).toBe(false)
    expect(isValidDatasetRecord(12345)).toBe(false)
    expect(isValidDatasetRecord([])).toBe(false)
  })

  it('rejects records missing id, slug, or name', () => {
    expect(isValidDatasetRecord({ ...validDataset, id: '' })).toBe(false)
    expect(isValidDatasetRecord({ ...validDataset, id: '   ' })).toBe(false)
    expect(isValidDatasetRecord({ ...validDataset, slug: '' })).toBe(false)
    expect(isValidDatasetRecord({ ...validDataset, slug: undefined })).toBe(false)
    expect(isValidDatasetRecord({ ...validDataset, slug: '../outside' })).toBe(false)
    expect(isValidDatasetRecord({ ...validDataset, name: '' })).toBe(false)
    expect(isValidDatasetRecord({ ...validDataset, name: null })).toBe(false)
  })

  it('rejects records with missing or invalid publisher', () => {
    expect(isValidDatasetRecord({ ...validDataset, publisher: null })).toBe(false)
    expect(isValidDatasetRecord({ ...validDataset, publisher: {} })).toBe(false)
    expect(isValidDatasetRecord({ ...validDataset, publisher: { name: '' } })).toBe(false)
  })

  it('rejects records with empty or invalid modalities', () => {
    expect(isValidDatasetRecord({ ...validDataset, modalities: [] })).toBe(false)
    expect(isValidDatasetRecord({ ...validDataset, modalities: 'vision' })).toBe(false)
    expect(isValidDatasetRecord({ ...validDataset, modalities: null })).toBe(false)
  })

  it('rejects records with invalid tasks, tags, or source_references arrays', () => {
    expect(isValidDatasetRecord({ ...validDataset, tasks: null })).toBe(false)
    expect(isValidDatasetRecord({ ...validDataset, tags: 'not-an-array' })).toBe(false)
    expect(isValidDatasetRecord({ ...validDataset, source_references: {} })).toBe(false)
  })

  it.each([
    'javascript:alert(1)',
    'data:text/html,unsafe',
    '//example.org/dataset',
    'https://name:secret@example.org/dataset',
    'https://example.org:99999/dataset',
  ])('rejects unsafe external catalog links: %s', (url) => {
    expect(isValidDatasetRecord({ ...validDataset, homepage_url: url })).toBe(false)
    expect(isValidDatasetRecord({
      ...validDataset, publisher: { ...validDataset.publisher, url },
    })).toBe(false)
    expect(isValidDatasetRecord({
      ...validDataset, license: { ...validDataset.license, url },
    })).toBe(false)
    expect(isValidDatasetRecord({
      ...validDataset, source_references: [{ ...validDataset.source_references[0], url }],
    })).toBe(false)
    expect(isValidDatasetRecord({
      ...validDataset, citation: { paper_url: url },
    })).toBe(false)
  })

  it('rejects an unsafe DOI URL and malformed source-reference records', () => {
    expect(isValidDatasetRecord({
      ...validDataset, citation: { doi: 'https://name:password@example.org/10.1234/demo' },
    })).toBe(false)
    expect(isValidDatasetRecord({ ...validDataset, source_references: [null] })).toBe(false)
    expect(isValidDatasetRecord({ ...validDataset, source_references: [{ url: 'https://example.org' }] })).toBe(false)
  })

  it('rejects records with invalid license or verification structures', () => {
    expect(isValidDatasetRecord({ ...validDataset, license: null })).toBe(false)
    expect(isValidDatasetRecord({ ...validDataset, license: { name: 'MIT' } })).toBe(false)
    expect(isValidDatasetRecord({ ...validDataset, verification: null })).toBe(false)
    expect(isValidDatasetRecord({ ...validDataset, verification: {} })).toBe(false)
  })

  it('validateCatalog accepts a valid array of datasets', () => {
    const catalog = validateCatalog([validDataset, validDataset2])
    expect(catalog.length).toBe(2)
  })

  it('validateCatalog throws on non-array catalog payloads', () => {
    expect(() => validateCatalog(null)).toThrow('Malformed dataset catalog: expected JSON array.')
    expect(() => validateCatalog({ datasets: [validDataset] })).toThrow(
      'Malformed dataset catalog: expected JSON array.',
    )
    expect(() => validateCatalog('invalid')).toThrow('Malformed dataset catalog: expected JSON array.')
  })

  it('validateCatalog throws when a catalog record is malformed', () => {
    const malformed = [validDataset, { id: 'bad' }]
    expect(() => validateCatalog(malformed)).toThrow(
      'Malformed dataset catalog: record at index 1 is missing essential dataset properties.',
    )
  })
})

describe('Catalog Service Fetch and Error Handling', () => {
  beforeEach(() => {
    clearCatalogCache()
    vi.restoreAllMocks()
  })

  afterEach(() => {
    clearCatalogCache()
    vi.restoreAllMocks()
  })

  it('successfully fetches and caches dataset catalog', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => [validDataset, validDataset2],
    })
    vi.stubGlobal('fetch', fetchMock)

    const first = await fetchCatalog()
    expect(first.length).toBe(2)
    expect(first[0].id).toBe('cifar-10')
    expect(fetchMock).toHaveBeenCalledTimes(1)

    // Second call should hit the cache without re-fetching
    const second = await fetchCatalog()
    expect(second).toBe(first)
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('handles failed catalog requests (HTTP 404 / 500 error)', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: false,
      status: 404,
      statusText: 'Not Found',
    })
    vi.stubGlobal('fetch', fetchMock)

    await expect(fetchCatalog()).rejects.toThrow(
      'Failed to load dataset catalog: HTTP 404 (Not Found)',
    )
  })

  it('handles network-level fetch failures', async () => {
    const fetchMock = vi.fn().mockRejectedValue(new Error('Network connection timeout'))
    vi.stubGlobal('fetch', fetchMock)

    await expect(fetchCatalog()).rejects.toThrow('Network connection timeout')
  })

  it('handles malformed JSON response bodies', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => {
        throw new SyntaxError('Unexpected token < in JSON at position 0')
      },
    })
    vi.stubGlobal('fetch', fetchMock)

    await expect(fetchCatalog()).rejects.toThrow('Failed to parse dataset catalog:')
  })

  it('handles malformed catalog responses (non-array response)', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ error: 'Service Unavailable' }),
    })
    vi.stubGlobal('fetch', fetchMock)

    await expect(fetchCatalog()).rejects.toThrow('Malformed dataset catalog: expected JSON array.')
  })

  it('retries successfully when forceReload is requested or after failure', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: false,
        status: 503,
        statusText: 'Service Unavailable',
      })
      .mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => [validDataset],
      })
    vi.stubGlobal('fetch', fetchMock)

    // First attempt fails
    await expect(fetchCatalog()).rejects.toThrow('Failed to load dataset catalog: HTTP 503')

    // Second attempt (retry) succeeds because cache was not poisoned
    const retryResult = await fetchCatalog()
    expect(retryResult.length).toBe(1)
    expect(retryResult[0].id).toBe('cifar-10')
    expect(fetchMock).toHaveBeenCalledTimes(2)

    // Using forceReload explicitly calls fetch again
    await fetchCatalog({ forceReload: true })
    expect(fetchMock).toHaveBeenCalledTimes(3)
  })
})

describe('Generated dataset detail lookup and request isolation', () => {
  beforeEach(() => {
    clearCatalogCache()
    vi.restoreAllMocks()
  })

  afterEach(() => {
    clearCatalogCache()
    vi.unstubAllGlobals()
  })

  const detailResponse = (dataset: DatasetMetadata, related: DatasetMetadata[] = []) => ({
    ok: true, status: 200,
    json: async () => ({ version: CATALOG_VERSION, dataset, related }),
  })

  it('fetches a single versioned detail snapshot and shares metadata/recommendations', async () => {
    const fetchMock = vi.fn().mockResolvedValue(detailResponse(validDataset, [validDataset2]))
    vi.stubGlobal('fetch', fetchMock)
    const [metadata, snapshot] = await Promise.all([
      getDatasetBySlug('cifar-10'), getDatasetDetail('cifar-10'),
    ])
    expect(metadata).toEqual(validDataset)
    expect(snapshot?.related).toEqual([validDataset2])
    expect(await getDatasetDetail('cifar-10')).toBe(snapshot)
    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(fetchMock.mock.calls[0][0]).toMatch(/data\/datasets\/cifar-10\.json\?v=/)
  })

  it('trims input and resolves historical aliases to canonical endpoints', async () => {
    const weather = { ...validDataset, id: 'weatherbench-2', slug: 'weatherbench-2' }
    const shoppers = { ...validDataset2, id: 'online-shoppers-purchasing-intention', slug: 'online-shoppers-purchasing-intention' }
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(detailResponse(weather))
      .mockResolvedValueOnce(detailResponse(shoppers))
    vi.stubGlobal('fetch', fetchMock)
    expect(await getDatasetBySlug(' weatherbench2 ')).toEqual(weather)
    expect(await getDatasetBySlug('uci-online-shoppers-intention')).toEqual(shoppers)
    expect(await isDatasetSlugAsync('uci-online-shoppers-intention')).toBe(true)
    expect(fetchMock.mock.calls[0][0]).toMatch(/datasets\/weatherbench-2\.json\?v=/)
    expect(fetchMock.mock.calls[1][0]).toMatch(/datasets\/online-shoppers-purchasing-intention\.json\?v=/)
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it('returns null for HTTP 404 without downloading catalog', async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: false, status: 404 })
    vi.stubGlobal('fetch', fetchMock)
    expect(await getDatasetBySlug('nonexistent-slug')).toBeNull()
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it.each(['', '  ', undefined, null, '../catalog', 'a/b', '%2e%2e', 'https://evil.example', '\\evil', 'a?b'])(
    'rejects empty or invalid slug without a network request: %s', async slug => {
      const fetchMock = vi.fn()
      vi.stubGlobal('fetch', fetchMock)
      expect(await getDatasetBySlug(slug)).toBeNull()
      expect(fetchMock).not.toHaveBeenCalled()
    },
  )

  it('propagates transient errors and can retry without poisoning the cache', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce({ ok: false, status: 500 })
      .mockResolvedValueOnce(detailResponse(validDataset))
    vi.stubGlobal('fetch', fetchMock)
    await expect(getDatasetBySlug('cifar-10')).rejects.toThrow('Failed to load dataset details: HTTP 500')
    expect(await getDatasetBySlug('cifar-10', { forceReload: true })).toEqual(validDataset)
    expect(fetchMock.mock.calls[1][1]).toMatchObject({ cache: 'reload' })
  })

  it('rejects wrong-record, unsafe-link, duplicate and stale snapshots', async () => {
    const malformed = [
      { version: 'old', dataset: validDataset, related: [] },
      { version: CATALOG_VERSION, dataset: validDataset2, related: [] },
      { version: CATALOG_VERSION, dataset: validDataset, related: [validDataset] },
      { version: CATALOG_VERSION, dataset: validDataset, related: [validDataset2, validDataset2] },
      { version: CATALOG_VERSION, dataset: validDataset, related: [{ ...validDataset2, homepage_url: 'javascript:alert(1)' }] },
      { version: CATALOG_VERSION, dataset: validDataset, related: 'bad' },
    ]
    for (const payload of malformed) {
      vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => payload }))
      await expect(getDatasetDetail('cifar-10')).rejects.toThrow()
    }
  })

  it('uses the existing catalog cache for metadata consumers only when already loaded', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce({ ok: true, json: async () => [validDataset, validDataset2] })
      .mockResolvedValueOnce(detailResponse(validDataset, [validDataset2]))
    vi.stubGlobal('fetch', fetchMock)
    await fetchCatalog()
    expect(await getDatasetBySlug('cifar-10')).toEqual(validDataset)
    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect((await getDatasetDetail('cifar-10'))?.related).toEqual([validDataset2])
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })
})

describe('Compact catalog count', () => {
  beforeEach(() => {
    clearCatalogCache()
    vi.restoreAllMocks()
  })

  afterEach(() => {
    clearCatalogCache()
    vi.unstubAllGlobals()
  })

  it('fetches the summary instead of the entire catalog', async () => {
    const request = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ dataset_count: 1350 }) })
    vi.stubGlobal('fetch', request)
    await expect(fetchCatalogCount()).resolves.toBe(1350)
    expect(request).toHaveBeenCalledTimes(1)
    expect(request.mock.calls[0][0]).toMatch(/data\/catalog-summary\.json\?v=/)
  })

  it.each([null, {}, { dataset_count: -1 }, { dataset_count: 1.5 }, { dataset_count: '1350' }])(
    'rejects malformed summaries: %j',
    async (payload) => {
      vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => payload }))
      await expect(fetchCatalogCount()).rejects.toThrow('Invalid catalog summary')
    },
  )
})
