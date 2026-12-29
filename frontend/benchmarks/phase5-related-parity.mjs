// Compare generated recommendation ranks against the merged Phase 4 algorithm.
// node benchmarks/phase5-related-parity.mjs         # all records
// RELATED_PARITY_STEP=20 node benchmarks/phase5-related-parity.mjs  # quick sample
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { performance } from 'node:perf_hooks'
import { createRelatedDatasetResolver } from '../src/utils/relatedDatasets.ts'

const root = fileURLToPath(new URL('../../', import.meta.url))
const source = new URL('../public/data/catalog.json', import.meta.url)
const catalog = JSON.parse(readFileSync(source))
const baselineCommit = 'c692782753d772d367fbc1e2dbeded5ce63a7755'
const scratch = mkdtempSync(join(tmpdir(),'od-related-baseline-'))
const step = Number(process.env.RELATED_PARITY_STEP || 1)
if (!Number.isSafeInteger(step) || step<1) throw Error('Invalid sampling step')
try {
  for (const file of ['datasetFilters.ts','searchEngine.ts','searchFacets.ts','relatedDatasets.ts']) {
    const old = execFileSync('git',['show',baselineCommit+':frontend/src/utils/'+file],{cwd:root,encoding:'utf8'})
    writeFileSync(join(scratch,file),old.replace("'./datasetFilters'","'./datasetFilters.ts'"))
  }
  const baseline = await import(pathToFileURL(join(scratch,'relatedDatasets.ts')).href)
  const select = createRelatedDatasetResolver(catalog)
  const targets = catalog.filter((_, i) => i % step === 0)
  const start = performance.now()
  const mismatches = []
  for (const target of targets) {
    const before = baseline.getRelatedDatasets(target,catalog).map(x=>x.slug)
    const after = select(target).map(x=>x.slug)
    const generated = JSON.parse(readFileSync(new URL('../public/data/datasets/'+target.slug+'.json',import.meta.url)))
      .related.map(x=>x.slug)
    if (JSON.stringify(before)!==JSON.stringify(after) || JSON.stringify(after)!==JSON.stringify(generated)) {
      mismatches.push({slug:target.slug,before,after,generated})
    }
  }
  console.log(JSON.stringify({baselineCommit,recordCount:catalog.length,checked:targets.length,mismatches,
    elapsedMs:performance.now()-start,locale:Intl.DateTimeFormat().resolvedOptions().locale},null,2))
  if (mismatches.length) process.exitCode=1
} finally {
  rmSync(scratch,{recursive:true,force:true})
}
