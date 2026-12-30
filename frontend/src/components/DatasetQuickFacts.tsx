import { BarChart3, HardDrive, Scale, ShieldCheck } from 'lucide-react'
import type { DatasetMetadata } from '../types/dataset'

const factClass = 'min-w-0 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-3 sm:p-4'
const labelClass = 'flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-400'
const valueClass = 'mt-2 font-semibold text-sm sm:text-base leading-snug text-slate-900 dark:text-white break-words'
const noteClass = 'mt-1 text-xs text-slate-600 dark:text-slate-400 break-words'

function quantityQualification(status: 'verified' | 'estimated' | 'unknown' | undefined) {
  if (status === 'estimated') return '(estimated)'
  if (status === 'unknown') return '(unverified)'
  return ''
}

/** Key decision factors, faithfully displayed from the catalog record. */
export function DatasetQuickFacts({ dataset }: { dataset: DatasetMetadata }) {
  const samples = dataset.sample_count
  const size = dataset.size
  const hasSamples = typeof samples?.total === 'number' && Number.isFinite(samples.total)
  const hasSize = typeof size?.amount === 'number' && Number.isFinite(size.amount)
  const commercial = dataset.license.commercial_use
  return (
    <section aria-labelledby="dataset-quick-facts-heading">
      <h2 id="dataset-quick-facts-heading" className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-400">Dataset at a glance</h2>
      <dl className="grid grid-cols-2 lg:grid-cols-4 gap-2 sm:gap-3">
        <div className={factClass}>
          <dt className={labelClass}><Scale className="size-4 shrink-0 text-indigo-600 dark:text-indigo-400" aria-hidden="true" /> License</dt>
          <dd className={valueClass}>{dataset.license.name || 'Unspecified License'}</dd>
          <dd className={noteClass + ' capitalize'}>{(dataset.license.status || 'unknown').replace(/_/g, ' ')}</dd>
        </div>
        <div className={factClass}>
          <dt className={labelClass}><ShieldCheck className="size-4 shrink-0 text-indigo-600 dark:text-indigo-400" aria-hidden="true" /> Commercial use</dt>
          <dd className={valueClass}>{commercial === 'allowed' ? 'Allowed' : commercial === 'forbidden' ? 'Not permitted' : 'Unknown'}</dd>
          <dd className={noteClass}>{commercial === 'allowed' || commercial === 'forbidden' ? 'Under declared terms' : 'Check publisher terms'}</dd>
        </div>
        <div className={factClass}>
          <dt className={labelClass}><BarChart3 className="size-4 shrink-0 text-indigo-600 dark:text-indigo-400" aria-hidden="true" /> Sample Count</dt>
          <dd className={valueClass + ' tabular-nums'}>
            {hasSamples ? <>{samples?.total?.toLocaleString('en-US')} <span className="text-xs font-medium text-slate-600 dark:text-slate-400">{samples?.unit || 'unit unspecified'}</span></> : 'Unspecified'}
          </dd>
          <dd className={noteClass}>{hasSamples ? quantityQualification(samples?.status) || 'Reported in catalog' : 'Not documented'}</dd>
        </div>
        <div className={factClass}>
          <dt className={labelClass}><HardDrive className="size-4 shrink-0 text-indigo-600 dark:text-indigo-400" aria-hidden="true" /> Dataset Size</dt>
          <dd className={valueClass + ' tabular-nums'}>
            {hasSize ? <>{size?.amount} <span className="text-xs font-medium text-slate-600 dark:text-slate-400">{size?.unit || 'unit unspecified'}</span></> : 'Unspecified'}
          </dd>
          <dd className={noteClass}>{hasSize ? quantityQualification(size?.status) || 'Reported in catalog' : 'Not documented'}</dd>
        </div>
      </dl>
    </section>
  )
}
