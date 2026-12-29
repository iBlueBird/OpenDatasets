// Node 24+: node --expose-gc benchmarks/phase8-search-scalability.mjs [catalog.json]
// Paired comparison of current source against the exact Phase 7 merge.
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { createHash } from 'node:crypto'
import { gzipSync } from 'node:zlib'
import { performance } from 'node:perf_hooks'

const baselineCommit = '41cfccf'
const root = fileURLToPath(new URL('../../', import.meta.url))
const path = process.argv[2] || fileURLToPath(new URL('../public/data/catalog.json', import.meta.url))
const input = JSON.parse(readFileSync(path))
if (!Array.isArray(input) || input.length !== 1400) throw Error("Use the pinned 1,400-record canonical catalog snapshot")
const specs = JSON.parse(readFileSync(new URL('./search-queries.json', import.meta.url)))
const sizes = [1400, 7000, 10000, 25000]
const repeats = Number(process.env.PHASE8_REPEATS || 3)
const modes = (process.env.PHASE8_MODES || 'baseline,current').split(',')
if (!Number.isSafeInteger(repeats) || repeats < 1 || repeats > 10 || modes.some(mode => !['baseline','current'].includes(mode))) throw Error('Invalid benchmark options')
const isChild = process.argv[3] === 'child'
const digest = value => createHash('sha256').update(JSON.stringify(value)).digest('hex')
const percentile = (values,p) => [...values].sort((a,b)=>a-b)[Math.max(0,Math.ceil(values.length*p)-1)]
function cpu(start) { const {user,system} = process.cpuUsage(start); return (user+system)/1000 }
function heap() { global.gc?.(); return process.memoryUsage().heapUsed / 1048576 }
function records(n) {
  if(n===input.length) return structuredClone(input)
  return Array.from({length:n},(_,i)=> {
    const copy = structuredClone(input[i%input.length])
    const suffix = '-synthetic-' + Math.floor(i/input.length)
    return {...copy,id:copy.id+suffix,slug:copy.slug+suffix}
  })
}
function rank(engine, items, query) {
  engine.prepareSearchCatalog(items,query)
  const ranks = items.map(row=>[row.slug,engine.searchRelevance(row,query),row.name])
    .filter(row=>row[1]>0)
    .sort((a,b)=>b[1]-a[1] || a[2].localeCompare(b[2]) || a[0].localeCompare(b[0]))
  return digest([ranks,engine.searchSuggestions(items,query)])
}
if (isChild) {
  const size = Number(process.argv[4])
  const mode = process.argv[5]
  const engine = await import(pathToFileURL(process.argv[6]).href)
  const queries=(size===input.length?specs:specs.filter((_,i)=>i%3===0)).map(x=>x.query)
  const items=records(size)
  const pre=heap(), start=performance.now(), startCPU=process.cpuUsage()
  const hashes=[rank(engine,items,queries[0])]
  const wallMs=performance.now()-start, cpuMs=cpu(startCPU)
  const coldHeapMiB=heap()-pre
  const warm=[]
  for(const query of queries.slice(1)){
    const t=performance.now()
    hashes.push(rank(engine,items,query))
    warm.push(performance.now()-t)
  }
  console.log(JSON.stringify({mode,wallMs,cpuMs,coldHeapMiB,warmP95Ms:percentile(warm,.95),digest:digest(hashes)}))
} else {
  const scratch=mkdtempSync(join(tmpdir(),'od-phase8-search-'))
  try {
    const baseline=execFileSync('git',['show',baselineCommit+':frontend/src/utils/searchEngine.ts'],{cwd:root,encoding:'utf8'})
    const current=readFileSync(new URL('../src/utils/searchEngine.ts',import.meta.url),'utf8')
    writeFileSync(join(scratch,'baseline.ts'),baseline)
    writeFileSync(join(scratch,'current.ts'),current)
    const rows=[]
    for(const size of sizes){
      const queries=(size===input.length?specs:specs.filter((_,i)=>i%3===0))
      const payload=Buffer.from(JSON.stringify(records(size)))
      const samples=Object.fromEntries(modes.map(mode=>[mode,[]]))
      for(let i=0;i<repeats;i++) for(const mode of i%2===0?modes:[...modes].reverse()){
        const output=execFileSync(process.execPath,['--expose-gc',fileURLToPath(import.meta.url),path,'child',String(size),mode,join(scratch,mode+'.ts')],{encoding:'utf8'})
        const result=JSON.parse(output)
        samples[mode].push(result)
        console.error(size,mode,i,JSON.stringify(result))
      }
      const digestMatches=new Set(Object.values(samples).flat().map(x=>x.digest)).size===1
      if(!digestMatches) process.exitCode=1
      const medians=Object.fromEntries(Object.entries(samples).map(([mode,values])=>[mode,Object.fromEntries(['wallMs','cpuMs','coldHeapMiB','warmP95Ms'].map(key=>[key,percentile(values.map(x=>x[key]),.5)]))]))
      rows.push({size,queries:queries.length,rawBytes:payload.length,gzipBytes:gzipSync(payload).length,digestMatches,medians,samples})
    }
    console.log(JSON.stringify({baselineCommit,node:process.version,repeats,modes,rows},null,2))
  } finally { rmSync(scratch,{recursive:true,force:true}) }
}
