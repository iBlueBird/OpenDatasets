import { describe, expect, it, vi } from 'vitest'
import type { DatasetMetadata } from '../types/dataset'
import { changeShortlists, csvCell, makeWorkspaceExport, parseShortlists, resolveSelection, validShortlistName, storeShortlistAction, SHORTLIST_KEY } from './researchWorkspace'

const dataset: DatasetMetadata = {
  schema_version: '1.0.0', id: 'test-id', slug: 'dataset-a', name: '=danger',
  description: 'A test.', homepage_url: 'https://example.org/dataset',
  publisher: { name: 'Test', type: 'academic' }, modalities: ['vision'], tasks: [], tags: [],
  license: { name: 'Unknown', status: 'unknown' },
  source_references: [{ title: 'First source', type: 'official_website', url: 'https://example.org/source' }],
  verification: { status: 'provisional' },
  citation: { bibtex: '@article{x, title={Title}}' },
}
const second = { ...dataset, id: 'test-id-b', slug: 'dataset-b', citation: undefined }

describe('research shortlist storage', () => {
  it('creates, renames, adds, toggles, and deletes independently of bookmarks', () => {
    let lists = changeShortlists([], { type: 'create', id: 'list-1', name: '  Vision  ' })
    lists = changeShortlists(lists, { type: 'add', id: 'list-1', slugs: ['dataset-a', 'dataset-a'] })
    expect(lists).toEqual([{ id: 'list-1', name: 'Vision', slugs: ['dataset-a'] }])
    lists = changeShortlists(lists, { type: 'rename', id: 'list-1', name: 'Methods' })
    lists = changeShortlists(lists, { type: 'toggle', id: 'list-1', slug: 'dataset-a' })
    expect(lists[0]).toEqual({ id: 'list-1', name: 'Methods', slugs: [] })
    expect(changeShortlists(lists, { type: 'delete', id: 'list-1' })).toEqual([])
  })
  it('rejects duplicate and invalid names', () => {
    const lists = [{ id: 'list-1', name: 'Vision', slugs: [] }]
    expect(() => changeShortlists(lists, { type: 'create', id: 'list-2', name: 'vision' })).toThrow()
    expect(() => validShortlistName('  ')).toThrow()
    expect(() => validShortlistName('bad\nname')).toThrow()
    expect(() => validShortlistName('a'.repeat(81))).toThrow()
  })
  it('validates stored data without overwriting corrupt contents', () => {
    expect(parseShortlists(null)).toEqual([])
    expect(parseShortlists('[{"id":"list-1","name":"A","slugs":["one","one"]}]')[0].slugs).toEqual(['one'])
    expect(() => parseShortlists('bad json')).toThrow()
    expect(() => parseShortlists('[{"id":"list-1","name":"A","slugs":["../x"]}]')).toThrow()
    expect(() => parseShortlists('[{"id":"list-1","name":"A","slugs":[]},{"id":"list-2","name":"a","slugs":[]}]')).toThrow()
  })
  it('does not claim persistence after a quota failure or overwrite malformed data', () => {
    const setItem = vi.fn(() => { throw new Error('quota exceeded') })
    const getItem = vi.fn().mockReturnValue(null)
    const dispatchEvent = vi.fn()
    vi.stubGlobal('window', { localStorage: { getItem, setItem }, dispatchEvent })
    try {
      const action = { type: 'create', id: 'list-1', name: 'Test' } as const
      expect(() => storeShortlistAction(action)).toThrow('quota exceeded')
      expect(setItem).toHaveBeenCalledWith(SHORTLIST_KEY, expect.any(String))
      expect(dispatchEvent).not.toHaveBeenCalled()
      setItem.mockClear()
      getItem.mockReturnValue('{broken')
      expect(() => storeShortlistAction(action)).toThrow()
      expect(setItem).not.toHaveBeenCalled()
    } finally {
      vi.unstubAllGlobals()
    }
  })
  it('limits shortlist count and resolves stale and duplicate slugs explicitly', () => {
    expect(() => changeShortlists(Array.from({ length: 50 }, (_, i) => ({ id: `list-${i}`, name: `List ${i}`, slugs: [] })), { type: 'create', id: 'new', name: 'New' })).toThrow()
    expect(resolveSelection([dataset], ['dataset-a', 'dataset-a', 'missing'])).toEqual({ records: [dataset], missingSlugs: ['missing'] })
  })
})

describe('reproducible workspace export', () => {
  it('roundtrips full metadata and records selected IDs, catalog version, missing slugs', () => {
    const output = makeWorkspaceExport('json', [dataset, second], ['dataset-a', 'unknown'], 'Vision', 'abcdef')
    expect(JSON.parse(output.content)).toMatchObject({ catalog_version: 'abcdef', selection_name: 'Vision', records: [dataset],
      selection: [{ id: 'test-id', slug: 'dataset-a' }], missing_slugs: ['unknown'] })
    expect(output.warning).toContain('1 selected dataset')
  })
  it('protects CSV formula cells, all quoting, and provides full record and sources', () => {
    for (const input of ['=1', '+SUM(1)', '-1+2', '@SUM(1)', '\t=1', '   =1', '＝1', '\nhello']) {
      expect(csvCell(input)).toBe('"\'' + input + '"')
    }
    expect(csvCell('a,"b"')).toBe('"a,""b"""')
    const output = makeWorkspaceExport('csv', [dataset], ['dataset-a'], '=name', 'abcdef')
    expect(output.content).toContain('"catalog_version","selection_name","id"')
    expect(output.content).toContain('"\'=name"')
    expect(output.content).toContain('"\'=danger"')
    expect(output.content).toContain('https://example.org/source')
    expect(output.content).toContain('"record_json"')
  })
  it('only exports supplied BibTeX and explicitly reports missing citations', () => {
    const output = makeWorkspaceExport('bibtex', [dataset, second], ['dataset-a', 'dataset-b'], 'Vision', 'abcdef')
    expect(output.content).toContain(dataset.citation!.bibtex)
    expect(output.content).toContain('% No supplied BibTeX: dataset-b')
    expect(output.content).toContain('https://example.org/source')
    expect(output.warning).toContain('1 dataset(s) have no supplied BibTeX')
    expect(() => makeWorkspaceExport('bibtex', [second], ['dataset-b'], 'Vision', 'abcdef')).toThrow('No supplied BibTeX')
    expect(() => makeWorkspaceExport('json', [dataset], [], 'Vision', 'abcdef')).toThrow('No available')
  })
})
