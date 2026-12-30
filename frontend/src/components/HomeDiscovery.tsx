import {
  Activity,
  ArrowRight,
  AudioLines,
  BookOpen,
  BrainCircuit,
  ChartNoAxesCombined,
  Earth,
  FileText,
  HeartPulse,
  Image,
  Languages,
  Layers,
  Network,
  Sparkles,
  Table,
  Volume2,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { Link } from 'react-router-dom'
import type { HomeCategoryCounts } from '../services/homeCategoryCounts'
import type { CategoryId } from '../types/dataset'
import { CATEGORIES } from '../utils/catalogTaxonomy'
import { researchCollections } from '../utils/researchCollections'

const categoryIcons: Record<CategoryId, LucideIcon> = {
  'computer-vision': Image,
  'natural-language-processing': FileText,
  'audio-speech': Volume2,
  'tabular-time-series': Table,
  'multimodal-generative': Layers,
  'evaluation-benchmarks': ChartNoAxesCombined,
  graph: Network,
}

const collectionIcons: Record<string, LucideIcon> = {
  'computer-vision': Image,
  'medical-ai': HeartPulse,
  'bangla-nlp': Languages,
  'english-nlp': FileText,
  'multimodal-ai': BrainCircuit,
  'climate-earth-observation': Earth,
  'speech-audio': AudioLines,
  'graph-learning': Network,
  'wearable-activity-recognition': Activity,
}

function datasetLabel(count: number) {
  return `${count.toLocaleString('en-US')} ${count === 1 ? 'dataset' : 'datasets'}`
}

export function HomeDiscovery({ categoryCounts }: { categoryCounts: HomeCategoryCounts | null }) {
  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-10 md:pb-12 space-y-8 md:space-y-10">
      <section aria-labelledby="home-discovery-heading">
        <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-2 mb-3">
          <div>
            <h2 id="home-discovery-heading" className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white">Browse dataset categories</h2>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">Start with a modality or research purpose. Categories can overlap.</p>
          </div>
          <Link to="/datasets" className="hidden sm:inline-flex items-center gap-1.5 min-h-11 rounded text-sm font-semibold text-indigo-700 dark:text-indigo-300 hover:underline">
            Browse all datasets <ArrowRight aria-hidden="true" className="size-4" />
          </Link>
        </div>
        <ul className="grid grid-cols-2 gap-2 sm:gap-3 sm:grid-cols-4 xl:grid-cols-7" aria-label="Dataset categories">
          {CATEGORIES.map((category) => {
            const Icon = categoryIcons[category.id]
            const count = categoryCounts?.[category.id]
            return (
              <li key={category.id} className="min-w-0">
                <Link to={`/datasets/${category.id}`} className="group flex items-start sm:flex-col h-full min-w-0 gap-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-2.5 sm:p-3.5 hover:border-indigo-400 dark:hover:border-indigo-500 hover:bg-indigo-50/50 dark:hover:bg-indigo-950/30 focus-visible:ring-2 focus-visible:ring-indigo-500 transition-colors motion-reduce:transition-none">
                  <div className="flex sm:w-full items-center justify-between gap-1">
                    <span className="flex size-7 sm:size-9 shrink-0 items-center justify-center rounded-lg bg-indigo-50 dark:bg-indigo-950/70 text-indigo-700 dark:text-indigo-300">
                      <Icon aria-hidden="true" className="size-4 sm:size-5" />
                    </span>
                    <ArrowRight aria-hidden="true" className="hidden sm:block size-4 shrink-0 text-indigo-600 dark:text-indigo-400" />
                  </div>
                  <span className="flex min-w-0 flex-1 flex-col gap-1 sm:gap-2 sm:w-full sm:self-stretch">
                    <span className="text-sm font-semibold text-slate-900 dark:text-white leading-snug break-words group-hover:text-indigo-700 dark:group-hover:text-indigo-300">{category.name}</span>
                    <span className="mt-auto text-xs font-medium text-slate-600 dark:text-slate-400 tabular-nums">
                      {count !== undefined ? datasetLabel(count) : 'Browse datasets'}
                    </span>
                  </span>
                </Link>
              </li>
            )
          })}
        </ul>
      </section>

      <section aria-labelledby="home-collections-heading">
        <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-2 mb-3">
          <div>
            <p className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-violet-700 dark:text-violet-300 mb-1">
              <Sparkles className="size-3.5" aria-hidden="true" /> Research discovery
            </p>
            <h2 id="home-collections-heading" className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white">Explore research collections</h2>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">Curated starting points with research considerations.</p>
          </div>
          <Link to="/collections" className="hidden sm:inline-flex items-center gap-1.5 min-h-11 rounded text-sm font-semibold text-indigo-700 dark:text-indigo-300 hover:underline">
            View all collections <ArrowRight aria-hidden="true" className="size-4" />
          </Link>
        </div>
        <ul className="grid grid-cols-1 min-[360px]:grid-cols-2 lg:grid-cols-4 gap-2 sm:gap-3" aria-label="Research collections">
          {researchCollections.map((collection) => {
            const Icon = collectionIcons[collection.slug] ?? BookOpen
            return (
              <li key={collection.slug} className="min-w-0">
                <Link to={`/collections/${collection.slug}`} className="group flex flex-row items-start gap-2 sm:gap-3 h-full min-w-0 rounded-xl border border-violet-200 dark:border-violet-900/80 bg-violet-50/60 dark:bg-indigo-950/30 p-2.5 sm:p-3.5 hover:border-violet-400 dark:hover:border-violet-500 hover:bg-violet-100/60 dark:hover:bg-indigo-950/60 focus-visible:ring-2 focus-visible:ring-violet-500 transition-colors motion-reduce:transition-none">
                  <span className="flex size-7 sm:size-9 shrink-0 items-center justify-center rounded-lg bg-white/90 dark:bg-violet-900/60 text-violet-700 dark:text-violet-300">
                    <Icon className="size-4 sm:size-5" aria-hidden="true" />
                  </span>
                  <span className="min-w-0 flex flex-col flex-1 gap-1">
                    <span className="text-sm font-semibold text-slate-900 dark:text-white leading-snug break-words group-hover:text-violet-700 dark:group-hover:text-violet-300">{collection.title}</span>
                    <span className="flex items-center gap-1.5 text-xs text-violet-800 dark:text-violet-300 font-medium tabular-nums">
                      {datasetLabel(collection.entries.length)} <ArrowRight className="size-3.5 shrink-0" aria-hidden="true" />
                    </span>
                  </span>
                </Link>
              </li>
            )
          })}
        </ul>
      </section>
    </div>
  )
}
