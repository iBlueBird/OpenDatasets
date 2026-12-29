import type { CategoryId, CategoryDefinition, LicenseStatus, DatasetMetadata } from '../types/dataset'

export const CATEGORIES: CategoryDefinition[] = [
  {
    id: 'computer-vision',
    name: 'Computer Vision',
    description: 'Image classification, object detection, segmentation, and video streams.',
  },
  {
    id: 'natural-language-processing',
    name: 'Natural Language Processing',
    description: 'Instruction tuning, question answering, summarization, and multilingual corpora.',
  },
  {
    id: 'audio-speech',
    name: 'Audio & Speech',
    description: 'Speech recognition, acoustic classification, and musical synthesis.',
  },
  {
    id: 'tabular-time-series',
    name: 'Tabular & Time-Series',
    description: 'Structured financial records, sensor logs, telemetry, and forecasting sets.',
  },
  {
    id: 'multimodal-generative',
    name: 'Multimodal & Generative',
    description: 'Vision-language paired data, diffusion prompts, and multi-sensor datasets.',
  },
  {
    id: 'evaluation-benchmarks',
    name: 'Evaluation & Benchmarks',
    description: 'Standardized evaluation datasets, human preference benchmarks, and safety audits.',
  },
  {
    id: 'graph',
    name: 'Graph Learning',
    description: 'Graph neural networks, citation networks, knowledge graphs, and molecular topologies.',
  },
]

export interface CategoryAccent {
  id: CategoryId
  name: string
  colorName: string
  hex: string
  selectedCardBg: string
  selectedCardBorder: string
  selectedIconBg: string
  selectedCheckBg: string
  selectedBadge: string
  focusRing: string
  hoverCardBorder: string
  hoverCardBg: string
  hoverIconBg: string
}

/**
 * Centralized mapping of category-specific accent colors and styling tokens.
 * Consistent across light and dark themes.
 */
export const CATEGORY_ACCENTS: Record<CategoryId, CategoryAccent> = {
  'computer-vision': {
    id: 'computer-vision',
    name: 'Computer Vision',
    colorName: 'Blue',
    hex: '#3B82F6',
    selectedCardBg: 'bg-blue-50/70 dark:bg-blue-950/40',
    selectedCardBorder: 'border-blue-500 dark:border-blue-400',
    selectedIconBg: 'bg-blue-600 text-white dark:bg-blue-500',
    selectedCheckBg: 'bg-blue-600 text-white dark:bg-blue-500',
    selectedBadge: 'bg-blue-100 text-blue-800 dark:bg-blue-900/60 dark:text-blue-300',
    focusRing: 'focus-visible:ring-blue-500',
    hoverCardBorder:
      'hover:border-blue-400 dark:hover:border-blue-500 focus-visible:border-blue-400 dark:focus-visible:border-blue-500',
    hoverCardBg: 'hover:bg-blue-50/50 dark:hover:bg-blue-950/20',
    hoverIconBg:
      'group-hover:bg-blue-100 group-hover:text-blue-700 dark:group-hover:bg-blue-900/50 dark:group-hover:text-blue-300 group-focus-visible:bg-blue-100 group-focus-visible:text-blue-700 dark:group-focus-visible:bg-blue-900/50 dark:group-focus-visible:text-blue-300',
  },
  'natural-language-processing': {
    id: 'natural-language-processing',
    name: 'Natural Language Processing',
    colorName: 'Purple',
    hex: '#A78BFA',
    selectedCardBg: 'bg-violet-50/70 dark:bg-violet-950/40',
    selectedCardBorder: 'border-violet-500 dark:border-violet-400',
    selectedIconBg: 'bg-violet-600 text-white dark:bg-violet-500',
    selectedCheckBg: 'bg-violet-600 text-white dark:bg-violet-500',
    selectedBadge: 'bg-violet-100 text-violet-800 dark:bg-violet-900/60 dark:text-violet-300',
    focusRing: 'focus-visible:ring-violet-500',
    hoverCardBorder:
      'hover:border-violet-400 dark:hover:border-violet-500 focus-visible:border-violet-400 dark:focus-visible:border-violet-500',
    hoverCardBg: 'hover:bg-violet-50/50 dark:hover:bg-violet-950/20',
    hoverIconBg:
      'group-hover:bg-violet-100 group-hover:text-violet-700 dark:group-hover:bg-violet-900/50 dark:group-hover:text-violet-300 group-focus-visible:bg-violet-100 group-focus-visible:text-violet-700 dark:group-focus-visible:bg-violet-900/50 dark:group-focus-visible:text-violet-300',
  },
  'audio-speech': {
    id: 'audio-speech',
    name: 'Audio & Speech',
    colorName: 'Amber',
    hex: '#F59E0B',
    selectedCardBg: 'bg-amber-50/70 dark:bg-amber-950/40',
    selectedCardBorder: 'border-amber-500 dark:border-amber-400',
    selectedIconBg: 'bg-amber-600 text-white dark:bg-amber-500',
    selectedCheckBg: 'bg-amber-600 text-white dark:bg-amber-500',
    selectedBadge: 'bg-amber-100 text-amber-800 dark:bg-amber-900/60 dark:text-amber-300',
    focusRing: 'focus-visible:ring-amber-500',
    hoverCardBorder:
      'hover:border-amber-400 dark:hover:border-amber-500 focus-visible:border-amber-400 dark:focus-visible:border-amber-500',
    hoverCardBg: 'hover:bg-amber-50/50 dark:hover:bg-amber-950/20',
    hoverIconBg:
      'group-hover:bg-amber-100 group-hover:text-amber-700 dark:group-hover:bg-amber-900/50 dark:group-hover:text-amber-300 group-focus-visible:bg-amber-100 group-focus-visible:text-amber-700 dark:group-focus-visible:bg-amber-900/50 dark:group-focus-visible:text-amber-300',
  },
  'tabular-time-series': {
    id: 'tabular-time-series',
    name: 'Tabular & Time-Series',
    colorName: 'Emerald',
    hex: '#10B981',
    selectedCardBg: 'bg-emerald-50/70 dark:bg-emerald-950/40',
    selectedCardBorder: 'border-emerald-500 dark:border-emerald-400',
    selectedIconBg: 'bg-emerald-600 text-white dark:bg-emerald-500',
    selectedCheckBg: 'bg-emerald-600 text-white dark:bg-emerald-500',
    selectedBadge: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/60 dark:text-emerald-300',
    focusRing: 'focus-visible:ring-emerald-500',
    hoverCardBorder:
      'hover:border-emerald-400 dark:hover:border-emerald-500 focus-visible:border-emerald-400 dark:focus-visible:border-emerald-500',
    hoverCardBg: 'hover:bg-emerald-50/50 dark:hover:bg-emerald-950/20',
    hoverIconBg:
      'group-hover:bg-emerald-100 group-hover:text-emerald-700 dark:group-hover:bg-emerald-900/50 dark:group-hover:text-emerald-300 group-focus-visible:bg-emerald-100 group-focus-visible:text-emerald-700 dark:group-focus-visible:bg-emerald-900/50 dark:group-focus-visible:text-emerald-300',
  },
  'multimodal-generative': {
    id: 'multimodal-generative',
    name: 'Multimodal & Generative',
    colorName: 'Pink',
    hex: '#EC4899',
    selectedCardBg: 'bg-pink-50/70 dark:bg-pink-950/40',
    selectedCardBorder: 'border-pink-500 dark:border-pink-400',
    selectedIconBg: 'bg-pink-600 text-white dark:bg-pink-500',
    selectedCheckBg: 'bg-pink-600 text-white dark:bg-pink-500',
    selectedBadge: 'bg-pink-100 text-pink-800 dark:bg-pink-900/60 dark:text-pink-300',
    focusRing: 'focus-visible:ring-pink-500',
    hoverCardBorder:
      'hover:border-pink-400 dark:hover:border-pink-500 focus-visible:border-pink-400 dark:focus-visible:border-pink-500',
    hoverCardBg: 'hover:bg-pink-50/50 dark:hover:bg-pink-950/20',
    hoverIconBg:
      'group-hover:bg-pink-100 group-hover:text-pink-700 dark:group-hover:bg-pink-900/50 dark:group-hover:text-pink-300 group-focus-visible:bg-pink-100 group-focus-visible:text-pink-700 dark:group-focus-visible:bg-pink-900/50 dark:group-focus-visible:text-pink-300',
  },
  'evaluation-benchmarks': {
    id: 'evaluation-benchmarks',
    name: 'Evaluation & Benchmarks',
    colorName: 'Cyan',
    hex: '#06B6D4',
    selectedCardBg: 'bg-cyan-50/70 dark:bg-cyan-950/40',
    selectedCardBorder: 'border-cyan-500 dark:border-cyan-400',
    selectedIconBg: 'bg-cyan-600 text-white dark:bg-cyan-500',
    selectedCheckBg: 'bg-cyan-600 text-white dark:bg-cyan-500',
    selectedBadge: 'bg-cyan-100 text-cyan-800 dark:bg-cyan-900/60 dark:text-cyan-300',
    focusRing: 'focus-visible:ring-cyan-500',
    hoverCardBorder:
      'hover:border-cyan-400 dark:hover:border-cyan-500 focus-visible:border-cyan-400 dark:focus-visible:border-cyan-500',
    hoverCardBg: 'hover:bg-cyan-50/50 dark:hover:bg-cyan-950/20',
    hoverIconBg:
      'group-hover:bg-cyan-100 group-hover:text-cyan-700 dark:group-hover:bg-cyan-900/50 dark:group-hover:text-cyan-300 group-focus-visible:bg-cyan-100 group-focus-visible:text-cyan-700 dark:group-focus-visible:bg-cyan-900/50 dark:group-focus-visible:text-cyan-300',
  },
  'graph': {
    id: 'graph',
    name: 'Graph Learning',
    colorName: 'Teal',
    hex: '#0D9488',
    selectedCardBg: 'bg-teal-50/70 dark:bg-teal-950/40',
    selectedCardBorder: 'border-teal-500 dark:border-teal-400',
    selectedIconBg: 'bg-teal-600 text-white dark:bg-teal-500',
    selectedCheckBg: 'bg-teal-600 text-white dark:bg-teal-500',
    selectedBadge: 'bg-teal-100 text-teal-800 dark:bg-teal-900/60 dark:text-teal-300',
    focusRing: 'focus-visible:ring-teal-500',
    hoverCardBorder:
      'hover:border-teal-400 dark:hover:border-teal-500 focus-visible:border-teal-400 dark:focus-visible:border-teal-500',
    hoverCardBg: 'hover:bg-teal-50/50 dark:hover:bg-teal-950/20',
    hoverIconBg:
      'group-hover:bg-teal-100 group-hover:text-teal-700 dark:group-hover:bg-teal-900/50 dark:group-hover:text-teal-300 group-focus-visible:bg-teal-100 group-focus-visible:text-teal-700 dark:group-focus-visible:bg-teal-900/50 dark:group-focus-visible:text-teal-300',
  },
}

export function getCategoryAccent(categoryId: CategoryId): CategoryAccent {
  return CATEGORY_ACCENTS[categoryId]
}

export function isCategoryId(slug: string | null | undefined): slug is CategoryId {
  if (!slug) return false
  return CATEGORIES.some((c) => c.id === slug)
}

export function getCategoryById(
  id: CategoryId | string | null | undefined,
): CategoryDefinition | undefined {
  if (!id) return undefined
  return CATEGORIES.find((c) => c.id === id)
}

export const VALID_LICENSE_STATUSES: readonly LicenseStatus[] = [
  'verified_open',
  'public_domain',
  'verified_non_commercial',
  'custom_permissive',
  'unspecified_by_source',
  'proprietary',
  'unknown',
] as const

export const LICENSE_LABELS: Record<LicenseStatus, string> = {
  verified_open: 'Verified Open',
  public_domain: 'Public Domain',
  verified_non_commercial: 'Non-Commercial',
  custom_permissive: 'Custom Permissive',
  unspecified_by_source: 'Unspecified by Source',
  proprietary: 'Proprietary',
  unknown: 'Unknown License',
}

export function formatLicenseLabel(status: LicenseStatus | string): string {
  if (status in LICENSE_LABELS) {
    return LICENSE_LABELS[status as LicenseStatus]
  }
  return status
    .split('_')
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ')
}


const BENCHMARK_TAGS = new Set([
  'benchmark',
  'evaluation',
  'eval',
  'benchmark-dataset',
  'gold-standard',
  'leaderboard',
  'ogb',
  'ogb-benchmark',
  'ogb-lsc',
])

/**
 * Determine if a dataset belongs to a specific discovery category.
 * A dataset may belong to multiple categories simultaneously.
 */
export function matchesCategory(
  dataset: DatasetMetadata,
  category: CategoryId | null,
): boolean {
  if (!category) {
    return true
  }

  const modalities = Array.isArray(dataset.modalities) ? dataset.modalities : []
  const tags = Array.isArray(dataset.tags) ? dataset.tags : []
  const tasks = Array.isArray(dataset.tasks) ? dataset.tasks : []

  switch (category) {
    case 'computer-vision':
      return modalities.includes('vision') || modalities.includes('3d')

    case 'natural-language-processing':
      return modalities.includes('nlp')

    case 'audio-speech':
      return (
        modalities.includes('audio') ||
        tasks.some((t) => typeof t === 'string' && (t.includes('music') || t.includes('audio') || t.includes('midi'))) ||
        tags.some((t) => typeof t === 'string' && (t === 'music' || t === 'midi' || t === 'symbolic-music'))
      )

    case 'tabular-time-series':
      return (
        modalities.includes('tabular') ||
        modalities.includes('time-series')
      )

    case 'graph':
      return (
        modalities.includes('graph') ||
        tasks.some(
          (t) =>
            typeof t === 'string' &&
            (t.includes('graph') ||
              t === 'node-classification' ||
              t === 'link-prediction'),
        ) ||
        tags.some(
          (t) =>
            typeof t === 'string' &&
            (t === 'graph' ||
              t === 'knowledge-graph' ||
              t === 'gnn' ||
              t === 'network'),
        )
      )

    case 'multimodal-generative':
      return modalities.includes('multimodal')

    case 'evaluation-benchmarks': {
      // Documented purpose-based criteria using tags and tasks
      const hasBenchmarkTag = tags.some((tag) => {
        if (typeof tag !== 'string') return false
        const lower = tag.toLowerCase()
        return (
          BENCHMARK_TAGS.has(lower) ||
          lower.endsWith('-benchmark') ||
          lower.endsWith('-challenge') ||
          lower.startsWith('benchmark-')
        )
      })
      const hasBenchmarkTask = tasks.some((task) => {
        if (typeof task !== 'string') return false
        const lower = task.toLowerCase()
        return (
          lower === 'benchmark' ||
          lower === 'evaluation' ||
          lower.endsWith('-benchmark') ||
          lower.endsWith('-evaluation')
        )
      })
      return hasBenchmarkTag || hasBenchmarkTask
    }

    default:
      return false
  }
}
