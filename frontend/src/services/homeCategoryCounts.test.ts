import { afterEach, describe, expect, it, vi } from 'vitest'
import { CATEGORIES } from '../utils/catalogTaxonomy'
import { fetchHomeCategoryCounts } from './homeCategoryCounts'

const valid = CATEGORIES.map((category, index) => ({
  id: category.id,
  dataset_count: index * 137,
}))

afterEach(() => vi.unstubAllGlobals())

describe('homepage category counts', () => {
  it('reads the existing small versioned API artifact, preserving true zero counts', async () => {
    const request = vi.fn().mockResolvedValue({ ok: true, json: async () => valid })
    vi.stubGlobal('fetch', request)
    const signal = new AbortController().signal
    await expect(fetchHomeCategoryCounts(signal)).resolves.toEqual(
      Object.fromEntries(valid.map(item => [item.id, item.dataset_count])),
    )
    expect(request).toHaveBeenCalledTimes(1)
    expect(request.mock.calls[0][0]).toMatch(/api\/v1\/categories\.json\?v=[a-f0-9]{64}$/)
    expect(request.mock.calls[0][1].signal).toBe(signal)
  })

  it.each([
    null,
    {},
    valid.slice(1),
    [...valid.slice(1), valid[1]],
    [{ ...valid[0], id: 'unexpected' }, ...valid.slice(1)],
    [{ ...valid[0], dataset_count: -1 }, ...valid.slice(1)],
    [{ ...valid[0], dataset_count: 1.5 }, ...valid.slice(1)],
    [{ ...valid[0], dataset_count: '12' }, ...valid.slice(1)],
    [null, ...valid.slice(1)],
  ])('rejects missing, duplicate or malformed category counts: %j', async (payload) => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => payload }))
    await expect(fetchHomeCategoryCounts()).rejects.toThrow('Invalid category counts')
  })

  it('does not fabricate counts on HTTP failure', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false }))
    await expect(fetchHomeCategoryCounts()).rejects.toThrow('Failed to load category counts')
  })
})
