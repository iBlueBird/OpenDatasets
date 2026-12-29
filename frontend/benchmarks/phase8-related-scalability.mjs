// Node 24+: node --expose-gc benchmarks/phase8-related-scalability.mjs [catalog.json]
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath,pathToFileURL } from 'node:url'
import { createHash } from 'node:crypto'
import { performance } from 'node:perf_hooks'
const baselineCommit='41cfccf'
const root=fileURLToPath(new URL('../../',import.meta.url))
const path=process.argv[2] || fileURLToPath(new URL('../public/data/catalog.json',import.meta.url))
const catalog=JSON.parse(readFileSync(path))
if (!Array.isArray(catalog) || catalog.length !== 1400) throw Error("Use the pinned 1,400-record canonical catalog snapshot")
const isChild=process.argv[3]==='child'
const repeats=Number(process.env.PHASE8_REPEATS || 3)
const modes=(process.env.PHASE8_MODES || "baseline,current").split(",")
if (!Number.isSafeInteger(repeats) || repeats < 1 || repeats > 10 || modes.some(mode => !['baseline','current'].includes(mode))) throw Error('Invalid benchmark options')
const heap=()=>{global.gc?.();return process.memoryUsage().heapUsed/1048576}
const cpu=start=>{const {user,system}=process.cpuUsage(start);return (user+system)/1000}
const median=values=>[...values].sort((a,b)=>a-b)[Math.floor(values.length/2)]
if(isChild){
  const size=Number(process.argv[4])
  const engine=await import(pathToFileURL(process.argv[5]).href)
  const isReal=size===catalog.length
  const records=isReal?catalog:Array.from({length:size},(_,i)=>{
    const row=catalog[i%catalog.length], generation=Math.floor(i/catalog.length)
    return generation===0?row:{...row,id:row.id+'-synthetic-'+generation,slug:row.slug+'-synthetic-'+generation,name:row.name+' synthetic '+generation}
  })
  const targets=isReal?records:catalog.filter((_,i)=>i%5===0)
  const before=heap(),t=performance.now(),c=process.cpuUsage()
  const resolver=engine.createRelatedDatasetResolver(records)
  const indexMs=performance.now()-t,indexCPU=cpu(c),indexHeapMiB=heap()-before
  const start=performance.now(),startCPU=process.cpuUsage()
  const digest=createHash('sha256').update(JSON.stringify(targets.map(row=>resolver(row).map(x=>x.slug)))).digest('hex')
  const rankingMs=performance.now()-start,rankingCPU=cpu(startCPU)
  console.log(JSON.stringify({indexMs,indexCPU,indexHeapMiB,rankingMs,rankingCPU,digest}))
} else {
  const scratch=mkdtempSync(join(tmpdir(),'od-phase8-related-'))
  try {
    for(const file of ['relatedDatasets.ts','catalogTaxonomy.ts']){
      writeFileSync(join(scratch,file),execFileSync('git',['show',baselineCommit+':frontend/src/utils/'+file],{cwd:root,encoding:'utf8'}))
    }
    const current=fileURLToPath(new URL('../src/utils/relatedDatasets.ts',import.meta.url))
    const rows=[]
    for(const size of [1400,7000,10000,25000]){
      const targets=size===catalog.length?catalog.length:Math.ceil(catalog.length/5)
      const samples=Object.fromEntries(modes.map(mode=>[mode,[]]))
      for(let i=0;i<repeats;i++) for(const mode of i%2===0?modes:[...modes].reverse()){
        const output=execFileSync(process.execPath,['--expose-gc',fileURLToPath(import.meta.url),path,'child',String(size),mode==='baseline'?join(scratch,'relatedDatasets.ts'):current],{encoding:'utf8'})
        const result=JSON.parse(output)
        samples[mode].push(result)
        console.error(size,mode,i,JSON.stringify(result))
      }
      const digestMatches=new Set(Object.values(samples).flat().map(x=>x.digest)).size===1
      if(!digestMatches) process.exitCode=1
      const medians=Object.fromEntries(Object.entries(samples).map(([mode,values])=>[mode,Object.fromEntries(['indexMs','indexCPU','indexHeapMiB','rankingMs','rankingCPU'].map(k=>[k,median(values.map(x=>x[k]))]))]))
      rows.push({size,targets,digestMatches,medians,samples})
    }
    console.log(JSON.stringify({baselineCommit,node:process.version,repeats,modes,rows},null,2))
  } finally {rmSync(scratch,{recursive:true,force:true})}
}
