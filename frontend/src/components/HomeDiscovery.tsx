import {
  Activity,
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
  Table,
  Volume2,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { Link } from 'react-router-dom'
import type { HomeCategoryCounts } from '../services/homeCategoryCounts'
import type { CategoryId } from '../types/dataset'
import { CATEGORIES } from '../utils/catalogTaxonomy'
import { researchCollections } from '../utils/researchCollections'
import './HomeDiscovery.css'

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
    <div className="home-discovery max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-10 md:pb-12 space-y-8 md:space-y-10">
      <section aria-labelledby="home-discovery-heading">
        <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-2 mb-4">
          <div>
            <h2 id="home-discovery-heading" className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white">Browse dataset categories</h2>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">Start with a modality or research purpose. Categories can overlap.</p>
          </div>
          <Link to="/datasets" className="hidden sm:inline-flex items-center gap-1.5 min-h-11 rounded text-sm font-semibold text-indigo-700 dark:text-indigo-300 hover:underline">
            Browse all datasets
          </Link>
        </div>
        <ul className="home-discovery-categories grid grid-cols-1 min-[360px]:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4" aria-label="Dataset categories">
          {CATEGORIES.map((category) => {
            const Icon = categoryIcons[category.id]
            const count = categoryCounts?.[category.id]
            return (
              <li key={category.id} className="min-w-0">
                <Link to={`/datasets/${category.id}`} className="home-discovery-card home-discovery-raised group flex h-full min-w-0 flex-col items-start gap-2 p-3 sm:p-4">
                  <Icon aria-hidden="true" className="size-5 shrink-0 text-indigo-700 dark:text-indigo-300" />
                  <span className="flex w-full min-w-0 flex-1 flex-col gap-1.5">
                    <span className="home-discovery-name text-sm font-semibold text-slate-900 dark:text-white leading-snug wrap-break-word">{category.name}</span>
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
        <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-2 mb-4">
          <div>
            <h2 id="home-collections-heading" className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white">Explore research collections</h2>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">Curated starting points with research considerations.</p>
          </div>
          <Link to="/collections" className="hidden sm:inline-flex items-center gap-1.5 min-h-11 rounded text-sm font-semibold text-indigo-700 dark:text-indigo-300 hover:underline">
            View all collections
          </Link>
        </div>
        <ul className="home-discovery-collections grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4" aria-label="Research collections">
          {researchCollections.map((collection) => {
            const Icon = collectionIcons[collection.slug] ?? BookOpen
            return (
              <li key={collection.slug} className="min-w-0">
                <Link to={`/collections/${collection.slug}`} className="home-discovery-card home-discovery-inset group flex h-full min-w-0 items-start gap-3 p-3 sm:p-4">
                  <Icon className="mt-0.5 size-5 shrink-0 text-violet-700 dark:text-violet-300" aria-hidden="true" />
                  <span className="flex min-w-0 flex-1 flex-col gap-1.5">
                    <span className="home-discovery-name text-sm font-semibold text-slate-900 dark:text-white leading-snug wrap-break-word">{collection.title}</span>
                    <span className="text-xs font-medium text-slate-600 dark:text-slate-400 tabular-nums">
                      {datasetLabel(collection.entries.length)}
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
