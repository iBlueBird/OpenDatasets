import React, { useEffect, useState, useMemo, useCallback, useRef, useId } from 'react'
import { useParams, useSearchParams, Link } from 'react-router-dom'
import {
  Search,
  Filter,
  Layers,
  X,
  RotateCcw,
  Loader2,
  AlertTriangle,
  ChevronRight,
  ChevronDown,
  ArrowUp,
  Bookmark,
  ArrowUpDown,
} from 'lucide-react'
import type { DatasetMetadata, LicenseStatus, CategoryId } from '../types/dataset'
import { fetchCatalog, CATALOG_VERSION } from '../services/catalogService'
import {
  filterDatasets,
  getAvailableModalities,
  getAvailableTasks,
  getAvailableLicenseStatuses,
  getAvailablePublicationYears,
  getCatalogFacetCounts,
  formatLicenseLabel,
  parseFilterParams,
  serializeFilterParams,
  CATEGORIES,
  CATEGORY_ACCENTS,
  isCategoryId,
  getCategoryById,
  SORT_OPTIONS,
  sortDatasets,
  type SortOption,
} from '../utils/datasetFilters'
import type { FilterState } from '../utils/datasetFilters'
import { getResearchFacetOptions } from '../utils/searchFacets'
import { searchSuggestions } from '../utils/searchEngine'
import { useSearchWarmup } from '../hooks/useSearchWarmup'
import { SearchSuggestions } from '../components/SearchSuggestions'
import { DatasetCard } from '../components/DatasetCard'
import { ResearchWorkspace } from '../components/ResearchWorkspace'
import { useResearchWorkspace } from '../hooks/useResearchWorkspace'
import { CategoryCompareToolbar } from '../components/CategoryCompareToolbar'
import {
  getStoredComparisonSlugs,
  saveStoredComparisonSlugs,
  MAX_COMPARE_COUNT,
} from '../utils/comparisonUtils'
import {
  getBookmarkedSlugs,
  toggleBookmarkSlug,
  BOOKMARK_EVENT_NAME,
} from '../utils/bookmarkUtils'

const PAGE_SIZE = 24

interface CatalogSelectProps {
  label: string
  ariaLabel: string
  value: string
  onChange: (value: string) => void
  children: React.ReactNode
  icon?: React.ReactNode
}

/** Native, keyboard-friendly facet control with a persistent visible label. */
const CatalogSelect: React.FC<CatalogSelectProps> = ({
  label, ariaLabel, value, onChange, children, icon,
}) => {
  const id = useId()
  return (
    <div className="min-w-0">
      <label htmlFor={id} className="block mb-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300">
        {label}
      </label>
      <div className="relative min-w-0">
        <select
          id={id}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          aria-label={ariaLabel}
          className="block w-full min-w-0 min-h-11 truncate appearance-none rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 py-2.5 pl-3 pr-9 text-sm text-slate-800 dark:text-slate-100 focus:outline-hidden focus:ring-2 focus:ring-indigo-500 cursor-pointer"
        >
          {children}
        </select>
        <span className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none text-slate-500 dark:text-slate-400" aria-hidden="true">
          {icon || <ChevronDown className="w-4 h-4" />}
        </span>
      </div>
    </div>
  )
}

interface ActiveFilterChipProps {
  children: React.ReactNode
  removeLabel: string
  onRemove: () => void
  tone?: 'indigo' | 'slate' | 'amber'
  icon?: React.ReactNode
}

const ActiveFilterChip: React.FC<ActiveFilterChipProps> = ({
  children, removeLabel, onRemove, tone = 'indigo', icon,
}) => {
  const toneClass = {
    indigo: 'bg-indigo-100 text-indigo-800 dark:bg-indigo-950/70 dark:text-indigo-300',
    slate: 'bg-slate-200 text-slate-800 dark:bg-slate-800 dark:text-slate-200',
    amber: 'bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300',
  }[tone]
  return (
    <span className={`inline-flex items-center gap-1 pl-3 pr-1 py-0.5 rounded-full max-w-full min-w-0 text-xs font-medium ${toneClass}`}>
      {icon && <span className="shrink-0" aria-hidden="true">{icon}</span>}
      <span className="min-w-0 wrap-anywhere">{children}</span>
      <button
        type="button"
        onClick={onRemove}
        aria-label={removeLabel}
        className="inline-flex items-center justify-center min-h-8 min-w-8 shrink-0 rounded-full hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer focus:outline-hidden focus-visible:ring-2 focus-visible:ring-indigo-500"
      >
        <X className="w-3.5 h-3.5" aria-hidden="true" />
      </button>
    </span>
  )
}

export interface DatasetsPageProps {
  initialCatalog?: DatasetMetadata[]
}

export const DatasetsPage: React.FC<DatasetsPageProps> = ({ initialCatalog }) => {
  const params = useParams<{ categorySlug?: string; param?: string }>()
  const rawCategorySlug = params.categorySlug || params.param
  const isCategoryScoped = Boolean(rawCategorySlug)
  const isValidCategory = isCategoryScoped ? isCategoryId(rawCategorySlug) : true
  const currentCategory = isCategoryScoped && isValidCategory ? getCategoryById(rawCategorySlug) : undefined
  const categoryAccent =
    isCategoryScoped && isValidCategory && rawCategorySlug
      ? CATEGORY_ACCENTS[rawCategorySlug as CategoryId]
      : undefined

  const [catalog, setCatalog] = useState<DatasetMetadata[]>(() => initialCatalog || [])
  useSearchWarmup(catalog)
  const [loading, setLoading] = useState(() => !initialCatalog)
  const [error, setError] = useState<string | null>(null)
  const [searchParams, setSearchParams] = useSearchParams()
  const searchInputId = useId()
  const facetPanelId = useId()
  const suggestionsId = useId()
  const [facetsExpanded, setFacetsExpanded] = useState(false)

  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE)
  const workspace = useResearchWorkspace()

  // Accessible Back to Top control for long result pages
  const [showBackToTop, setShowBackToTop] = useState(false)

  const prevCategoryRef = useRef(rawCategorySlug)

  // Comparison selection state synchronized with sessionStorage
  const [comparisonSlugs, setComparisonSlugs] = useState<string[]>(() =>
    getStoredComparisonSlugs(),
  )

  // Changing categories or visiting All Datasets clears the selection
  useEffect(() => {
    if (prevCategoryRef.current !== rawCategorySlug) {
      prevCategoryRef.current = rawCategorySlug
      setComparisonSlugs([])
      saveStoredComparisonSlugs([])
    }
  }, [rawCategorySlug])

  const handleToggleCompare = useCallback((slug: string) => {
    setComparisonSlugs((prev) => {
      let next: string[]
      if (prev.includes(slug)) {
        next = prev.filter((s) => s !== slug)
      } else if (prev.length < MAX_COMPARE_COUNT) {
        next = [...prev, slug]
      } else {
        return prev
      }
      saveStoredComparisonSlugs(next)
      return next
    })
  }, [])

  const handleRemoveCompare = useCallback((slug: string) => {
    setComparisonSlugs((prev) => {
      const next = prev.filter((s) => s !== slug)
      saveStoredComparisonSlugs(next)
      return next
    })
  }, [])

  const handleClearCompare = useCallback(() => {
    setComparisonSlugs([])
    saveStoredComparisonSlugs([])
  }, [])

  // Local bookmarks state synchronized with localStorage and cross-component updates
  const [bookmarkedSlugs, setBookmarkedSlugs] = useState<string[]>(() => getBookmarkedSlugs())

  useEffect(() => {
    const handleBookmarkUpdate = () => {
      setBookmarkedSlugs(getBookmarkedSlugs())
    }
    window.addEventListener(BOOKMARK_EVENT_NAME, handleBookmarkUpdate)
    window.addEventListener('storage', handleBookmarkUpdate)
    return () => {
      window.removeEventListener(BOOKMARK_EVENT_NAME, handleBookmarkUpdate)
      window.removeEventListener('storage', handleBookmarkUpdate)
    }
  }, [])

  const handleToggleBookmark = useCallback((slug: string) => {
    const next = toggleBookmarkSlug(slug)
    setBookmarkedSlugs(next)
  }, [])

  const isCategoryPage = Boolean(isCategoryScoped && isValidCategory)

  useEffect(() => {
    const handleScroll = () => {
      setShowBackToTop(window.scrollY > 400)
    }
    window.addEventListener('scroll', handleScroll, { passive: true })
    return () => window.removeEventListener('scroll', handleScroll)
  }, [])

  const handleScrollToTop = () => {
    const isReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    window.scrollTo({ top: 0, behavior: isReducedMotion ? 'auto' : 'smooth' })
  }

  useEffect(() => {
    if (initialCatalog && initialCatalog.length > 0) {
      return
    }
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
  }, [initialCatalog])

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

  // Active filter state derived directly from URL search parameters
  const activeFilters = useMemo(() => parseFilterParams(searchParams), [searchParams])

  // Synchronize local search input state with URL parameter without cascading effect
  const [prevSearchQuery, setPrevSearchQuery] = useState(activeFilters.searchQuery)
  const [searchInput, setSearchInput] = useState(activeFilters.searchQuery)

  if (activeFilters.searchQuery !== prevSearchQuery) {
    setPrevSearchQuery(activeFilters.searchQuery)
    setSearchInput(activeFilters.searchQuery)
  }

  const updateFilters = useCallback(
    (updates: Partial<FilterState>, replace = false) => {
      setSearchParams(
        (prev) => serializeFilterParams({ ...parseFilterParams(prev), ...updates }, prev),
        { replace },
      )
    },
    [setSearchParams],
  )

  const handleSearchChange = (value: string) => {
    setSearchInput(value)
    updateFilters({ searchQuery: value }, true)
  }

  // Reset visibleCount whenever any filter or category context changes
  const filterKey = `${rawCategorySlug || ''}:${searchParams.toString()}`
  const [prevFilterKey, setPrevFilterKey] = useState(filterKey)

  if (filterKey !== prevFilterKey) {
    setPrevFilterKey(filterKey)
    setVisibleCount(PAGE_SIZE)
  }

  // Available filter facet options
  const availableModalities = useMemo(() => getAvailableModalities(catalog), [catalog])
  const availableTasks = useMemo(() => getAvailableTasks(catalog), [catalog])
  const availableLicenses = useMemo(() => getAvailableLicenseStatuses(catalog), [catalog])
  const availableYears = useMemo(() => getAvailablePublicationYears(catalog), [catalog])
  const facetCounts = useMemo(() => getCatalogFacetCounts(catalog), [catalog])
  const researchFacets = useMemo(() => [
    { field: 'language', title: 'Language', aria: 'Filter by language', options: getResearchFacetOptions(catalog, 'language') },
    { field: 'format', title: 'File format', aria: 'Filter by file format', options: getResearchFacetOptions(catalog, 'format') },
    { field: 'geo', title: 'Geographic coverage', aria: 'Filter by geographic coverage', options: getResearchFacetOptions(catalog, 'geo') },
  ] as const, [catalog])

  // Effective category constraint: locked to URL slug if scoped, otherwise from search params
  const effectiveCategory: CategoryId | null = isCategoryScoped
    ? (rawCategorySlug as CategoryId)
    : activeFilters.category

  const isSavedOnly = searchParams.get('saved') === 'true'

  // Filtered dataset result
  const filteredDatasets = useMemo(() => {
    const base = filterDatasets(catalog, {
      searchQuery: activeFilters.searchQuery,
      category: effectiveCategory,
      modality: activeFilters.modality || null,
      task: activeFilters.task || null,
      license: activeFilters.license || null,
      year: activeFilters.year || null,
      language: activeFilters.language || null,
      format: activeFilters.format || null,
      geo: activeFilters.geo || null,
    })
    const list = isSavedOnly ? base.filter((d) => bookmarkedSlugs.includes(d.slug)) : base
    return sortDatasets(list, activeFilters.sort || 'default', activeFilters.searchQuery)
  }, [catalog, activeFilters, effectiveCategory, isSavedOnly, bookmarkedSlugs])

  const suggestions = useMemo(() => searchSuggestions(filteredDatasets, activeFilters.searchQuery), [filteredDatasets, activeFilters.searchQuery])

  const displayedDatasets = useMemo(() => {
    return filteredDatasets.slice(0, visibleCount)
  }, [filteredDatasets, visibleCount])

  const hasActiveFilters = Boolean(
    isSavedOnly ||
      activeFilters.searchQuery.trim() ||
      (!isCategoryScoped && activeFilters.category) ||
      activeFilters.modality ||
      activeFilters.task ||
      activeFilters.license ||
      activeFilters.year || activeFilters.language || activeFilters.format || activeFilters.geo ||
      (activeFilters.sort && activeFilters.sort !== 'default'),
  )

  const handleToggleSaved = useCallback(() => {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev)
      if (isSavedOnly) next.delete('saved')
      else next.set('saved', 'true')
      return next
    })
  }, [isSavedOnly, setSearchParams])

  const handleResetFilters = useCallback(() => {
    setSearchParams((prev) => {
      const next = serializeFilterParams(
        {
          searchQuery: '',
          category: isCategoryScoped ? null : null,
          modality: '',
          task: '',
          license: '',
          year: '',
          language: '',
          format: '',
          geo: '',
          sort: 'default',
        },
        prev,
      )
      next.delete('saved')
      return next
    })
    setSearchInput('')
  }, [setSearchParams, isCategoryScoped])

  const activeCategoryName = !isCategoryScoped && activeFilters.category
    ? CATEGORIES.find((c) => c.id === activeFilters.category)?.name
    : null

  const searchLabel = isCategoryScoped
    ? `Search within ${currentCategory?.name}`
    : 'Search all datasets'

  // Invalid Category State
  if (isCategoryScoped && !isValidCategory) {
    return (
      <div className="flex-1 py-16 px-4 max-w-3xl mx-auto text-center">
        <div className="w-14 h-14 rounded-2xl bg-amber-100 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 flex items-center justify-center mx-auto mb-4">
          <AlertTriangle className="w-7 h-7" />
        </div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
          Category Not Found
        </h1>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-400 max-w-md mx-auto">
          The category &ldquo;{rawCategorySlug}&rdquo; does not exist in OpenDatasets.
        </p>
        <div className="mt-6 flex items-center justify-center gap-3">
          <Link
            to="/explore"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold transition-colors cursor-pointer"
          >
            <Layers className="w-4 h-4" />
            <span>Explore Categories</span>
          </Link>
          <Link
            to="/datasets"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 text-sm font-medium transition-colors cursor-pointer"
          >
            <span>Browse All Datasets</span>
          </Link>
        </div>
      </div>
    )
  }

  return (
    <div className="flex-1 py-5 md:py-8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header and Breadcrumbs */}
        <div className="border-b border-slate-200 dark:border-slate-800 pb-4 mb-5 md:pb-5 md:mb-6">
          <nav
            className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 mb-3"
            aria-label="Breadcrumb"
          >
            <Link
              to="/explore"
              className="hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors"
            >
              Explore
            </Link>
            <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
            <span className="font-semibold text-slate-900 dark:text-white">
              {isCategoryScoped ? currentCategory?.name : 'All Datasets'}
            </span>
          </nav>

          {isCategoryScoped && currentCategory ? (
            <div>
              <div className="flex items-center gap-2 mb-2">
                <span
                  className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold ${categoryAccent?.selectedBadge || 'bg-indigo-100 text-indigo-800'}`}
                >
                  {categoryAccent?.colorName || 'Category'}
                </span>
                <span className="text-xs text-slate-500 dark:text-slate-400">
                  {filteredDatasets.length} {filteredDatasets.length === 1 ? 'dataset' : 'datasets'}
                </span>
              </div>
              <h1 className="text-3xl sm:text-4xl font-extrabold text-slate-900 dark:text-white tracking-tight">
                {currentCategory.name}
              </h1>
              <p className="mt-2 text-base text-slate-600 dark:text-slate-400 max-w-3xl">
                {currentCategory.description}
              </p>
            </div>
          ) : (
            <div>
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-indigo-600 dark:text-indigo-400 mb-2">
                <Layers className="w-4 h-4" />
                <span>Dataset Catalog</span>
              </div>
              <h1 className="text-3xl sm:text-4xl font-extrabold text-slate-900 dark:text-white tracking-tight">
                All Datasets
              </h1>
              <p className="mt-2 text-base text-slate-600 dark:text-slate-400 max-w-3xl">
                Browse dataset metadata across computer vision, NLP, audio, tabular, and benchmark domains. Check each record’s sources and access conditions.
              </p>
            </div>
          )}
        </div>

        {/* Loading State */}
        {loading && (
          <div className="py-20 flex flex-col items-center justify-center text-center">
            <Loader2 className="w-8 h-8 text-indigo-600 animate-spin mb-4" />
            <p className="text-sm font-medium text-slate-600 dark:text-slate-400">
              Loading dataset catalog...
            </p>
          </div>
        )}

        {/* Error State */}
        {!loading && error && (
          <div className="rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50/50 dark:bg-rose-950/20 p-6 text-center my-8">
            <AlertTriangle className="w-8 h-8 text-rose-500 mx-auto mb-2" />
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Unable to Load Catalog
            </h2>
            <p className="text-sm text-rose-600 dark:text-rose-400 mt-1 max-w-md mx-auto">
              {error}
            </p>
            <button
              type="button"
              onClick={handleRetry}
              className="mt-4 inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Retry</span>
            </button>
          </div>
        )}

        {/* Search and Filters Controls */}
        {!loading && !error && (
          <>
            <section aria-label="Search and filter datasets" className="bg-white dark:bg-slate-900/80 rounded-xl border border-slate-200 dark:border-slate-800 p-4 sm:p-5 mb-5 shadow-xs">
              {/* Primary controls stay prominent and stack cleanly on small screens. */}
              <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_auto] items-end gap-3 lg:gap-4">
                <div className="min-w-0">
                  <label htmlFor={searchInputId} className="block mb-2 text-sm font-semibold text-slate-900 dark:text-white">
                    {searchLabel}
                  </label>
                  <div className="relative">
                    <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-indigo-500 dark:text-indigo-400 pointer-events-none" aria-hidden="true" />
                    <input
                      id={searchInputId}
                      type="text"
                      inputMode="search"
                      list={suggestionsId}
                      maxLength={240}
                      value={searchInput}
                      onChange={(e) => handleSearchChange(e.target.value)}
                      placeholder="Name, publisher, task, or keyword..."
                      aria-label={searchLabel}
                      className="block w-full min-w-0 min-h-12 pl-12 pr-12 py-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-500 dark:placeholder:text-slate-400 focus:outline-hidden focus:ring-2 focus:ring-indigo-500 transition-colors"
                    />
                    {searchInput && (
                      <button
                        type="button"
                        onClick={() => handleSearchChange('')}
                        aria-label="Clear search input"
                        className="absolute right-1.5 top-1/2 -translate-y-1/2 inline-flex items-center justify-center min-h-10 min-w-10 rounded-lg text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer focus:outline-hidden focus-visible:ring-2 focus-visible:ring-indigo-500"
                      >
                        <X className="w-4 h-4" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                  <SearchSuggestions id={suggestionsId} items={suggestions} onSelect={handleSearchChange} />
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={handleToggleSaved}
                    aria-pressed={isSavedOnly}
                    className={`inline-flex items-center justify-center gap-2 min-h-12 flex-1 lg:flex-none px-4 rounded-xl border text-sm font-medium transition-colors cursor-pointer focus:outline-hidden focus-visible:ring-2 focus-visible:ring-indigo-500 ${
                      isSavedOnly
                        ? 'bg-amber-50 dark:bg-amber-950/60 border-amber-300 dark:border-amber-700 text-amber-700 dark:text-amber-300 font-semibold'
                        : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                    aria-label="Filter saved datasets"
                    title={isSavedOnly ? 'Show all datasets' : 'Show only saved datasets'}
                  >
                    <Bookmark className={`w-4 h-4 shrink-0 ${isSavedOnly ? 'fill-current text-amber-500' : 'text-slate-500 dark:text-slate-400'}`} aria-hidden="true" />
                    <span>{`Saved (${bookmarkedSlugs.length})`}</span>
                  </button>
                  {hasActiveFilters && (
                    <button
                      type="button"
                      onClick={handleResetFilters}
                      className="inline-flex items-center justify-center gap-2 min-h-12 flex-1 lg:flex-none px-4 rounded-xl border border-slate-300 dark:border-slate-700 text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer focus:outline-hidden focus-visible:ring-2 focus-visible:ring-indigo-500"
                    >
                      <RotateCcw className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>Reset filters</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Facets have stable labels even after a value is selected. */}
              <fieldset className="min-w-0 mt-3 pt-3 border-t border-slate-200 dark:border-slate-800">
                <legend className="sr-only">Refine dataset results</legend>
                <div aria-hidden="true" className="hidden md:flex items-center gap-2 mb-2 text-sm font-semibold text-slate-800 dark:text-slate-200">
                  <Filter className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                  <span>Refine results</span>
                </div>
                <button type="button" aria-expanded={facetsExpanded} aria-controls={facetPanelId}
                  onClick={() => setFacetsExpanded((expanded) => !expanded)}
                  className="md:hidden flex items-center justify-between gap-2 w-full min-h-11 text-sm font-semibold text-slate-800 dark:text-slate-200 rounded-md focus-visible:ring-2 focus-visible:ring-indigo-500">
                  <span className="flex items-center gap-2"><Filter className="w-4 h-4 text-indigo-600 dark:text-indigo-400" aria-hidden="true" /> Refine results</span>
                  <ChevronDown aria-hidden="true" className={`w-4 h-4 ${facetsExpanded ? 'rotate-180' : ''}`} />
                </button>
                <div id={facetPanelId} className={`${facetsExpanded ? 'grid' : 'hidden'} md:grid grid-cols-1 min-[360px]:grid-cols-2 md:grid-cols-3 gap-3 mt-2 md:mt-0 ${isCategoryScoped ? 'xl:grid-cols-4' : 'xl:grid-cols-5'}`}>
                  {!isCategoryScoped && (
                    <CatalogSelect
                      label="Category"
                      ariaLabel="Filter by category"
                      value={activeFilters.category || ''}
                      onChange={(value) => updateFilters({ category: (value as CategoryId) || null })}
                    >
                      <option value="">All Categories</option>
                      {CATEGORIES.map((cat) => <option key={cat.id} value={cat.id}>{cat.name}</option>)}
                    </CatalogSelect>
                  )}
                  <CatalogSelect
                    label="Modality"
                    ariaLabel="Filter by modality"
                    value={activeFilters.modality}
                    onChange={(value) => updateFilters({ modality: value })}
                  >
                    <option value="">All Modalities</option>
                    {availableModalities.map((mod) => (
                      <option key={mod} value={mod}>{mod.charAt(0).toUpperCase() + mod.slice(1)} ({facetCounts.modality.get(mod) ?? 0})</option>
                    ))}
                  </CatalogSelect>
                  <CatalogSelect
                    label="ML task"
                    ariaLabel="Filter by ML task"
                    value={activeFilters.task}
                    onChange={(value) => updateFilters({ task: value })}
                  >
                    <option value="">All ML Tasks</option>
                    {availableTasks.map((task) => <option key={task} value={task}>{task} ({facetCounts.task.get(task) ?? 0})</option>)}
                  </CatalogSelect>
                  <CatalogSelect
                    label="License"
                    ariaLabel="Filter by license"
                    value={activeFilters.license}
                    onChange={(value) => updateFilters({ license: value as LicenseStatus | '' })}
                  >
                    <option value="">All Licenses</option>
                    {availableLicenses.map((lic) => <option key={lic} value={lic}>{formatLicenseLabel(lic)} ({facetCounts.license.get(lic) ?? 0})</option>)}
                  </CatalogSelect>
                  <CatalogSelect
                    label="Publication year"
                    ariaLabel="Filter by publication year"
                    value={activeFilters.year}
                    onChange={(value) => updateFilters({ year: value })}
                  >
                    <option value="">All Years</option>
                    {availableYears.map((yr) => <option key={yr} value={yr}>{yr} ({facetCounts.year.get(yr) ?? 0})</option>)}
                  </CatalogSelect>
                  {researchFacets.map(facet => (
                    <CatalogSelect key={facet.field} label={facet.title} ariaLabel={facet.aria}
                      value={activeFilters[facet.field]} onChange={value => updateFilters({ [facet.field]: value })}>
                      <option value="">All {facet.title.toLowerCase()}</option>
                      {facet.options.map(opt => <option key={opt.value} value={opt.value}>{opt.label} ({opt.count})</option>)}
                    </CatalogSelect>
                  ))}
                </div>
                <p className="mt-2 text-xs text-slate-600 dark:text-slate-400">Counts are catalog-wide. Language, format and geographic coverage use explicitly documented fields in reviewed records; missing fields are not inferred.</p>
              </fieldset>

              {hasActiveFilters && (
                <div className="flex items-center gap-2 flex-wrap min-w-0 pt-3 mt-3 border-t border-slate-200 dark:border-slate-800 text-xs" role="group" aria-label="Active filters">
                  <span className="text-slate-600 dark:text-slate-400 font-medium">Active filters:</span>
                  {isSavedOnly && (
                    <ActiveFilterChip tone="amber" icon={<Bookmark className="w-3.5 h-3.5 fill-current" />} removeLabel="Remove saved filter" onRemove={handleToggleSaved}>
                      Saved Datasets
                    </ActiveFilterChip>
                  )}
                  {!isCategoryScoped && activeCategoryName && (
                    <ActiveFilterChip removeLabel={`Remove ${activeCategoryName} category filter`} onRemove={() => updateFilters({ category: null })}>
                      Category: {activeCategoryName}
                    </ActiveFilterChip>
                  )}
                  {activeFilters.searchQuery && (
                    <ActiveFilterChip tone="slate" removeLabel="Remove search query filter" onRemove={() => handleSearchChange('')}>
                      Search: &ldquo;{activeFilters.searchQuery}&rdquo;
                    </ActiveFilterChip>
                  )}
                  {activeFilters.modality && (
                    <ActiveFilterChip removeLabel="Remove modality filter" onRemove={() => updateFilters({ modality: '' })}>
                      Modality: {activeFilters.modality}
                    </ActiveFilterChip>
                  )}
                  {activeFilters.task && (
                    <ActiveFilterChip removeLabel="Remove task filter" onRemove={() => updateFilters({ task: '' })}>
                      Task: {activeFilters.task}
                    </ActiveFilterChip>
                  )}
                  {activeFilters.license && (
                    <ActiveFilterChip removeLabel="Remove license filter" onRemove={() => updateFilters({ license: '' })}>
                      License: {formatLicenseLabel(activeFilters.license)}
                    </ActiveFilterChip>
                  )}
                  {activeFilters.year && (
                    <ActiveFilterChip removeLabel="Remove year filter" onRemove={() => updateFilters({ year: '' })}>
                      Year: {activeFilters.year}
                    </ActiveFilterChip>
                  )}
                  {researchFacets.filter(facet => activeFilters[facet.field]).map(facet => (
                    <ActiveFilterChip key={facet.field} removeLabel={`Remove ${facet.title.toLowerCase()} filter`}
                      onRemove={() => updateFilters({ [facet.field]: '' })}>
                      {facet.title}: {facet.options.find(opt => opt.value === activeFilters[facet.field])?.label || activeFilters[facet.field]}
                    </ActiveFilterChip>
                  ))}
                  {activeFilters.sort && activeFilters.sort !== 'default' && (
                    <ActiveFilterChip tone="slate" removeLabel="Reset sort order" onRemove={() => updateFilters({ sort: 'default' })}>
                      {`Sort: ${SORT_OPTIONS.find((o) => o.id === activeFilters.sort)?.label || activeFilters.sort}`}
                    </ActiveFilterChip>
                  )}
                </div>
              )}
            </section>

            <ResearchWorkspace workspace={workspace} catalog={catalog} bookmarks={bookmarkedSlugs} version={CATALOG_VERSION} />

            {/* Sort controls act on the current results; selection remains a separate workflow. */}
            <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3 mb-4">
              <div className="min-w-0">
                <p role="status" aria-live="polite" aria-atomic="true" className="text-sm text-slate-600 dark:text-slate-400">
                  Showing{' '}
                  <span className="font-bold text-slate-900 dark:text-white">{displayedDatasets.length}</span>{' '}
                  of{' '}
                  <span className="font-bold text-slate-900 dark:text-white">{filteredDatasets.length}</span>{' '}
                  {isCategoryScoped ? `${currentCategory?.name} datasets` : 'datasets'}
                </p>
                {isCategoryPage && filteredDatasets.length > 0 && (
                  <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                    Select two or three datasets to compare.
                  </p>
                )}
              </div>

              <div className="w-full sm:w-56 shrink-0">
                <CatalogSelect
                  label="Sort datasets"
                  ariaLabel="Sort datasets"
                  value={activeFilters.sort}
                  onChange={(value) => updateFilters({ sort: value as SortOption })}
                  icon={<ArrowUpDown className="w-4 h-4" />}
                >
                  {SORT_OPTIONS.map((opt) => <option key={opt.id} value={opt.id}>{opt.id === 'default' && activeFilters.searchQuery.trim() ? 'Best match (relevance)' : opt.label}</option>)}
                </CatalogSelect>
              </div>
            </div>
            {isCategoryPage && comparisonSlugs.length > 0 && (
              <CategoryCompareToolbar
                selectedSlugs={comparisonSlugs}
                catalog={catalog}
                onRemoveSlug={handleRemoveCompare}
                onClear={handleClearCompare}
              />
            )}

            {/* Empty State */}
            {filteredDatasets.length === 0 && (
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/40 p-8 sm:p-12 text-center my-6">
                {isSavedOnly ? (
                  <>
                    <Bookmark className="w-10 h-10 text-amber-500 dark:text-amber-400 mx-auto mb-3 opacity-90" />
                    <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                      No Saved Datasets
                    </h3>
                    <p className="text-sm text-slate-500 dark:text-slate-400 mt-1 max-w-md mx-auto leading-relaxed">
                      {bookmarkedSlugs.length === 0
                        ? "You haven't bookmarked any datasets yet. Click the bookmark icon on any dataset card to save it for quick reference."
                        : "No saved datasets match your active search and filter settings. Try adjusting your query or resetting filters."}
                    </p>
                    <button
                      type="button"
                      onClick={handleResetFilters}
                      className="mt-5 inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold shadow-xs transition-colors cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>{bookmarkedSlugs.length === 0 ? 'Browse All Datasets' : 'Reset All Filters'}</span>
                    </button>
                  </>
                ) : (
                  <>
                    <Search className="w-10 h-10 text-slate-400 mx-auto mb-3 opacity-60" />
                    <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                      No Datasets Found
                    </h3>
                    <p className="text-sm text-slate-500 dark:text-slate-400 mt-1 max-w-md mx-auto leading-relaxed">
                      No datasets match your active search and filter settings. Try adjusting your query or resetting filters.
                    </p>
                    <button
                      type="button"
                      onClick={handleResetFilters}
                      className="mt-5 inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold shadow-xs transition-colors cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Reset All Filters</span>
                    </button>
                  </>
                )}
              </div>
            )}

            {/* Dataset Cards Grid */}
            {filteredDatasets.length > 0 && (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {displayedDatasets.map((dataset) => (
                  <DatasetCard
                    key={dataset.id}
                    dataset={dataset}
                    isSelected={isCategoryPage ? comparisonSlugs.includes(dataset.slug) : false}
                    onToggleSelect={isCategoryPage ? handleToggleCompare : undefined}
                    isSelectionDisabled={isCategoryPage ? comparisonSlugs.length >= MAX_COMPARE_COUNT : false}
                    isBookmarked={bookmarkedSlugs.includes(dataset.slug)}
                    onToggleBookmark={handleToggleBookmark}
                    shortlistSelected={workspace.active?.slugs.includes(dataset.slug)}
                    onToggleShortlist={workspace.active ? (slug) => workspace.apply({ type: 'toggle', id: workspace.active!.id, slug }) : undefined}
                  />
                ))}
              </div>
            )}

            {/* Load More Button */}
            {displayedDatasets.length < filteredDatasets.length && (
              <div className="mt-8 sm:mt-10 flex flex-col items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={() => setVisibleCount((prev) => prev + PAGE_SIZE)}
                  className="inline-flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-2 w-full sm:w-auto min-h-12 px-6 py-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 hover:border-indigo-500 dark:hover:border-indigo-400 text-slate-800 dark:text-slate-200 text-sm font-semibold shadow-xs hover:shadow-md transition-all cursor-pointer focus:outline-hidden focus-visible:ring-2 focus-visible:ring-indigo-500"
                >
                  <span>Load More Datasets</span>
                  <span className="text-xs text-slate-500 dark:text-slate-400">
                    ({filteredDatasets.length - displayedDatasets.length} remaining)
                  </span>
                </button>
              </div>
            )}
          </>
        )}
      </div>

      {/* Accessible Back to Top Floating Button */}
      {showBackToTop && (
        <button
          type="button"
          onClick={handleScrollToTop}
          aria-label="Back to top"
          className="fixed bottom-6 right-6 z-40 p-3 rounded-full bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 shadow-md hover:shadow-lg hover:border-indigo-400 dark:hover:border-indigo-500 hover:text-indigo-600 dark:hover:text-indigo-400 transition-all duration-200 motion-reduce:transition-none cursor-pointer focus:outline-hidden focus-visible:ring-2 focus-visible:ring-indigo-500"
        >
          <ArrowUp className="w-5 h-5" />
        </button>
      )}
    </div>
  )
}
