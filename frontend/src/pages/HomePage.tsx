import React, { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  ArrowRight,
  Search,
  BookOpen,
  Database,
  ShieldCheck,
  Layers,
  Sparkles,
  GitBranch,
  Terminal,
  FileCheck,
  CheckCircle2,
} from 'lucide-react'
import { fetchCatalogCount } from '../services/catalogService'
import { CATEGORIES } from '../utils/catalogTaxonomy'
import { serializeFilterParams } from '../utils/filterParams'
import { researchCollections } from '../utils/researchCollections'

export interface HomePageProps {
  initialCount?: number
}

export const HomePage: React.FC<HomePageProps> = ({ initialCount }) => {
  const navigate = useNavigate()
  const [searchQuery, setSearchQuery] = useState('')
  const [datasetCount, setDatasetCount] = useState<number | null>(() => initialCount ?? null)

  useEffect(() => {
    if (initialCount !== undefined) {
      return
    }
    let isMounted = true
    fetchCatalogCount()
      .then((count) => {
        if (isMounted) {
          setDatasetCount(count)
        }
      })
      .catch(() => {
        // Fall back gracefully if catalog fails to load
      })
    return () => {
      isMounted = false
    }
  }, [initialCount])

  const handleSearch = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const params = serializeFilterParams({ searchQuery: searchQuery.trim() })
    navigate(`/datasets${params.toString() ? `?${params.toString()}` : ''}`)
  }

  return (
    <div className="flex-1">
      {/* Hero Section */}
      <section className="relative overflow-hidden pt-10 pb-10 md:pt-16 md:pb-14">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          {/* Badge */}
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-medium bg-indigo-50 dark:bg-indigo-950/70 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800 mb-4 shadow-xs">
            <Sparkles className="w-3.5 h-3.5 text-indigo-500" />
            <span>Open-source dataset metadata catalog</span>
          </div>

          {/* Heading */}
          <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold text-slate-900 dark:text-white tracking-tight max-w-4xl mx-auto leading-tight">
            Discover & Explore{' '}
            <span className="bg-gradient-to-r from-indigo-600 to-violet-600 dark:from-indigo-400 dark:to-violet-400 bg-clip-text text-transparent">
              Machine Learning Datasets
            </span>
          </h1>

          {/* Subtitle */}
          <p className="mt-4 text-base sm:text-lg text-slate-600 dark:text-slate-300 max-w-2xl mx-auto leading-relaxed">
            Find machine learning datasets with structured metadata, source references, and documented license information.
          </p>
          <p role="status" className="mt-3 text-sm font-medium text-indigo-700 dark:text-indigo-300">
            {datasetCount !== null
              ? `${datasetCount.toLocaleString('en-US')} research dataset records in the catalog`
              : 'Explore research dataset records'}
          </p>

          <form role="search" aria-label="Catalog search" onSubmit={handleSearch} className="max-w-3xl mx-auto mt-6 text-left">
            <label htmlFor="home-search" className="block text-sm font-semibold text-slate-800 dark:text-slate-200 mb-2">
              Find a dataset
            </label>
            <div className="flex flex-col sm:flex-row gap-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-2 shadow-xs">
              <div className="relative flex-1 min-w-0">
                <Search aria-hidden="true" className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-500 pointer-events-none" />
                <input id="home-search" type="search" name="q" maxLength={240} value={searchQuery} onChange={(event) => setSearchQuery(event.target.value)} placeholder="e.g. image segmentation, Bengali, medical imaging" className="w-full min-w-0 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white placeholder:text-slate-500 dark:placeholder:text-slate-400 pl-10 pr-3 py-3 text-sm focus:outline-hidden focus:ring-2 focus:ring-indigo-500" />
              </div>
              <button type="submit" className="inline-flex items-center justify-center gap-2 px-5 min-h-11 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500 cursor-pointer">
                Search datasets <ArrowRight aria-hidden="true" className="w-4 h-4" />
              </button>
            </div>
            <p className="mt-2 text-xs text-slate-600 dark:text-slate-400">Search dataset names, descriptions, tasks, publishers and tags.</p>
          </form>

          {/* Keep alternate navigation visible rather than hiding it behind a search. */}
          <div className="mt-5 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-sm font-semibold">
            <Link to="/explore" className="inline-flex items-center gap-1.5 py-2 text-indigo-700 dark:text-indigo-300 hover:underline">Explore Datasets <ArrowRight aria-hidden="true" className="w-4 h-4" /></Link>
            <Link to="/collections" className="inline-flex items-center gap-1.5 py-2 text-indigo-700 dark:text-indigo-300 hover:underline"><BookOpen aria-hidden="true" className="w-4 h-4" /> Research Collections</Link>
            <Link to="/about" className="inline-flex items-center py-2 text-slate-700 dark:text-slate-300 hover:underline">About OpenDatasets</Link>
          </div>
        </div>
      </section>

      <section aria-labelledby="home-discovery-heading" className="pb-10 md:pb-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid gap-5 lg:grid-cols-[1.15fr_1fr]">
          <div className="min-w-0 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
            <h2 id="home-discovery-heading" className="text-lg font-bold text-slate-900 dark:text-white">Browse dataset categories</h2>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">Start with a modality or research purpose.</p>
            <ul className="mt-4 grid gap-2 sm:grid-cols-2">
              {CATEGORIES.map((category) => (
                <li key={category.id} className="min-w-0">
                  <Link to={`/datasets/${category.id}`} className="flex items-center justify-between gap-2 h-full min-h-11 rounded-lg border border-slate-200 dark:border-slate-700 p-2.5 text-sm font-medium text-slate-800 dark:text-slate-200 hover:border-indigo-400 hover:text-indigo-700 dark:hover:text-indigo-300">
                    <span>{category.name}</span><ArrowRight aria-hidden="true" className="w-4 h-4 shrink-0 text-indigo-600 dark:text-indigo-400" />
                  </Link>
                </li>
              ))}
            </ul>
          </div>
          <div className="min-w-0 rounded-xl border border-indigo-200 dark:border-indigo-900 bg-indigo-50/60 dark:bg-indigo-950/30 p-5">
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">Explore research collections</h2>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">Curated starting points with research considerations.</p>
            <ul className="mt-3 divide-y divide-indigo-200/70 dark:divide-indigo-900/70">
              {researchCollections.map((collection) => (
                <li key={collection.slug}>
                  <Link to={`/collections/${collection.slug}`} className="flex items-center justify-between gap-3 min-h-11 py-2 text-sm text-indigo-700 dark:text-indigo-300 hover:underline">
                    <span className="font-semibold">{collection.title}</span>
                    <span className="text-xs text-slate-600 dark:text-slate-400 shrink-0">{collection.entries.length} datasets</span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* Feature Pillars */}
      <section className="py-8 md:py-10 bg-white dark:bg-slate-900 border-y border-slate-200 dark:border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-6">
            <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
              Built for Modern Machine Learning Workflows
            </h2>
            <p className="mt-3 text-slate-600 dark:text-slate-400 text-sm sm:text-base">
              Explore documented dataset information and follow the cited sources to evaluate suitability for your work.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* Card 1 */}
            <div className="p-5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80 hover:border-indigo-300 dark:hover:border-indigo-700 transition-colors">
              <div className="w-10 h-10 rounded-lg bg-indigo-100 dark:bg-indigo-900/50 flex items-center justify-center text-indigo-600 dark:text-indigo-400 mb-3">
                <Database className="w-6 h-6" />
              </div>
              <h3 className="text-lg font-semibold text-slate-900 dark:text-white mb-2">
                Curated Discovery
              </h3>
              <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                Locate datasets across vision, NLP, audio, and other domains. Review license and access information, including explicitly unknown terms.
              </p>
            </div>

            {/* Card 2 */}
            <div className="p-5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80 hover:border-indigo-300 dark:hover:border-indigo-700 transition-colors">
              <div className="w-10 h-10 rounded-lg bg-violet-100 dark:bg-violet-900/50 flex items-center justify-center text-violet-600 dark:text-violet-400 mb-3">
                <ShieldCheck className="w-6 h-6" />
              </div>
              <h3 className="text-lg font-semibold text-slate-900 dark:text-white mb-2">
                Metadata Validation
              </h3>
              <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                Offline checks validate metadata structure, URL syntax, unique identifiers, and catalog consistency. They do not inspect the underlying data or test live links.
              </p>
            </div>

            {/* Card 3 */}
            <div className="p-5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80 hover:border-indigo-300 dark:hover:border-indigo-700 transition-colors">
              <div className="w-10 h-10 rounded-lg bg-emerald-100 dark:bg-emerald-900/50 flex items-center justify-center text-emerald-600 dark:text-emerald-400 mb-3">
                <Layers className="w-6 h-6" />
              </div>
              <h3 className="text-lg font-semibold text-slate-900 dark:text-white mb-2">
                Interactive Exploration
              </h3>
              <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                Browse categories, search descriptions and tasks, and inspect publisher references and documented counts without downloading the datasets.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Tech Stack & Architecture Overview */}
      <section className="py-8 md:py-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="bg-gradient-to-br from-indigo-50 to-slate-100 dark:from-slate-900 dark:to-slate-800/70 rounded-2xl p-6 sm:p-10 border border-indigo-100 dark:border-slate-700/80">
            <div className="max-w-3xl">
              <span className="text-xs font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                Architecture & Roadmap
              </span>
              <h2 className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">
                Incremental, Open Development
              </h2>
              <p className="mt-3 text-slate-600 dark:text-slate-300 text-sm sm:text-base leading-relaxed">
                The current app provides search, category browsing, dataset details, and automated metadata checks in CI. Data profiling, distribution metrics, and a FastAPI service remain planned work.
              </p>

              <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                <div className="flex items-center gap-2 text-slate-700 dark:text-slate-300">
                  <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                  <span>React 19 + TypeScript frontend shell</span>
                </div>
                <div className="flex items-center gap-2 text-slate-700 dark:text-slate-300">
                  <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                  <span>Tailwind CSS & Lucide React icons</span>
                </div>
                <div className="flex items-center gap-2 text-slate-700 dark:text-slate-300">
                  <GitBranch className="w-4 h-4 text-indigo-500 shrink-0" />
                  <span>Client-side routing via React Router</span>
                </div>
                <div className="flex items-center gap-2 text-slate-700 dark:text-slate-300">
                  <Terminal className="w-4 h-4 text-indigo-500 shrink-0" />
                  <span>Strict TypeScript & ESLint verification</span>
                </div>
              </div>

              <div className="mt-6 pt-6 border-t border-indigo-200/60 dark:border-slate-700/60 flex items-center gap-4 text-xs text-slate-500 dark:text-slate-400">
                <FileCheck className="w-4 h-4 text-slate-400" />
                <span>OpenDatasets by BlueBird • MIT Licensed Open Source</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Contribute to OpenDatasets Section */}
      <section className="pb-10 md:pb-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-800/50 p-6 sm:p-8 md:p-10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6 shadow-xs">
            <div className="max-w-2xl">
              <span className="text-xs font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                Community
              </span>
              <h2 className="mt-1 text-xl sm:text-2xl font-bold text-slate-900 dark:text-white">
                Contribute to OpenDatasets
              </h2>
              <p className="mt-2 text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed">
                Know of an open machine learning dataset with clear documentation and licensing? Suggest it to help expand our verified metadata catalog.
              </p>
            </div>
            <Link
              to="/submit"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-medium text-sm transition-colors shrink-0"
            >
              <span>Submit Dataset</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </section>
    </div>
  )
}
