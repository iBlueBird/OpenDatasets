// Run from frontend: node benchmarks/phase7-related-benchmark.mjs [catalog.json]
// Uses the merged Phase 6 scoring implementation as an independently pinned baseline.
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { performance } from 'node:perf_hooks'
import { createRelatedDatasetResolver } from '../src/utils/relatedDatasets.ts'

const baselineCommit = 'a698168'
const root = fileURLToPath(new URL('../../', import.meta.url))
const source = process.argv[2] || new URL('../public/data/catalog.json', import.meta.url)
const catalog = JSON.parse(readFileSync(source))
const scratch = mkdtempSync(join(tmpdir(), 'od-phase7-related-'))
const judgments = JSON.parse(readFileSync(new URL('./phase7-related-judgments.json', import.meta.url)))
const sizes = [catalog.length, 7_000, 10_000, 25_000]
try {
  for (const file of ['relatedDatasets.ts', 'catalogTaxonomy.ts']) {
    const old = execFileSync('git', ['show', baselineCommit + ':frontend/src/utils/' + file], { cwd: root, encoding: 'utf8' })
    writeFileSync(join(scratch, file), old)
  }
  const baseline = await import(pathToFileURL(join(scratch, 'relatedDatasets.ts')).href)
  const results = []
  function measure(factory, records, targets) {
    const start = performance.now()
    const resolve = factory(records)
    const indexMs = performance.now() - start
    const startRank = performance.now()
    const rankings = new Map(targets.map(target => [target.slug, resolve(target).map(row => row.slug)]))
    return { indexMs, rankMs: performance.now() - startRank, rankings }
  }
  function assess(rankings) {
    let precision = 0, rr = 0, ndcg = 0
    for (const { target, relevant } of judgments) {
      const hits = (rankings.get(target) || []).map(id => relevant[id]?.grade || 0)
      const dcg = grades => grades.reduce((sum, grade, index) => sum + (2 ** grade - 1) / Math.log2(index + 2), 0)
      const ideal = Object.values(relevant).map(x => x.grade).sort((a, b) => b - a).slice(0, 4)
      precision += hits.filter(x => x > 0).length / 4
      const first = hits.findIndex(x => x > 0)
      rr += first === -1 ? 0 : 1 / (first + 1)
      ndcg += dcg(hits) / dcg(ideal)
    }
    return { precisionAt4: precision / judgments.length, mrr: rr / judgments.length, ndcgAt4: ndcg / judgments.length }
  }
  const bySlug = new Set(catalog.map(row => row.slug))
  for (const { target, relevant } of judgments) {
    if (!bySlug.has(target) || Object.keys(relevant).some(x => !bySlug.has(x))) throw Error('Unknown judgment slug: ' + target)
  }
  for (const size of sizes) {
    // Synthetic clones are distinctly named; retain real field frequencies (not independent datasets).
    const isReal = size === catalog.length
    const records = isReal ? catalog : Array.from({ length: Math.ceil(size / catalog.length) }, (_, i) =>
      catalog.map(row => i === 0 ? row : ({ ...row, id: row.id + '-synthetic-' + i,
        slug: row.slug + '-synthetic-' + i, name: row.name + ' synthetic ' + i }))).flat().slice(0, size)
    // Exhaustive real-catalog parity; deterministic sampled targets at larger scales.
    const targets = isReal ? catalog : catalog.filter((_, i) => i % 50 === 0)
    const before = measure(baseline.createRelatedDatasetResolver, records, targets)
    const after = measure(createRelatedDatasetResolver, records, targets)
    const mismatches = targets.filter(x => JSON.stringify(before.rankings.get(x.slug)) !== JSON.stringify(after.rankings.get(x.slug))).map(x => x.slug)
    results.push({ records: records.length, targets: targets.length, before: { indexMs: before.indexMs, rankMs: before.rankMs }, after: { indexMs: after.indexMs, rankMs: after.rankMs }, mismatches,
      ...(isReal ? { judgments: judgments.length, beforeRelevance: assess(before.rankings), afterRelevance: assess(after.rankings) } : {}) })
  }
  console.log(JSON.stringify({ baselineCommit, node: process.version, results }, null, 2))
  if (results.some(x => x.mismatches.length)) process.exitCode = 1
} finally {
  rmSync(scratch, { recursive: true, force: true })
}
