import React, { useEffect, useState, useMemo } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import {
  Search,
  ChevronDown,
  Layers,
  X,
  Loader2,
  AlertTriangle,
  RotateCcw,
  ArrowRight,
  BookOpen,
} from 'lucide-react'
import type { DatasetMetadata, LicenseStatus, CategoryId } from '../types/dataset'
import { fetchCatalog } from '../services/catalogService'
import {
  countDatasetsPerCategory,
  getAvailableModalities,
  getAvailableTasks,
  getAvailableLicenseStatuses,
  getAvailablePublicationYears,
  getCatalogFacetCounts,
  formatLicenseLabel,
  serializeFilterParams,
} from '../utils/datasetFilters'
import { getResearchFacetOptions, type ResearchFacet } from '../utils/searchFacets'
import { prepareSearchCatalog, searchSuggestions } from '../utils/searchEngine'
import { useSearchWarmup } from '../hooks/useSearchWarmup'
import { SearchSuggestions } from '../components/SearchSuggestions'
import { CategoryGrid } from '../components/CategoryGrid'
import { researchCollections } from '../utils/researchCollections'

export const ExplorePage: React.FC = () => {
  const navigate = useNavigate()
  const [catalog, setCatalog] = useState<DatasetMetadata[]>([])
  useSearchWarmup(catalog)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  // Local filter form state on Explore landing page (does NOT navigate on every keystroke)
  const [searchQuery, setSearchQuery] = useState('')
  const [modality, setModality] = useState('')
  const [task, setTask] = useState('')
  const [license, setLicense] = useState<LicenseStatus | ''>('')
  const [year, setYear] = useState('')
  const [researchFilters, setResearchFilters] = useState({ language: '', format: '', geo: '' })

  useEffect(() => {
    let ignore = false
    fetchCatalog()
      .then((data) => {
        if (!ignore) {
          setCatalog(data)
          setLoading(false)
        }
      })
      .catch((err) => {
        if (!ignore) {
          setError(err instanceof Error ? err.message : 'Failed to load dataset catalog.')
          setLoading(false)
        }
      })
    return () => {
      ignore = true
    }
  }, [])

  const handleRetry = () => {
    setLoading(true)
    setError(null)
    fetchCatalog({ forceReload: true })
      .then((data) => {
        setCatalog(data)
        setLoading(false)
      })
      .catch((err) => {
        setError(err instanceof Error ? err.message : 'Failed to load dataset catalog.')
        setLoading(false)
      })
  }

  // Available filter options based on catalog
  const availableModalities = useMemo(() => getAvailableModalities(catalog), [catalog])
  const availableTasks = useMemo(() => getAvailableTasks(catalog), [catalog])
  const availableLicenses = useMemo(() => getAvailableLicenseStatuses(catalog), [catalog])
  const availableYears = useMemo(() => getAvailablePublicationYears(catalog), [catalog])
  const facetCounts = useMemo(() => getCatalogFacetCounts(catalog), [catalog])
  const researchFacets = useMemo(() => [
    { field: 'language', title: 'Language', aria: 'Filter by language', options: getResearchFacetOptions(catalog, 'language') },
    { field: 'format', title: 'File format', aria: 'Filter by file format', options: getResearchFacetOptions(catalog, 'format') },
    { field: 'geo', title: 'Geographic coverage', aria: 'Filter by geographic coverage', options: getResearchFacetOptions(catalog, 'geo') },
  ] as const,[catalog])
  const suggestions = useMemo(() => {
    prepareSearchCatalog(catalog, searchQuery)
    return searchSuggestions(catalog, searchQuery)
  }, [catalog,searchQuery])
  const categoryCounts = useMemo(() => countDatasetsPerCategory(catalog), [catalog])

  // Submitting search navigates to /datasets?q=...
  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    const params = serializeFilterParams({
      searchQuery,
      modality,
      task,
      license,
      year,
      ...researchFilters,
    })
    navigate(`/datasets${params.toString() ? `?${params.toString()}` : ''}`)
  }

  // Selecting a filter navigates to /datasets with relevant query params
  const handleFilterChange = (
    field: 'modality' | 'task' | 'license' | 'year' | ResearchFacet,
    value: string,
  ) => {
    const nextState = {
      searchQuery,
      modality,
      task,
      license,
      year,
      ...researchFilters,
      [field]: value,
    }

    if (field === 'modality') setModality(value)
    if (field === 'task') setTask(value)
    if (field === 'license') setLicense(value as LicenseStatus | '')
    if (field === 'year') setYear(value)
    if (field === 'language' || field === 'format' || field === 'geo') setResearchFilters(prev => ({ ...prev, [field]: value }))

    const params = serializeFilterParams(nextState)
    navigate(`/datasets${params.toString() ? `?${params.toString()}` : ''}`)
  }

  // Clicking a category navigates directly to /datasets/:categorySlug
  const handleCategorySelect = (catId: CategoryId | null) => {
    if (catId) {
      navigate(`/datasets/${catId}`)
    }
  }

  const selectClass = 'w-full min-w-0 px-3 py-2.5 pr-8 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-800 dark:text-slate-200 focus:outline-hidden focus:ring-2 focus:ring-indigo-500 appearance-none cursor-pointer disabled:cursor-not-allowed disabled:opacity-60'
  const labelClass = 'block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5'

  return (
    <div className="flex-1 py-6 md:py-10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="pb-5 border-b border-slate-200 dark:border-slate-800 mb-6">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-indigo-600 dark:text-indigo-400 mb-2">
            <Layers aria-hidden="true" className="w-4 h-4" />
            <span>Dataset Catalog</span>
          </div>
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div className="min-w-0">
              <h1 className="text-3xl sm:text-4xl font-extrabold text-slate-900 dark:text-white tracking-tight">Explore Datasets</h1>
              <p className="mt-2 text-sm sm:text-base text-slate-600 dark:text-slate-400 max-w-3xl">
                Discover machine learning datasets and their documented metadata across research areas, modalities and tasks.
              </p>
            </div>
            <Link to="/datasets" className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:border-indigo-500 hover:text-indigo-700 dark:hover:text-indigo-300 text-sm font-semibold shrink-0 self-start sm:self-auto">
              Browse All Datasets <ArrowRight aria-hidden="true" className="w-4 h-4" />
            </Link>
          </div>
        </div>

        <form role="search" aria-label="Catalog search and filters" onSubmit={handleSearchSubmit}
          className="bg-white dark:bg-slate-900/80 rounded-xl border border-slate-200 dark:border-slate-800 p-4 sm:p-5 mb-6 shadow-xs">
          <h2 className="text-base font-bold text-slate-900 dark:text-white">Search the catalog</h2>
          <label htmlFor="explore-search" className="sr-only">Search datasets</label>
          <div className="flex flex-col sm:flex-row gap-2 mt-3">
            <div className="relative flex-1 min-w-0">
              <Search aria-hidden="true" className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500 pointer-events-none" />
              <input id="explore-search" type="text" list="explore-suggestions" maxLength={240} value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by name, description, publisher, task or tag..."
                className="w-full pl-10 pr-11 py-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-500 dark:placeholder:text-slate-400 focus:outline-hidden focus:ring-2 focus:ring-indigo-500" />
              {searchQuery && (
                <button type="button" onClick={() => setSearchQuery('')} aria-label="Clear search input"
                  className="absolute right-1 top-1/2 -translate-y-1/2 w-10 h-10 flex items-center justify-center text-slate-500 hover:text-slate-700 dark:hover:text-slate-200 rounded cursor-pointer">
                  <X aria-hidden="true" className="w-4 h-4" />
                </button>
              )}
            </div>
            <button type="submit" className="inline-flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500 cursor-pointer shrink-0">
              <Search aria-hidden="true" className="w-4 h-4" /> Search
            </button>
          </div>
          <SearchSuggestions id="explore-suggestions" items={suggestions} onSelect={value => setSearchQuery(value)} />
          <p className="text-xs text-slate-600 dark:text-slate-400 mt-2 mb-4">Select a filter to open the dataset results directly. Your current search text is kept.</p>
          <fieldset disabled={loading || !!error} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 min-w-0">
            <legend className="sr-only">Dataset filters</legend>
            <div className="min-w-0">
              <label htmlFor="explore-modality" className={labelClass}>Modality</label>
              <div className="relative">
                <select id="explore-modality" aria-label="Filter by modality" value={modality} onChange={(e) => handleFilterChange('modality', e.target.value)} className={selectClass}>
                  <option value="">All Modalities</option>
                  {availableModalities.map((mod) => <option key={mod} value={mod}>{mod.charAt(0).toUpperCase() + mod.slice(1)} ({facetCounts.modality.get(mod) ?? 0})</option>)}
                </select>
                <ChevronDown aria-hidden="true" className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500 pointer-events-none" />
              </div>
            </div>
            <div className="min-w-0">
              <label htmlFor="explore-task" className={labelClass}>ML task</label>
              <div className="relative">
                <select id="explore-task" aria-label="Filter by ML task" value={task} onChange={(e) => handleFilterChange('task', e.target.value)} className={selectClass}>
                  <option value="">All ML Tasks</option>
                  {availableTasks.map((value) => <option key={value} value={value}>{value} ({facetCounts.task.get(value) ?? 0})</option>)}
                </select>
                <ChevronDown aria-hidden="true" className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500 pointer-events-none" />
              </div>
            </div>
            <div className="min-w-0">
              <label htmlFor="explore-license" className={labelClass}>License</label>
              <div className="relative">
                <select id="explore-license" aria-label="Filter by license" value={license} onChange={(e) => handleFilterChange('license', e.target.value)} className={selectClass}>
                  <option value="">All Licenses</option>
                  {availableLicenses.map((value) => <option key={value} value={value}>{formatLicenseLabel(value)} ({facetCounts.license.get(value) ?? 0})</option>)}
                </select>
                <ChevronDown aria-hidden="true" className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500 pointer-events-none" />
              </div>
            </div>
            <div className="min-w-0">
              <label htmlFor="explore-year" className={labelClass}>Publication year</label>
              <div className="relative">
                <select id="explore-year" aria-label="Filter by publication year" value={year} onChange={(e) => handleFilterChange('year', e.target.value)} className={selectClass}>
                  <option value="">All Years</option>
                  {availableYears.map((value) => <option key={value} value={value}>{value} ({facetCounts.year.get(value) ?? 0})</option>)}
                </select>
                <ChevronDown aria-hidden="true" className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500 pointer-events-none" />
              </div>
            </div>
            {researchFacets.map(facet => (
              <div key={facet.field} className="min-w-0">
                <label htmlFor={`explore-${facet.field}`} className={labelClass}>{facet.title}</label>
                <div className="relative">
                  <select id={`explore-${facet.field}`} aria-label={facet.aria} value={researchFilters[facet.field]}
                    onChange={e => handleFilterChange(facet.field,e.target.value)} className={selectClass}>
                    <option value="">All {facet.title.toLowerCase()}</option>
                    {facet.options.map(opt => <option key={opt.value} value={opt.value}>{opt.label} ({opt.count})</option>)}
                  </select>
                  <ChevronDown aria-hidden="true" className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500 pointer-events-none" />
                </div>
              </div>
            ))}
          </fieldset>
          <p className="mt-2 text-xs text-slate-600 dark:text-slate-400">Counts are catalog-wide. Language, format and geographic coverage come only from explicitly documented fields in reviewed records.</p>
        </form>

        {loading && (
          <div role="status" className="py-8 flex items-center justify-center gap-3 text-sm text-slate-600 dark:text-slate-400">
            <Loader2 aria-hidden="true" className="w-5 h-5 text-indigo-600 animate-spin motion-reduce:animate-none" /> Loading dataset catalog...
          </div>
        )}
        {!loading && error && (
          <div role="alert" className="rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50/50 dark:bg-rose-950/20 p-6 text-center mb-6">
            <AlertTriangle aria-hidden="true" className="w-8 h-8 text-rose-500 mx-auto mb-2" />
            <h2 className="text-base font-bold text-slate-900 dark:text-white">Unable to Load Catalog</h2>
            <p className="text-sm break-words text-rose-700 dark:text-rose-400 mt-1 max-w-md mx-auto">{error}</p>
            <button type="button" onClick={handleRetry} className="mt-4 inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-sm font-semibold cursor-pointer">
              <RotateCcw aria-hidden="true" className="w-4 h-4" /> Retry
            </button>
          </div>
        )}

        {!loading && !error && <CategoryGrid activeCategory={null} onSelectCategory={handleCategorySelect} categoryCounts={categoryCounts} />}

        <section aria-labelledby="research-collections-heading" className="p-5 rounded-xl border border-indigo-200 dark:border-indigo-900 bg-indigo-50/70 dark:bg-indigo-950/40 mb-6">
          <div className="flex flex-col sm:flex-row gap-3 sm:items-center sm:justify-between">
            <div className="min-w-0">
              <h2 id="research-collections-heading" className="flex items-center gap-2 text-base font-bold text-slate-900 dark:text-white"><BookOpen aria-hidden="true" className="w-5 h-5 text-indigo-600 dark:text-indigo-400" /> Explore by research area</h2>
              <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">Curated starting points with dataset-specific rationale and evaluation considerations.</p>
            </div>
            <Link to="/collections" className="inline-flex items-center gap-1.5 py-2 text-sm font-semibold text-indigo-700 dark:text-indigo-300 hover:underline shrink-0 self-start sm:self-auto">
              Research Collections <ArrowRight aria-hidden="true" className="w-4 h-4" />
            </Link>
          </div>
          <ul className="mt-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
            {researchCollections.map((collection) => <li key={collection.slug} className="min-w-0">
              <Link to={`/collections/${collection.slug}`} className="flex items-center justify-between gap-2 min-h-11 h-full rounded-lg border border-indigo-200 dark:border-indigo-900 bg-white dark:bg-slate-900 px-3 py-2 text-sm font-medium text-indigo-700 dark:text-indigo-300 hover:underline">
                <span>{collection.title}</span><span className="text-xs text-slate-600 dark:text-slate-400 shrink-0">{collection.entries.length} datasets</span>
              </Link>
            </li>)}
          </ul>
        </section>

        {!loading && !error && (
          <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/40 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">Browse the full catalog</h2>
              <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">Explore {catalog.length.toLocaleString('en-US')} dataset records with filters and search.</p>
            </div>
            <Link to="/datasets" className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold shrink-0">
              Browse All Datasets <ArrowRight aria-hidden="true" className="w-4 h-4" />
            </Link>
          </div>
        )}
      </div>
    </div>
  )
}
