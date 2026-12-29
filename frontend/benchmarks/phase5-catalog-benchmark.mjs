// Catalog layout comparison: real source, repeated-metadata synthetic sizes.
// npm run prebuild, then node --expose-gc benchmarks/phase5-catalog-benchmark.mjs
import { readFileSync, readdirSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
import { performance } from 'node:perf_hooks'

const dataURL = new URL('../public/data/', import.meta.url)
const catalog = JSON.parse(readFileSync(new URL('catalog.json', dataURL)))
const details = new URL('datasets/', dataURL)
const stats = values => {
  const sorted = values.slice().sort((a,b) => a-b)
  return { median: sorted[Math.ceil(sorted.length / 2) - 1], max: sorted.at(-1), sum: sorted.reduce((a,b)=>a+b,0) }
}
const bytes = content => ({ raw: Buffer.byteLength(content), gzip: gzipSync(content).length })
const parseTimes = (content) => {
  const times = []
  for (let i=0; i<5; i++) {
    global.gc?.()
    const start = performance.now()
    const parsed = JSON.parse(content)
    times.push(performance.now() - start)
    if (parsed.length === 0) throw Error('Empty test catalog')
  }
  return stats(times)
}
// Candidate list/search projection only. Retains fields consumed by current
// result cards, lexical ranking and list facets, including citation year fallback.
const project = record => ({
  id: record.id, slug: record.slug, name: record.name, description: record.description,
  publisher: { name: record.publisher.name },
  tasks: record.tasks, tags: record.tags, modalities: record.modalities,
  license: { status: record.license.status, name: record.license.name, spdx_id: record.license.spdx_id, notes: record.license.notes },
  verification: { status: record.verification.status },
  dates: record.dates && { published: record.dates.published },
  sample_count: record.sample_count && { total: record.sample_count.total },
  size: record.size && { file_formats: record.size.file_formats },
  citation: record.citation && { paper_title: record.citation.paper_title, bibtex: record.citation.bibtex },
  languages: record.languages, geographic_coverage: record.geographic_coverage,
})
const sizes = [catalog.length, 7000, 10000, 25000].map(count => {
  const rows = count === catalog.length ? catalog : Array.from({length:count}, (_,i) => {
    const row = catalog[i % catalog.length]
    return { ...row, id: row.id+'-synthetic-'+i, slug: row.slug+'-synthetic-'+i }
  })
  const pretty = JSON.stringify(rows,null,2)+'\n'
  const compact = JSON.stringify(rows)
  const projection = JSON.stringify(rows.map(project))
  return {
    count, synthetic:count !== catalog.length,
    fullPretty: bytes(pretty), fullCompact: bytes(compact), candidateListProjection: bytes(projection),
    fullParseMs:parseTimes(pretty), projectionParseMs:parseTimes(projection),
  }
})
const detailFiles = readdirSync(details).filter(name => name.endsWith('.json') && name!=='_manifest.json')
const detailSizes = detailFiles.map(name => bytes(readFileSync(new URL(name, details))))
console.log(JSON.stringify({
  note:'Synthetic catalogs repeat real metadata with unique IDs/slugs, not real datasets. Local JSON parse only; gzip level default, not network timings. Candidate projection is not shipped and not approved as a canonical record.',
  node: process.version,
  actualCatalog: bytes(readFileSync(new URL('catalog.json',dataURL))),
  sizes,
  detailSnapshot: { files: detailFiles.length, raw:stats(detailSizes.map(x=>x.raw)), gzip:stats(detailSizes.map(x=>x.gzip)), cifar10:bytes(readFileSync(new URL('cifar-10.json',details))) },
},null,2))
