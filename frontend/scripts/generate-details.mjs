// Generate versioned, metadata-only detail snapshots from the validated catalog.
// Uses the same relatedness scorer as the client; no independent ranking logic.
import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync, mkdirSync, renameSync, rmSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { performance } from 'node:perf_hooks'
import { createRelatedDatasetResolver } from '../src/utils/relatedDatasets.ts'

const frontend = fileURLToPath(new URL('../', import.meta.url))
const dataDir = join(frontend, 'public/data')
const details = join(dataDir, 'datasets')
const versionPath = join(frontend, 'src/data/catalogVersion.json')
const catalogBytes = readFileSync(join(dataDir, 'catalog.json'))
const catalog = JSON.parse(catalogBytes)
const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/
const slugs = new Set()
for (const record of catalog) {
  if (typeof record.slug !== 'string' || !slugPattern.test(record.slug) || slugs.has(record.slug)) {
    throw new Error('Invalid or duplicate dataset slug in validated catalog')
  }
  slugs.add(record.slug)
}
const sha = bytes => createHash('sha256').update(bytes).digest('hex')
const catalogSha = sha(catalogBytes)
// Include renderer/ranker source in the version rather than relying on dates.
const digest = createHash('sha256').update(catalogBytes).update(readFileSync(new URL(import.meta.url)))
for (const file of readdirSync(join(frontend, 'src/utils')).filter(f => f.endsWith('.ts') && !f.endsWith('.test.ts')).sort()) {
  digest.update(file).update(readFileSync(join(frontend, 'src/utils', file)))
}
const version = digest.digest('hex')
const manifest = { version, catalog_sha256: catalogSha, dataset_count: catalog.length }
const temporary = details + '.tmp'
const start = performance.now()
const related = createRelatedDatasetResolver(catalog)
rmSync(temporary, { recursive: true, force: true })
mkdirSync(temporary, { recursive: true })
try {
  for (const dataset of catalog) {
    const snapshot = { version, dataset, related: related(dataset) }
    writeFileSync(join(temporary, dataset.slug + '.json'), JSON.stringify(snapshot) + '\n', 'utf8')
  }
  // Filename uses underscore, forbidden in dataset URL slugs.
  writeFileSync(join(temporary, '_manifest.json'), JSON.stringify(manifest) + '\n', 'utf8')
  rmSync(details, { recursive: true, force: true })
  renameSync(temporary, details)
  writeFileSync(versionPath + '.tmp', JSON.stringify({ version }) + '\n', 'utf8')
  renameSync(versionPath + '.tmp', versionPath)
} finally {
  rmSync(temporary, { recursive: true, force: true })
}
console.log(`Generated ${catalog.length} detail snapshots (${version.slice(0,12)}) in ${(performance.now()-start).toFixed(0)}ms`)
