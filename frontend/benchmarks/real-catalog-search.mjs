// Reproducible paired real-catalog search measurement. Node 24+.
// python scripts/generate_catalog.py --output /tmp/catalog.json --quiet
// node --expose-gc frontend/benchmarks/real-catalog-search.mjs /tmp/catalog.json
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { createHash } from 'node:crypto'
import { gzipSync } from 'node:zlib'
import { performance } from 'node:perf_hooks'
import { cpus, platform } from 'node:os'

const baselineCommit = '19ef62186a7550cf6cdc5e799508d3ec05baf36e'
const root = fileURLToPath(new URL('../../', import.meta.url))
const path = process.argv[2] || fileURLToPath(new URL('../public/data/catalog.json', import.meta.url))
const bytes = readFileSync(path)
const input = JSON.parse(bytes)
if (!Array.isArray(input) || input.length !== 5000) throw Error('Expected the pinned real 5,000-record catalog')
if (new Set(input.map(row => row.id)).size !== input.length
    || new Set(input.map(row => row.slug)).size !== input.length) throw Error('Duplicate catalog identities')
const specs = JSON.parse(readFileSync(new URL('./search-queries.json', import.meta.url))).map(x => x.query)
const broad = ['dataset', 'data', 'research', 'machine learning', 'image', 'classification']
const queries = [...new Set([...specs, ...broad])]
const repeats = Number(process.env.REAL_SEARCH_REPEATS || 5)
if (!Number.isSafeInteger(repeats) || repeats < 1 || repeats > 10) throw Error('Invalid repeat count')
const hash = value => createHash('sha256').update(JSON.stringify(value)).digest('hex')
const percentile = (values, p) => [...values].sort((a,b)=>a-b)[Math.max(0,Math.ceil(values.length*p)-1)]
function heap() { global.gc?.(); return process.memoryUsage().heapUsed / 1048576 }
function cpu(start) { const {user,system} = process.cpuUsage(start); return (user+system)/1000 }
function rankOnly(engine, query) {
  engine.prepareSearchCatalog(input, query)
  return input.map(row=>[row.slug,engine.searchRelevance(row,query),row.name])
    .filter(row=>row[1]>0)
    .sort((a,b)=>b[1]-a[1] || a[2].localeCompare(b[2]) || a[0].localeCompare(b[0]))
}
function rank(engine, query) {
  return [rankOnly(engine,query),engine.searchSuggestions(input,query)]
}
if (process.argv[3] === 'child') {
  const mode=process.argv[4]
  const engine=await import(pathToFileURL(process.argv[5]).href)
  const pre=heap(), start=performance.now(), startCPU=process.cpuUsage()
  const coldRank=rankOnly(engine,queries[0])
  const coldIndexAndRankMs=performance.now()-start
  const suggestionStart=performance.now()
  const cold=[coldRank,engine.searchSuggestions(input,queries[0])]
  const coldSuggestionMs=performance.now()-suggestionStart
  const coldMs=performance.now()-start
  const coldCPUMs=cpu(startCPU), coldHeapMiB=heap()-pre
  const hashes=[hash(cold)]
  const warm=[]
  for (const query of queries.slice(1)) {
    const t=performance.now()
    const result=rank(engine,query)
    warm.push(performance.now()-t)
    hashes.push(hash(result))
  }
  // Scores are already materialized by filtering/ranking in the actual
  // Datasets page. Isolate autocomplete's selection cost for broad queries.
  const suggestionTimes=[], broadMatches={}
  for (const query of broad) {
    const [ranks]=rank(engine,query)
    broadMatches[query]=ranks.length
    const suggestionHashes=[]
    for (let repeat=0;repeat<12;repeat++) {
      const t=performance.now()
      const suggestions=engine.searchSuggestions(input,query)
      suggestionTimes.push(performance.now()-t)
      suggestionHashes.push(hash(suggestions))
    }
    hashes.push(hash(suggestionHashes))
  }
  console.log(JSON.stringify({mode,coldMs,coldIndexAndRankMs,coldSuggestionMs,coldCPUMs,coldHeapMiB,
    warmMedianMs:percentile(warm,.5),warmP95Ms:percentile(warm,.95),
    broadSuggestionMedianMs:percentile(suggestionTimes,.5),
    broadSuggestionP95Ms:percentile(suggestionTimes,.95),broadMatches,digest:hash(hashes)}))
} else {
  const scratch=mkdtempSync(join(tmpdir(),'od-real-search-'))
  try {
    const baseline=execFileSync('git',['show',baselineCommit+':frontend/src/utils/searchEngine.ts'],{cwd:root,encoding:'utf8'})
    const current=readFileSync(new URL('../src/utils/searchEngine.ts',import.meta.url),'utf8')
    writeFileSync(join(scratch,'baseline.ts'),baseline)
    writeFileSync(join(scratch,'current.ts'),current)
    const samples={baseline:[],current:[]}
    for(let i=0;i<repeats;i++) {
      for(const mode of i%2===0?['baseline','current']:['current','baseline']) {
        const output=execFileSync(process.execPath,['--expose-gc',fileURLToPath(import.meta.url),path,'child',mode,join(scratch,mode+'.ts')],{encoding:'utf8'})
        const result=JSON.parse(output)
        samples[mode].push(result)
        console.error(mode,i,JSON.stringify(result))
      }
    }
    const digestMatches=new Set(Object.values(samples).flat().map(x=>x.digest)).size===1
    if(!digestMatches) process.exitCode=1
    const keys=['coldMs','coldIndexAndRankMs','coldSuggestionMs','coldCPUMs','coldHeapMiB','warmMedianMs','warmP95Ms','broadSuggestionMedianMs','broadSuggestionP95Ms']
    const medians=Object.fromEntries(Object.entries(samples).map(([mode,values])=>[mode,Object.fromEntries(keys.map(key=>[key,percentile(values.map(x=>x[key]),.5)]))]))
    console.log(JSON.stringify({baselineCommit,node:process.version,platform:platform(),cpuModel:cpus()[0]?.model,availableLogicalCpus:cpus().length,
      records:input.length,queryCount:queries.length,repeats,catalogSha256:createHash('sha256').update(bytes).digest('hex'),
      rawBytes:bytes.length,gzipBytes:gzipSync(bytes).length,digestMatches,medians,samples},null,2))
  } finally { rmSync(scratch,{recursive:true,force:true}) }
}
