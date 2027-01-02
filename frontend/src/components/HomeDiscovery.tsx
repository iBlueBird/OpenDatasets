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
  MapPin,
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
  'bangladesh-south-asia': MapPin,
}

// The homepage intentionally foregrounds Computer Vision. This is a
// presentation order only, not a change to the catalog taxonomy or counts.
const mosaicOrder: readonly CategoryId[] = [
  'computer-vision',
  'natural-language-processing',
  'tabular-time-series',
  'evaluation-benchmarks',
  'audio-speech',
  'multimodal-generative',
  'graph',
]
const orderedCategories = [...CATEGORIES].sort((a, b) => {
  const rank = (id: CategoryId) => {
    const index = mosaicOrder.indexOf(id)
    return index === -1 ? mosaicOrder.length : index
  }
  return rank(a.id) - rank(b.id)
})
const featuredDescriptions: Partial<Record<CategoryId, string>> = {
  'computer-vision': 'Image classification · Detection · Segmentation',
  'natural-language-processing': 'Language modeling · Question answering · Summarization',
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
        <ul className="home-discovery-categories" aria-label="Dataset categories">
          {orderedCategories.map((category) => {
            const Icon = categoryIcons[category.id]
            const count = categoryCounts?.[category.id]
            const description = featuredDescriptions[category.id]
            const countText = count !== undefined ? datasetLabel(count) : 'Browse datasets'
            return (
              <li key={category.id} className="home-discovery-tile" data-category={category.id}>
                <Link
                  to={`/datasets/${category.id}`}
                  className="home-discovery-card home-discovery-category"
                  aria-label={`${category.name}, ${countText}`}
                  aria-describedby={description ? `home-category-description-${category.id}` : undefined}
                >
                  <span className="home-discovery-icon">
                    <Icon aria-hidden="true" className="size-5" />
                  </span>
                  <span className="home-discovery-name">{category.name}</span>
                  {description && <span id={`home-category-description-${category.id}`} className="home-discovery-description">{description}</span>}
                  {count !== undefined ? (
                    <span className="home-discovery-count tabular-nums">
                      <strong>{count.toLocaleString('en-US')}</strong>{' '}
                      <span>{count === 1 ? 'dataset' : 'datasets'}</span>
                    </span>
                  ) : (
                    <span className="home-discovery-count">Browse datasets</span>
                  )}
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
        <ul className="home-discovery-collections" aria-label="Research collections">
          {researchCollections.map((collection) => {
            const Icon = collectionIcons[collection.slug] ?? BookOpen
            const count = collection.entries.length
            return (
              <li key={collection.slug} className="min-w-0">
                <Link
                  to={`/collections/${collection.slug}`}
                  className="home-discovery-card home-discovery-collection"
                  aria-label={`${collection.title}, ${datasetLabel(count)}`}
                >
                  <Icon className="home-discovery-collection-icon size-5 shrink-0" aria-hidden="true" />
                  <span className="home-discovery-name">{collection.title}</span>
                  <span className="home-discovery-count tabular-nums">
                    <strong>{count.toLocaleString('en-US')}</strong>{' '}
                    <span>{count === 1 ? 'dataset' : 'datasets'}</span>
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
