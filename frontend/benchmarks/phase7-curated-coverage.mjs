// Compare heuristic output with the separate, evidence-backed relationship panel.
// This is coverage on a partial, curated judgment set, NOT an independent ranking test.
import { readFileSync } from 'node:fs'
import { createRelatedDatasetResolver } from '../src/utils/relatedDatasets.ts'
const read = path => JSON.parse(readFileSync(new URL(path, import.meta.url)))
const catalog = read('../public/data/catalog.json')
const judgments = read('./phase7-related-judgments.json')
const edges = read('../src/data/datasetRelationships.json').relationships
const bySlug = new Map(catalog.map(record => [record.slug, record]))
const resolve = createRelatedDatasetResolver(catalog)
const curated = new Map()
for (const { source_slug: a, target_slug: b } of edges) {
  for (const [source, target] of [[a,b],[b,a]]) {
    if (!curated.has(source)) curated.set(source, new Set())
    curated.get(source).add(target)
  }
}
const top = slug => new Set(resolve(bySlug.get(slug)).map(row => row.slug))
let relevantTotal = 0, heuristicHits = 0, unionHits = 0, linksTotal = 0, linksNotInTop4 = 0
for (const {target, relevant} of judgments) {
  const ranked = top(target)
  const union = new Set([...ranked, ...(curated.get(target) ?? [])])
  for (const [slug, label] of Object.entries(relevant)) {
    if (label.grade <= 0) continue
    relevantTotal++
    if (ranked.has(slug)) heuristicHits++
    if (union.has(slug)) unionHits++
  }
}
for (const [source, links] of curated) {
  const ranked = top(source)
  for (const target of links) {
    linksTotal++
    if (!ranked.has(target)) linksNotInTop4++
  }
}
console.log(JSON.stringify({judgments: judgments.length,relevantTotal,heuristicHits,unionHits,
  curatedPairs: edges.length,directionalLinksDisplayed:linksTotal,linksNotInTop4},null,2))
