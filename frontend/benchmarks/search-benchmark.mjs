// Offline, deterministic graded relevance comparison. Run from anywhere with the
// generated catalog present (npm --prefix frontend run prebuild).
import { readFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { performance } from 'node:perf_hooks'
import ts from 'typescript'
import * as current from '../src/utils/datasetFilters.ts'

const baselineCommit = '231da726dea1b76f0f3db7ca65267c6efd74aef9'
const root = fileURLToPath(new URL('../../', import.meta.url))
const oldSource = execFileSync('git', ['show', baselineCommit + ':frontend/src/utils/datasetFilters.ts'], { cwd: root, encoding: 'utf8' })
const oldJs = ts.transpileModule(oldSource, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2023 } }).outputText
const baseline = await import('data:text/javascript;base64,' + Buffer.from(oldJs).toString('base64'))
const catalog = JSON.parse(readFileSync(new URL('../public/data/catalog.json', import.meta.url), 'utf8'))
const queries = JSON.parse(readFileSync(new URL('./search-queries.json', import.meta.url), 'utf8'))
const probes = JSON.parse(readFileSync(new URL('./semantic-probes.json', import.meta.url), 'utf8'))
const ids = new Set(catalog.map(x => x.slug))
for (const q of [...queries,...probes]) for (const id of Object.keys(q.relevant)) if (!ids.has(id)) throw Error('Missing judged record: ' + id)
const k = 5
const search = (engine, catalog, q) => engine.sortDatasets(engine.filterDatasets(catalog, { searchQuery: q }), 'default', q)
function metrics(results, relevant) {
  const gains = results.slice(0,k).map(x => relevant[x.slug] ?? 0)
  const dcg = arr => arr.reduce((sum,g,i) => sum + (2**g - 1) / Math.log2(i + 2), 0)
  const ideal = dcg(Object.values(relevant).sort((a,b)=>b-a).slice(0,k))
  const first = results.findIndex(x => relevant[x.slug] > 0)
  return { precisionAt5: gains.filter(x=>x>0).length/k, mrr: first < 0 ? 0 : 1/(first+1), ndcgAt5: ideal ? dcg(gains)/ideal : 0 }
}
const scoreQuery = q=>({
  query:q.query, kind:q.kind,
  baseline:metrics(search(baseline,catalog,q.query),q.relevant),
  current:metrics(search(current,catalog,q.query),q.relevant),
  beforeTop5:search(baseline,catalog,q.query).slice(0,k).map(x=>x.slug),
  afterTop5:search(current,catalog,q.query).slice(0,k).map(x=>x.slug),
})
const records = queries.map(scoreQuery)
const probeRecords = probes.map(scoreQuery)
function means(records, field) {
  return Object.fromEntries(Object.keys(records[0][field]).map(key=>[key,records.reduce((s,x)=>s+x[field][key],0)/records.length]))
}
function percentile(xs,p) { return xs[Math.min(xs.length-1,Math.ceil(xs.length*p)-1)] }
function timings(engine, sourceItems) {
  // Fresh record objects avoid leaking an already-built index from relevance evaluation.
  const items=sourceItems.map(item=>({...item}))
  const start=performance.now()
  search(engine,items,queries[0].query)
  const firstQueryMs=performance.now()-start
  for(const q of queries.slice(1)) search(engine,items,q.query)
  const firstPassMs=performance.now()-start
  const times=[]
  for(let rep=0;rep<4;rep++) for(const q of queries) {
    const start=performance.now();search(engine,items,q.query);times.push(performance.now()-start)
  }
  times.sort((a,b)=>a-b)
  return { samples:times.length, firstQueryMs, firstPassMs, medianMs:percentile(times,.5), p95Ms:percentile(times,.95), maxMs:times.at(-1) }
}
const scale = Number(process.env.SEARCH_BENCH_SCALE || 5)
const expanded=Array.from({length:scale},(_,i)=>catalog.map(x=>({...x,id:x.id+'-synthetic-'+i,slug:x.slug+'-synthetic-'+i}))).flat()
console.log(JSON.stringify({baselineCommit,recordCount:catalog.length,queryCount:queries.length,k,
  note:'Judged-only, small manually defined graded qrels; unjudged treated as zero. Synthetic scale clones metadata, not independent datasets.',
  overall:{baseline:means(records,'baseline'),current:means(records,'current')},
  groups:Object.fromEntries([...new Set(queries.map(q=>q.kind))].map(kind=>{const rows=records.filter(r=>r.kind===kind);return [kind,{baseline:means(rows,'baseline'),current:means(rows,'current')}]})),
  latency:{catalog:{baseline:timings(baseline,catalog),current:timings(current,catalog)},synthetic:{records:expanded.length,baseline:timings(baseline,expanded),current:timings(current,expanded)}},
  records, paraphraseProbe:{queryCount:probeRecords.length,baseline:means(probeRecords,'baseline'),current:means(probeRecords,'current'),records:probeRecords}},null,2))
