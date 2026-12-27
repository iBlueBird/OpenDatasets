import { useEffect, useState } from 'react'
import { ArrowLeft, Loader2, AlertTriangle } from 'lucide-react'
import { Link, useParams } from 'react-router-dom'
import { DatasetCard } from '../components/DatasetCard'
import type { DatasetMetadata } from '../types/dataset'
import { fetchCatalog } from '../services/catalogService'
import { getResearchCollection, resolveCollectionEntries } from '../utils/researchCollections'

interface ResearchCollectionDetailPageProps {
  initialCatalog?: DatasetMetadata[]
}

export function ResearchCollectionDetailPage({ initialCatalog }: ResearchCollectionDetailPageProps) {
  const { slug } = useParams<{ slug: string }>()
  const collection = getResearchCollection(slug)
  const [catalog, setCatalog] = useState<DatasetMetadata[] | null>(initialCatalog ?? null)
  const [error, setError] = useState<string | null>(null)
  const [retryCount, setRetryCount] = useState(0)

  useEffect(() => {
    if (initialCatalog !== undefined || !collection) return
    let ignore = false
    fetchCatalog({ forceReload: retryCount > 0 })
      .then((data) => {
        if (!ignore) {
          setCatalog(data)
          setError(null)
        }
      })
      .catch((err: unknown) => {
        if (!ignore) setError(err instanceof Error ? err.message : 'Failed to load dataset catalog.')
      })
    return () => { ignore = true }
  }, [initialCatalog, collection, retryCount])

  const retry = () => {
    setError(null)
    setCatalog(null)
    setRetryCount((count) => count + 1)
  }

  return (
    <div className="flex-1 py-8 md:py-12">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <Link to="/collections" className="inline-flex items-center gap-1.5 text-sm font-semibold text-indigo-700 dark:text-indigo-300 hover:underline mb-5 py-2">
          <ArrowLeft className="w-4 h-4" aria-hidden="true" /> All research collections
        </Link>
        {!collection ? (
          <div>
            <h1 className="text-3xl font-bold">Collection Not Found</h1>
            <p className="mt-2 text-slate-600 dark:text-slate-400">Choose an available collection to continue exploring.</p>
          </div>
        ) : (
          <>
            <div className="border-b border-slate-200 dark:border-slate-800 pb-6 mb-6">
              <p className="text-xs font-semibold uppercase tracking-wider text-indigo-600 dark:text-indigo-400 mb-2">Research collection</p>
              <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight">{collection.title}</h1>
              <p className="mt-2 text-base text-slate-600 dark:text-slate-400 max-w-3xl">{collection.description}</p>
            </div>
            <aside className="rounded-xl border border-indigo-200 dark:border-indigo-900 bg-indigo-50 dark:bg-indigo-950/40 p-5 mb-8">
              <h2 className="font-semibold">Research & evaluation considerations</h2>
              <p className="mt-2 text-sm leading-relaxed text-slate-700 dark:text-slate-300">{collection.researchNotes}</p>
              <p className="mt-3 text-xs text-slate-700 dark:text-slate-300">Selection is based on catalog metadata and is not a certification of raw data quality, access or suitability.</p>
            </aside>
            {!catalog && !error && (
              <div role="status" className="flex items-center gap-2 py-8 text-sm text-slate-600 dark:text-slate-400">
                <Loader2 className="w-5 h-5 animate-spin motion-reduce:animate-none" aria-hidden="true" /> Loading collection datasets...
              </div>
            )}
            {error && (
              <div role="alert" className="rounded-xl border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/30 p-5">
                <p className="flex gap-2 items-center font-semibold"><AlertTriangle className="w-5 h-5" aria-hidden="true" /> Unable to load catalog</p>
                <p className="mt-2 text-sm break-words">{error}</p>
                <button type="button" onClick={retry} className="mt-3 px-4 py-2 rounded-lg bg-rose-700 hover:bg-rose-800 text-white text-sm font-semibold">Retry</button>
              </div>
            )}
            {catalog && !error && (
              <>
                <h2 className="text-xl font-bold mb-4">Selected datasets ({collection.entries.length})</h2>
                <ul className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                  {resolveCollectionEntries(collection, catalog).map((entry) => (
                    <li key={entry.datasetSlug} className="min-w-0 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3">
                      <p className="px-2 py-3 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                        <span className="font-semibold text-slate-800 dark:text-slate-200">Why included: </span>
                        {entry.rationale}
                      </p>
                      {entry.dataset ? <DatasetCard dataset={entry.dataset} animateOnScroll={false} /> : (
                        <p role="status" className="p-3 text-sm text-amber-800 dark:text-amber-300">
                          Record unavailable in the current catalog: {entry.datasetSlug}
                        </p>
                      )}
                    </li>
                  ))}
                </ul>
              </>
            )}
          </>
        )}
      </div>
    </div>
  )
}
