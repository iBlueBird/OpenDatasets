// Reproducible search index experiment: Node 24+, generated canonical catalog.
// No production dependencies. Run with node --expose-gc phase5-index-benchmark.mjs.
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { performance } from 'node:perf_hooks'
import { createHash } from 'node:crypto'
import { gzipSync } from 'node:zlib'
import { Worker, isMainThread, parentPort } from 'node:worker_threads'
import ts from 'typescript'

const BASE = 'c692782753d772d367fbc1e2dbeded5ce63a7755'
const root = fileURLToPath(new URL('../../', import.meta.url))
const catalogPath = process.env.PHASE5_CATALOG || fileURLToPath(new URL('../public/data/catalog.json', import.meta.url))
const querySpecs = JSON.parse(readFileSync(new URL('./search-queries.json', import.meta.url), 'utf8'))
const queries = querySpecs.map(q=>q.query)
const syntheticQueries = querySpecs.filter((_,i)=>i%3===0)
const specsFor = items => items.length===1400 ? querySpecs : syntheticQueries
const nameCollator = new Intl.Collator(undefined,{sensitivity:'base'})
const now = () => performance.now()
const mb = n => n / 1048576
const cpuMs = start => { const {user,system}=process.cpuUsage(start); return (user+system)/1000 }
const sampleMemory = () => { global.gc?.(); return process.memoryUsage() }
const digest = values => createHash('sha256').update(JSON.stringify(values)).digest('hex')
const percent = (values,p) => [...values].sort((a,b)=>a-b)[Math.max(0,Math.ceil(values.length*p)-1)]
const source = mode => mode === 'phase4'
  ? execFileSync('git',['show',BASE+':frontend/src/utils/searchEngine.ts'],{cwd:root,encoding:'utf8'})
  : readFileSync(new URL('../src/utils/searchEngine.ts',import.meta.url),'utf8')

// Benchmark-only build-time representation. Integer record/field references
// avoid duplicating normalized terms; JSON arrays avoid prototype-sensitive keys.
// No runtime import, fetch, or trust boundary added to the application.
const experiment = `
export function serializeIndex(items: DatasetMetadata[]): unknown {
  const index = lexiconFor(items)
  const position = new Map(items.map((item,i)=>[item,i]))
  const fields: Field[] = []
  const fieldLookup = new Map<string,number>()
  const records = items.map(item=>compactDocumentFor(item).fields.map(field=>{
    const key = JSON.stringify([field.kind,field.text])
    const found = fieldLookup.get(key)
    if (found !== undefined) return found
    const i=fields.length; fields.push(field); fieldLookup.set(key,i); return i
  }))
  const posts = (m: Map<string, DatasetMetadata[]>) => Array.from(m,([word,items])=>[word,items.map(x=>position.get(x))])
  return {fields:fields.map(f=>[f.kind,f.text]),records,words:posts(index.words),typos:[...index.typoWords],identities:posts(index.identities)}
}
export function hydrateIndex(items: DatasetMetadata[], raw: string, postingsOnly = false): void {
  // Inputs from a known local experiment only, never from a network source.
  const data=JSON.parse(raw)
  if(postingsOnly){
    const fieldCache: FieldCache = new Map()
    // Literal and compact fallback must remain exact, so normalize each record
    // from canonical metadata even if postings are supplied.
    for(const item of items) compactDocumentFor(item, fieldCache)
  } else {
    const fields: Field[] = data.fields.map(([kind,text]:[FieldKind,string])=>({kind,text,compact:compact(text),weight:WEIGHTS[kind],tokens:text.split(' ')}))
    items.forEach((item,i)=>{
      const fs:Field[] = data.records[i].map((id:number)=>fields[id])
      compactDocuments.set(item,{
        fields:fs, identities:fs.filter(f=>f.kind==='identity').map(f=>f.compact),
        literalText:fs.map(f=>f.text).join('\\0'),
        compactText:fs.filter(f=>isStrongField(f.kind)).map(f=>f.compact).join('\\0')
      })
    })
  }
  const posts = (rows:[string,number[]][])=>new Map(rows.map(([word,ids])=>[word,ids.map(id=>items[id])]))
  lexicons.set(items,{ cursor:items.length,records:new WeakSet(items),words:posts(data.words),typoWords:new Set(data.typos), identities:posts(data.identities),fieldCache:new Map() })
}
`
async function engine(mode) {
  const input = source(mode)+(mode==='phase4'?'':experiment)
  const js=ts.transpileModule(input,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2023}}).outputText
  return import('data:text/javascript;base64,'+Buffer.from(js).toString('base64'))
}
function records(n) {
  const input=JSON.parse(readFileSync(catalogPath,'utf8'))
  if(n===input.length) return input
  return Array.from({length:n},(_,i)=>({...input[i%input.length],id:input[i%input.length].id+'-synthetic-'+Math.floor(i/input.length),slug:input[i%input.length].slug+'-synthetic-'+Math.floor(i/input.length)}))
}
function search(e,items,q) {
  e.prepareSearchCatalog(items,q)
  return items.map(item=>({slug:item.slug,name:item.name,score:e.searchRelevance(item,q)}))
    .filter(x=>x.score>0).sort((a,b)=>b.score-a.score||nameCollator.compare(a.name,b.name)||a.slug.localeCompare(b.slug))
}
function metrics(result,q) {
  const gains=result.slice(0,5).map(x=>q.relevant[x.slug]??0)
  const dcg=values=>values.reduce((sum,g,i)=>sum+(2**g-1)/Math.log2(i+2),0)
  const ideal=dcg(Object.values(q.relevant).sort((a,b)=>b-a).slice(0,5))
  const first=result.findIndex(x=>q.relevant[x.slug]>0)
  return {precisionAt5:gains.filter(x=>x>0).length/5,mrr:first<0?0:1/(first+1),ndcgAt5:ideal?dcg(gains)/ideal:0}
}
function runQueries(e,items,hydrate,onFirst) {
  const specs=specsFor(items), queries=specs.map(q=>q.query)
  const before=sampleMemory()
  const start=now(), cpuStart=process.cpuUsage()
  hydrate?.()
  const indexReady=now()
  const first=search(e,items,queries[0])
  const firstQueryMs=now()-start, firstQueryCpuMs=cpuMs(cpuStart)
  onFirst?.(first)
  const cold=sampleMemory()
  const hashes=[digest(first)]
  const relevance=[metrics(first,specs[0])]
  const suggestions = items.length===1400 ? [e.searchSuggestions(items,queries[0])] : []
  for(let i=1;i<queries.length;i++){
    const rows=search(e,items,queries[i]); hashes.push(digest(rows));relevance.push(metrics(rows,specs[i]))
    if(items.length===1400) suggestions.push(e.searchSuggestions(items,queries[i]))
  }
  const times=[], cpuTimes=[]
  for(let rep=0;rep<2;rep++) for(const q of queries){const t=now(), cpu=process.cpuUsage();search(e,items,q);times.push(now()-t);cpuTimes.push(cpuMs(cpu))}
  const after=sampleMemory()
  return {hydrationMs:indexReady-start,firstQueryMs,firstQueryCpuMs,warmCpuMedianMs:percent(cpuTimes,.5),warmCpuP95Ms:percent(cpuTimes,.95),warmMedianMs:percent(times,.5),warmP95Ms:percent(times,.95),warmSamples:times.length,
    coldRetainedHeapMiB:mb(cold.heapUsed-before.heapUsed),warmRetainedHeapMiB:mb(after.heapUsed-before.heapUsed),finalRssMiB:mb(after.rss),
    fullRankAndScoreDigest:digest(hashes),suggestionsDigest:suggestions.length?digest(suggestions):null,relevance:items.length===1400?Object.fromEntries(Object.keys(relevance[0]).map(k=>[k,relevance.reduce((sum,x)=>sum+x[k],0)/relevance.length])):null}
}
if(!isMainThread){
  const e=await engine('compact')
  let items
  parentPort.on('message',({catalog,q})=>{
    if(catalog){items=catalog;const result=runQueries(e,items,undefined,rows=>parentPort.postMessage({first:rows}));parentPort.postMessage({summary:result})}
    else parentPort.postMessage(search(e,items,q))
  })
} else if(process.argv[2]==='child'){
  const mode=process.argv[3], n=Number(process.argv[4]), items=records(n), rawCatalog=JSON.stringify(items)
  const payload={catalogBytes:Buffer.byteLength(rawCatalog),catalogGzipBytes:gzipSync(rawCatalog).length}
  let result
  if(mode==='worker'){
    // Node worker_threads proxy for browser Web Worker structure-clone/dispatch.
    // Measure round-trip and duplicate-memory trade-off; not browser latency.
    const w=new Worker(new URL(import.meta.url))
    let worst=0,last=now()
    const timer=setInterval(()=>{const t=now();worst=Math.max(worst,t-last-10);last=t},10)
    const start=now()
    let firstRoundTripMs
    const ready=new Promise((resolve,reject)=>{
      w.on('message',message=>{
        if(message.first) firstRoundTripMs=now()-start
        if(message.summary) resolve(message.summary)
      })
      w.once('error',reject)
    })
    w.postMessage({catalog:items})
    const workerResult=await ready
    const firstPassRoundTripMs=now()-start
    const rt=[]
    for(const {query:q} of specsFor(items)){
      const t=now()
      const response=new Promise(r=>w.once('message',r))
      w.postMessage({q})
      await response;rt.push(now()-t)
    }
    clearInterval(timer)
    result={...workerResult,firstRoundTripMs,firstPassRoundTripMs,warmRoundTripMedianMs:percent(rt,.5),warmRoundTripP95Ms:percent(rt,.95),parentMaxTimerDelayMs:worst}
    await w.terminate()
  } else {
    const e=await engine(mode)
    let serializedPath=process.argv[5]
    if(mode==='generate'){
      const t=now(), index=e.serializeIndex(items), raw=JSON.stringify(index)
      writeFileSync(serializedPath,raw)
      const postingsOnly=JSON.stringify({words:index.words,typos:index.typos,identities:index.identities})
      writeFileSync(serializedPath+'.postings',postingsOnly)
      result={buildMs:now()-t,indexBytes:Buffer.byteLength(raw),indexGzipBytes:gzipSync(raw).length,postingsOnlyBytes:Buffer.byteLength(postingsOnly),postingsOnlyGzipBytes:gzipSync(postingsOnly).length}
    } else result=runQueries(e,items, mode==='serialized' ?()=>e.hydrateIndex(items,readFileSync(serializedPath,'utf8')):mode==='postings-only'?()=>e.hydrateIndex(items,readFileSync(serializedPath+'.postings','utf8'),true):undefined)
  }
  console.log(JSON.stringify({mode,n,...payload,...result}))
} else if(process.argv[2]==='cold-ab') {
  // Alternate fresh immutable catalog arrays in one process to reduce shared
  // machine timing drift. JIT/engine module startup is excluded; index is cold.
  const engines={phase4:await engine('phase4'),compact:await engine('compact')}
  const input=records(1400), samples={phase4:[],compact:[]}
  for(let rep=0;rep<5;rep++){
    for(const mode of rep%2===0?['phase4','compact']:['compact','phase4']){
      const items=input.map(x=>({...x}))
      sampleMemory()
      const t=now(),cpu=process.cpuUsage()
      const result=search(engines[mode],items,queries[0])
      samples[mode].push({wallMs:now()-t,cpuMs:cpuMs(cpu),digest:digest(result)})
    }
  }
  const all=[...samples.phase4,...samples.compact]
  if(new Set(all.map(x=>x.digest)).size!==1) throw Error('Cold A/B result mismatch')
  const medians=Object.fromEntries(Object.entries(samples).map(([mode,rows])=>[mode,{wallMs:percent(rows.map(x=>x.wallMs),.5),cpuMs:percent(rows.map(x=>x.cpuMs),.5)}]))
  console.log(JSON.stringify({query:queries[0],records:input.length,samples,medians,notes:'Five alternating fresh catalog instances per variant. Same process: module startup excluded, index cold; GC before each sample. Shared machine, not CPU-throttled browser.'},null,2))
} else {
  const dir=mkdtempSync(join(tmpdir(),'od-index-'))
  const rows=[]
  try{
    for(const n of (process.env.PHASE5_SIZES||'1400,7000,10000,25000').split(',').map(Number)){
      const f=join(dir,n+'.json')
      for(const mode of (process.env.PHASE5_MODES||'phase4,compact,generate,serialized,postings-only,worker').split(',')){
        const raw=execFileSync(process.execPath,['--expose-gc',fileURLToPath(import.meta.url),'child',mode,String(n),f],{encoding:'utf8',maxBuffer:4*1024*1024})
        const row=JSON.parse(raw);rows.push(row)
        console.error(mode,n,JSON.stringify(row))
      }
      const group=rows.filter(x=>x.n===n&&x.fullRankAndScoreDigest)
      if(new Set(group.map(x=>x.fullRankAndScoreDigest)).size!==1) throw Error('Ranking/score mismatch at '+n)
      if(new Set(group.map(x=>x.suggestionsDigest)).size!==1) throw Error('Suggestion mismatch at '+n)
      rmSync(f,{force:true})
      rmSync(f+'.postings',{force:true})
    }
  }finally{rmSync(dir,{recursive:true,force:true})}
  console.log(JSON.stringify({baselineCommit:BASE,environment:{node:process.version,platform:process.platform,arch:process.arch},queryCount:queries.length,syntheticQueryCount:syntheticQueries.length,notes:'Synthetic records repeat catalog metadata with unique IDs, not independent datasets. Fresh process per variant and scale; 48 warm real queries or 16 synthetic queries (every third representative query); exact rank and score digests; pre-created Intl.Collator for equivalent name tie-breaks; retained heap after explicit GC; worker results include Node worker communication overhead, not browser. Serialized hydration includes local file read and JSON parse, excludes network transfer.',rows},null,2))
}
