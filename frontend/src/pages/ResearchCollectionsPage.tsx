import { ArrowRight, BookOpen } from 'lucide-react'
import { Link } from 'react-router-dom'
import { researchCollections } from '../utils/researchCollections'

export function ResearchCollectionsPage() {
  return (
    <div className="flex-1 py-8 md:py-12">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="border-b border-slate-200 dark:border-slate-800 pb-6 mb-8">
          <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-indigo-600 dark:text-indigo-400 mb-2">
            <BookOpen className="w-4 h-4" aria-hidden="true" /> Research discovery
          </p>
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight">Research Collections</h1>
          <p className="mt-2 text-base text-slate-600 dark:text-slate-400 max-w-3xl">
            Focused starting points for research questions, selected from existing catalog records.
            Each collection explains why the resources are included and highlights evaluation considerations.
          </p>
        </div>
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 mb-8">
          {researchCollections.map((collection) => (
            <li key={collection.slug} className="min-w-0">
              <article className="flex flex-col h-full gap-3 p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs">
                <span className="text-xs font-medium text-indigo-700 dark:text-indigo-300">
                  {collection.entries.length} selected datasets
                </span>
                <h2 className="text-lg font-bold">
                  <Link to={`/collections/${collection.slug}`} className="hover:underline hover:text-indigo-600 dark:hover:text-indigo-400">
                    {collection.title}
                  </Link>
                </h2>
                <p className="text-sm text-slate-600 dark:text-slate-400 flex-1">{collection.description}</p>
                <Link
                  to={`/collections/${collection.slug}`}
                  aria-label={`Explore ${collection.title} collection`}
                  className="inline-flex items-center gap-2 self-start text-sm font-semibold py-2 text-indigo-700 dark:text-indigo-300 hover:underline"
                >
                  Explore collection <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </Link>
              </article>
            </li>
          ))}
        </ul>
        <aside className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5">
          <h2 className="font-semibold">About this curation</h2>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
            These are selective, non-exhaustive reading lists, not rankings or assurances of data quality.
            OpenDatasets catalogs metadata and source references; it does not host or grant rights to raw datasets.
            Check the original sources and licenses for every resource before reuse.
          </p>
          <Link to="/datasets" className="inline-flex gap-2 items-center mt-3 py-2 text-sm font-semibold text-indigo-700 dark:text-indigo-300 hover:underline">
            Browse the full catalog <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </Link>
        </aside>
      </div>
    </div>
  )
}
