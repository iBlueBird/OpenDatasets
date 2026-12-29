import React, { useEffect, useState, useMemo } from 'react'
import { useParams, Link, useLocation, useNavigate } from 'react-router-dom'
import {
  ArrowLeft,
  ExternalLink,
  ShieldCheck,
  AlertCircle,
  AlertTriangle,
  HelpCircle,
  Building2,
  Calendar,
  HardDrive,
  BarChart3,
  Scale,
  FileText,
  Copy,
  Check,
  BookOpen,
  Info,
  Loader2,
  RotateCcw,
  Terminal,
  Download,
} from 'lucide-react'
import { getDatasetBreakdowns, type DatasetMetadata } from '../types/dataset'
import { CATALOG_VERSION, getDatasetDetail, type DatasetDetailSnapshot } from '../services/catalogService'
import { copyTextToClipboard } from '../utils/clipboard'
import { isValidHttpUrl } from '../utils/urlUtils'
import {
  formatCitation,
  downloadCitationFile,
  type CitationFormat,
} from '../utils/citationUtils'
import { computeRelatednessScore, getRelatedDatasets } from '../utils/relatedDatasets'
import { getDatasetRelationships, type DatasetRelationshipView } from '../utils/datasetRelationships'
import { DatasetCard } from '../components/DatasetCard'
import { VisionAuditGuidance } from '../components/VisionAuditGuidance'
import { supportsAuditGuidance } from '../features/visionAudit'

function relationshipLabel(relationship: DatasetRelationshipView): string {
  switch (relationship.kind) {
    case 'version_of': return relationship.direction === 'outgoing' ? 'Version of' : 'Has subsequent version'
    case 'subset_of': return relationship.direction === 'outgoing' ? 'Subset of' : 'Has subset'
    case 'extension_of': return relationship.direction === 'outgoing' ? 'Extension of' : 'Has extension'
    case 'benchmark_family': return 'Shared benchmark family'
  }
}

export interface DatasetDetailPageProps {
  initialDataset?: DatasetMetadata | null
  initialCatalog?: DatasetMetadata[]
}

export const DatasetDetailPage: React.FC<DatasetDetailPageProps> = ({
  initialDataset,
  initialCatalog,
}) => {
  const { slug, param } = useParams<{ slug?: string; param?: string }>()
  const effectiveSlug = (slug || param || '').trim()
  const location = useLocation()
  const navigate = useNavigate()
  const [retryRequest, setRetryRequest] = useState({ key: location.key, count: 0 })
  const retryCount = retryRequest.key === location.key ? retryRequest.count : 0
  const [resolved, setResolved] = useState<{
    slug: string; retry: number; snapshot: DatasetDetailSnapshot | null; error: string | null
  } | null>(null)
  const current = resolved?.slug === effectiveSlug && resolved.retry === retryCount ? resolved : null
  const dataset = initialDataset !== undefined ? initialDataset : current?.snapshot?.dataset ?? null
  const loading = initialDataset === undefined && current === null
  const error = current?.error ?? null
  const [citationFormat, setCitationFormat] = useState<CitationFormat>('bibtex')
  const [copiedCitation, setCopiedCitation] = useState(false)
  const [copyCitationError, setCopyCitationError] = useState(false)
  const [copiedId, setCopiedId] = useState(false)
  const [copiedSlug, setCopiedSlug] = useState(false)

  const relatedDatasets = useMemo(() => {
    if (!dataset) return []
    if (initialCatalog !== undefined) return getRelatedDatasets(dataset, initialCatalog, 4)
    return current?.snapshot?.related ?? []
  }, [dataset, initialCatalog, current])

  useEffect(() => {
    // If accessed via legacy /datasets/:slug, smoothly canonicalize URL to /dataset/:slug
    if (location.pathname.startsWith('/datasets/') && effectiveSlug) {
      navigate(`/dataset/${encodeURIComponent(effectiveSlug)}${location.search}`, {
        replace: true,
      })
    }
  }, [location.pathname, location.search, effectiveSlug, navigate])

  useEffect(() => {
    if (initialDataset !== undefined) return
    let ignore = false
    getDatasetDetail(effectiveSlug, { forceReload: retryCount > 0 })
      .then((snapshot) => {
        if (!ignore) setResolved({ slug: effectiveSlug, retry: retryCount, snapshot, error: null })
      })
      .catch((err) => {
        if (!ignore) setResolved({
          slug: effectiveSlug, retry: retryCount, snapshot: null,
          error: err instanceof Error ? err.message : 'Failed to load dataset details.',
        })
      })
    return () => { ignore = true }
  }, [effectiveSlug, initialDataset, retryCount])

  const handleRetry = () => {
    if (effectiveSlug) setRetryRequest({ key: location.key, count: retryCount + 1 })
  }

  const handleCopyCitation = async (text: string) => {
    const success = await copyTextToClipboard(text)
    if (success) {
      setCopyCitationError(false)
      setCopiedCitation(true)
      setTimeout(() => setCopiedCitation(false), 2000)
    } else {
      setCopiedCitation(false)
      setCopyCitationError(true)
      setTimeout(() => setCopyCitationError(false), 2000)
    }
  }

  const handleDownloadCitation = (text: string, format: CitationFormat) => {
    if (!dataset || !text) return
    const extension = format === 'bibtex' ? 'bib' : 'txt'
    const filename = `${dataset.slug}.${extension}`
    downloadCitationFile(filename, text)
  }

  const handleCopyId = async (id: string) => {
    const success = await copyTextToClipboard(id)
    if (success) {
      setCopiedId(true)
      setTimeout(() => setCopiedId(false), 2000)
    }
  }

  const handleCopySlug = async (slug: string) => {
    const success = await copyTextToClipboard(slug)
    if (success) {
      setCopiedSlug(true)
      setTimeout(() => setCopiedSlug(false), 2000)
    }
  }

  if (loading) {
    return (
      <div role="status" className="flex-1 py-20 flex flex-col items-center justify-center text-center">
        <Loader2 className="w-8 h-8 text-indigo-600 animate-spin motion-reduce:animate-none mb-4" />
        <p className="text-sm font-medium text-slate-600 dark:text-slate-400">
          Loading dataset details...
        </p>
      </div>
    )
  }

  if (error) {
    return (
      <div className="flex-1 py-16 px-4 max-w-3xl mx-auto text-center">
        <div className="rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50/50 dark:bg-rose-950/20 p-6 text-center my-8">
          <AlertTriangle className="w-8 h-8 text-rose-500 mx-auto mb-2" />
          <h2 className="text-base font-bold text-slate-900 dark:text-white">
            Unable to Load Dataset
          </h2>
          <p className="text-sm text-rose-600 dark:text-rose-400 mt-1 max-w-md mx-auto">
            {error}
          </p>
          <div className="mt-4 flex items-center justify-center gap-3">
            <button
              type="button"
              onClick={handleRetry}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Retry</span>
            </button>
            <Link
              to="/explore"
              className="inline-flex min-h-[44px] items-center gap-2 px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-medium transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Return to Catalog</span>
            </Link>
          </div>
        </div>
      </div>
    )
  }

  if (!dataset) {
    return (
      <div className="flex-1 py-16 px-4 max-w-3xl mx-auto text-center">
        <div className="w-14 h-14 rounded-2xl bg-amber-100 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 flex items-center justify-center mx-auto mb-4">
          <HelpCircle className="w-7 h-7" />
        </div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
          Dataset Not Found
        </h1>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-400 max-w-md mx-auto">
          No dataset matching the identifier &ldquo;{effectiveSlug}&rdquo; was found in the OpenDatasets catalog.
        </p>
        <div className="mt-6">
          <Link
            to="/explore"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Return to Catalog</span>
          </Link>
        </div>
      </div>
    )
  }

  const renderVerificationBadge = (status: string) => {
    switch (status) {
      case 'verified':
        return (
          <span
            title="Metadata checked against cited documentation; underlying data has not been audited"
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800"
          >
            <ShieldCheck className="w-4 h-4 text-emerald-500" />
            Metadata checked
          </span>
        )
      case 'provisional':
        return (
          <span
            title="Metadata is provisional and pending full verification"
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-amber-50 text-amber-700 dark:bg-amber-950/70 dark:text-amber-300 border border-amber-200 dark:border-amber-800"
          >
            <AlertCircle className="w-4 h-4 text-amber-500" />
            Metadata review pending
          </span>
        )
      default:
        return (
          <span
            title="Metadata has not been verified"
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 border border-slate-200 dark:border-slate-700"
          >
            <HelpCircle className="w-4 h-4 text-slate-600 dark:text-slate-400" />
            Metadata not reviewed
          </span>
        )
    }
  }

  return (
    <div className="flex-1 py-8 md:py-12">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Breadcrumb Navigation */}
        <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400 mb-6">
          <Link to="/" className="hover:text-indigo-600 dark:hover:text-indigo-400">
            Home
          </Link>
          <span>/</span>
          <Link to="/explore" className="hover:text-indigo-600 dark:hover:text-indigo-400">
            Explore
          </Link>
          <span>/</span>
          <span aria-current="page" className="text-slate-800 dark:text-slate-200 font-medium truncate min-w-0 max-w-xs">
            {dataset.name}
          </span>
        </nav>

        {/* Header Block */}
        <div className="border-b border-slate-200 dark:border-slate-800 pb-8 mb-8">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-4">
            <div className="flex items-center gap-2 flex-wrap">
              {(dataset.modalities || []).map((mod) => (
                <span
                  key={mod}
                  className="px-2.5 py-1 rounded-md text-xs font-bold uppercase tracking-wider bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800"
                >
                  {mod}
                </span>
              ))}
            </div>
            {renderVerificationBadge(dataset.verification.status)}
          </div>

          <h1 className="text-2xl sm:text-4xl break-words font-extrabold text-slate-900 dark:text-white tracking-tight leading-tight">
            {dataset.name}
          </h1>

          <div className="mt-3 flex flex-wrap items-center gap-y-2 gap-x-6 text-sm text-slate-600 dark:text-slate-400">
            <div className="flex items-start min-w-0 break-words gap-1.5">
              <Building2 className="w-4 h-4 text-slate-600 dark:text-slate-400 shrink-0" />
              <span>
                {dataset.publisher.name} ({dataset.publisher.type})
              </span>
            </div>
            {dataset.dates?.published && (
              <div className="flex items-center gap-1.5">
                <Calendar className="w-4 h-4 text-slate-600 dark:text-slate-400 shrink-0" />
                <span>Published: {dataset.dates.published}</span>
              </div>
            )}
          </div>

          <dl className="mt-5 flex flex-wrap gap-x-6 gap-y-3 text-sm">
            <div className="min-w-0">
              <dt className="text-xs font-medium text-slate-600 dark:text-slate-400">License</dt>
              <dd className="font-semibold break-words text-slate-900 dark:text-white">{dataset.license.name || 'Unspecified'}</dd>
              <dd className="text-xs text-slate-600 dark:text-slate-400 capitalize">{(dataset.license.status || 'unknown').replace(/_/g, ' ')}</dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-slate-600 dark:text-slate-400">Commercial use</dt>
              <dd className="font-semibold text-slate-900 dark:text-white capitalize">{dataset.license.commercial_use || 'Unknown'}</dd>
            </div>
          </dl>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            {isValidHttpUrl(dataset.homepage_url) ? <a
              href={dataset.homepage_url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[44px] items-center gap-2 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold shadow-xs transition-colors"
            >
              <span>Official Website</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a> : <span className="text-sm text-slate-600 dark:text-slate-400">Official source URL unavailable</span>}
            {isValidHttpUrl(dataset.citation?.paper_url) && (
              <a
                href={dataset.citation?.paper_url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[44px] items-center gap-2 px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 text-sm font-medium transition-colors"
              >
                <BookOpen className="w-3.5 h-3.5 text-slate-600 dark:text-slate-400" />
                <span>Research Paper</span>
                <ExternalLink className="w-3.5 h-3.5 opacity-60" />
              </a>
            )}
          </div>
        </div>

        {/* Main Content Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] gap-6 break-words">
          {/* Left Column: Description & Citations */}
          <div className="min-w-0 space-y-6">
            {/* Description */}
            <section className="bg-white dark:bg-slate-900/60 p-4 sm:p-6 rounded-xl border border-slate-200 dark:border-slate-800">
              <h2 className="text-lg font-bold text-slate-900 dark:text-white mb-3">
                Dataset Overview
              </h2>
              <p className="text-slate-700 dark:text-slate-300 text-sm sm:text-base leading-relaxed whitespace-pre-line">
                {dataset.description}
              </p>

              {/* Tasks & Tags */}
              <div className="mt-6 pt-6 border-t border-slate-100 dark:border-slate-800/80">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-400 mb-2">
                  Supported Tasks & Tags
                </h3>
                <div className="flex flex-wrap gap-1.5">
                  {(dataset.tasks || []).map((task) => (
                    <span
                      key={task}
                      className="px-2.5 py-1 rounded text-xs font-medium bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800"
                    >
                      task: {task}
                    </span>
                  ))}
                  {(dataset.tags || []).map((tag) => (
                    <span
                      key={tag}
                      className="px-2.5 py-1 rounded text-xs bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300"
                    >
                      #{tag}
                    </span>
                  ))}
                </div>
              </div>
            </section>

            {/* Source References */}
            <section className="bg-white dark:bg-slate-900/60 p-4 sm:p-6 rounded-xl border border-slate-200 dark:border-slate-800">
              <h2 className="text-lg font-bold text-slate-900 dark:text-white mb-3">
                Source References
              </h2>
              <ul className="space-y-3">
                {(dataset.source_references || []).map((ref, idx) => (
                  <li
                    key={idx}
                    className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800 text-sm flex items-start justify-between gap-3"
                  >
                    <div className="min-w-0 w-full">
                      <div className="flex flex-wrap items-center gap-2">
                        {isValidHttpUrl(ref.url) ? <a href={ref.url} target="_blank" rel="noopener noreferrer" aria-label={`Open link to ${ref.title}`} className="inline-flex min-h-[44px] min-w-0 max-w-full items-center gap-1.5 font-semibold text-indigo-700 dark:text-indigo-300 hover:underline rounded-sm focus:outline-hidden focus-visible:ring-2 focus-visible:ring-indigo-500">
                          <span className="min-w-0 break-words">{ref.title}</span><ExternalLink className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        </a> : <span className="font-semibold text-slate-900 dark:text-white">{ref.title} (URL unavailable)</span>}
                        <span className="text-[10px] px-1.5 py-0.5 rounded uppercase font-bold bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300">
                          {ref.type.replace(/_/g, ' ')}
                        </span>
                      </div>
                      {ref.notes && (
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                          {ref.notes}
                        </p>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
              {(!dataset.source_references || dataset.source_references.length === 0) && <p className="text-sm text-slate-600 dark:text-slate-400">No source references documented in this record.</p>}
            </section>

            {/* Academic Citation Multi-Format */}
            {(() => {
              const activeCitation = dataset ? formatCitation(dataset, citationFormat) : null
              return (
                <section className="bg-white dark:bg-slate-900/60 p-4 sm:p-6 rounded-xl border border-slate-200 dark:border-slate-800">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
                    <h2 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
                      <FileText className="w-5 h-5 text-indigo-500" />
                      <span>Academic Citation</span>
                    </h2>

                    {/* Format Selector Tabs */}
                    <div
                      role="group"
                      aria-label="Citation format"
                      className="inline-flex flex-wrap max-w-full p-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs font-medium self-start sm:self-auto"
                    >
                      {(['bibtex', 'apa', 'ieee'] as const).map((fmt) => {
                        const label = fmt === 'bibtex' ? 'BibTeX' : fmt === 'apa' ? 'APA 7th' : 'IEEE'
                        const isActive = citationFormat === fmt
                        return (
                          <button
                            key={fmt}
                            aria-pressed={isActive}
                            type="button"
                            onClick={() => {
                              setCitationFormat(fmt)
                              setCopiedCitation(false)
                              setCopyCitationError(false)
                            }}
                            className={`px-3 min-h-[40px] py-1 rounded-md transition-colors cursor-pointer focus:outline-hidden focus-visible:ring-2 focus-visible:ring-indigo-500 ${
                              isActive
                                ? 'bg-white dark:bg-slate-700 text-indigo-600 dark:text-indigo-400 font-semibold shadow-xs'
                                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                            }`}
                          >
                            {label}
                          </button>
                        )
                      })}
                    </div>
                  </div>

                  {activeCitation?.warning && (
                    <div className="mb-4 p-3.5 rounded-lg border border-amber-200 dark:border-amber-900/50 bg-amber-50/60 dark:bg-amber-950/20 text-xs text-amber-800 dark:text-amber-300 flex items-start gap-2.5">
                      <AlertCircle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                      <p className="leading-relaxed">{activeCitation.warning}</p>
                    </div>
                  )}

                  {activeCitation?.citationText && (
                    <>
                      {citationFormat === 'bibtex' ? (
                        <pre tabIndex={0} aria-label="BibTeX citation" className="p-4 rounded-lg bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-200 font-mono text-xs overflow-x-auto leading-relaxed border border-slate-200 dark:border-slate-800">
                          {activeCitation.citationText}
                        </pre>
                      ) : (
                        <div className="p-4 rounded-lg bg-slate-50 dark:bg-slate-950/80 text-slate-800 dark:text-slate-200 font-serif text-xs sm:text-sm leading-relaxed border border-slate-200 dark:border-slate-800 select-all">
                          {activeCitation.citationText}
                        </div>
                      )}

                      <p role="status" className="sr-only">{copiedCitation ? 'Citation copied' : copyCitationError ? 'Could not copy citation' : ''}</p>
                      <div className="mt-4 flex flex-wrap items-center justify-end gap-2.5">
                        <button
                          type="button"
                          onClick={() => handleCopyCitation(activeCitation.citationText || '')}
                          aria-label={copiedCitation ? 'Copied!' : copyCitationError ? 'Copy Failed' : `Copy Citation (${citationFormat.toUpperCase()})`}
                          className="inline-flex items-center gap-1.5 min-h-[44px] px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 transition-colors cursor-pointer focus:outline-hidden focus-visible:ring-2 focus-visible:ring-indigo-500"
                        >
                          {copiedCitation ? (
                            <>
                              <Check className="w-3.5 h-3.5 text-emerald-500" />
                              <span>Copied!</span>
                            </>
                          ) : copyCitationError ? (
                            <>
                              <AlertCircle className="w-3.5 h-3.5 text-rose-500" />
                              <span>Copy Failed</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-3.5 h-3.5 text-slate-500" />
                              <span>Copy Citation</span>
                            </>
                          )}
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            handleDownloadCitation(activeCitation.citationText || '', citationFormat)
                          }
                          aria-label={`Download (.${citationFormat === 'bibtex' ? 'bib' : 'txt'}) ${citationFormat.toUpperCase()} citation file`}
                          className="inline-flex items-center gap-1.5 min-h-[44px] px-3 py-1.5 rounded-lg text-xs font-semibold border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 transition-colors cursor-pointer focus:outline-hidden focus-visible:ring-2 focus-visible:ring-indigo-500"
                        >
                          <Download className="w-3.5 h-3.5 text-slate-500" />
                          <span>{`Download (.${citationFormat === 'bibtex' ? 'bib' : 'txt'})`}</span>
                        </button>
                      </div>
                    </>
                  )}
                </section>
              )
            })()}

            {supportsAuditGuidance(dataset) && (
              <VisionAuditGuidance key={dataset.id} record={dataset} version={current?.snapshot?.version ?? CATALOG_VERSION} />
            )}

            {/* Research Metadata & Provenance Details (Task 25) */}
            <details
              open
              className="group bg-white dark:bg-slate-900/60 p-4 sm:p-6 rounded-xl border border-slate-200 dark:border-slate-800 transition-colors"
            >
              <summary className="font-bold text-lg text-slate-900 dark:text-white cursor-pointer select-none flex items-center justify-between gap-2 list-none rounded-sm focus:outline-hidden focus-visible:ring-2 focus-visible:ring-indigo-500">
                <span className="flex items-center gap-2">
                  <BookOpen className="w-5 h-5 text-indigo-500" />
                  <span>Research &amp; Provenance Details</span>
                </span>
                <span className="text-xs font-normal text-slate-600 dark:text-slate-400 group-open:hidden">Show details</span>
                <span className="text-xs font-normal text-slate-600 dark:text-slate-400 hidden group-open:inline">Hide details</span>
              </summary>

              <div className="mt-5 pt-4 border-t border-slate-100 dark:border-slate-800/80 space-y-5 text-sm">
                {/* 1. Intended Use & Scope */}
                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400 mb-2">
                    Intended Use &amp; Domain Scope
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800">
                      <span className="text-slate-600 dark:text-slate-400 font-medium block mb-1">Supported ML Tasks</span>
                      <p className="text-slate-800 dark:text-slate-200 font-medium">
                        {dataset.tasks && dataset.tasks.length > 0 ? (
                          dataset.tasks.join(', ')
                        ) : (
                          <span className="text-slate-600 dark:text-slate-400 italic">Not documented</span>
                        )}
                      </p>
                    </div>

                    <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800">
                      <span className="text-slate-600 dark:text-slate-400 font-medium block mb-1">Data Modalities</span>
                      <p className="text-slate-800 dark:text-slate-200 font-medium capitalize">
                        {dataset.modalities && dataset.modalities.length > 0 ? (
                          dataset.modalities.join(', ')
                        ) : (
                          <span className="text-slate-600 dark:text-slate-400 italic">Not documented</span>
                        )}
                      </p>
                    </div>

                    <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800">
                      <span className="text-slate-600 dark:text-slate-400 font-medium block mb-1">Geographic Coverage</span>
                      <p className="text-slate-800 dark:text-slate-200">
                        {dataset.geographic_coverage && dataset.geographic_coverage.length > 0 ? (
                          dataset.geographic_coverage.join(', ')
                        ) : (
                          <span className="text-slate-600 dark:text-slate-400 italic">Not documented in this record</span>
                        )}
                      </p>
                    </div>

                    <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800">
                      <span className="text-slate-600 dark:text-slate-400 font-medium block mb-1">Linguistic Representation</span>
                      <p className="text-slate-800 dark:text-slate-200">
                        {dataset.languages && dataset.languages.length > 0 ? (
                          dataset.languages.join(', ')
                        ) : (
                          <span className="text-slate-600 dark:text-slate-400 italic">Not documented</span>
                        )}
                      </p>
                    </div>
                  </div>
                </div>

                {/* 2. Access Requirements & Restrictions */}
                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400 mb-2">
                    Access Requirements &amp; Known Restrictions
                  </h3>
                  <div className="space-y-2 text-xs">
                    <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800 space-y-2">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                        <span className="text-slate-600 dark:text-slate-400 font-medium">Commercial Usability:</span>
                        <span className="font-semibold">
                          {dataset.license.commercial_use === 'allowed' ? (
                            <span className="text-emerald-700 dark:text-emerald-400">
                              Permitted under declared terms
                            </span>
                          ) : dataset.license.commercial_use === 'forbidden' ? (
                            <span className="text-rose-600 dark:text-rose-400">
                              Commercial use not permitted under declared terms
                            </span>
                          ) : (
                            <span className="text-slate-600 dark:text-slate-400 italic">Not documented in this record</span>
                          )}
                        </span>
                      </div>

                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                        <span className="text-slate-600 dark:text-slate-400 font-medium">Access Authorization:</span>
                        <span className="text-slate-700 dark:text-slate-300">
                          Access requirements are not independently verified. Check the publisher’s access instructions.
                        </span>
                      </div>

                      {dataset.license.notes && (
                        <div className="pt-2 border-t border-slate-200/60 dark:border-slate-700/60 text-slate-600 dark:text-slate-300 leading-relaxed">
                          <span className="font-medium text-slate-700 dark:text-slate-200">Documented Terms: </span>
                          {dataset.license.notes}
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* 3. Provenance & Curation Context */}
                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400 mb-2">
                    Provenance &amp; Methodology
                  </h3>
                  <div className="space-y-2 text-xs">
                    <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800 space-y-2">
                      <div>
                        <span className="text-slate-600 dark:text-slate-400 font-medium block mb-0.5">Collection Methodology</span>
                        <p className="text-slate-700 dark:text-slate-300 leading-relaxed">
                          {dataset.provenance?.collection_method || (
                            <span className="text-slate-600 dark:text-slate-400 italic">
                              Collection methodology is not documented in this record.
                            </span>
                          )}
                        </p>
                      </div>

                      {dataset.provenance?.curation_notes && (
                        <div className="pt-2 border-t border-slate-200/60 dark:border-slate-700/60">
                          <span className="text-slate-600 dark:text-slate-400 font-medium block mb-0.5">Curation &amp; Annotation</span>
                          <p className="text-slate-700 dark:text-slate-300 leading-relaxed">
                            {dataset.provenance.curation_notes}
                          </p>
                        </div>
                      )}

                      {dataset.provenance?.data_sources && dataset.provenance.data_sources.length > 0 && (
                        <div className="pt-2 border-t border-slate-200/60 dark:border-slate-700/60">
                          <span className="text-slate-600 dark:text-slate-400 font-medium block mb-0.5">Underlying Data Sources</span>
                          <p className="text-slate-700 dark:text-slate-300">
                            {dataset.provenance.data_sources.join(', ')}
                          </p>
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* 4. Versioning & Audit Timeline */}
                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400 mb-2">
                    Version &amp; Audit Timeline
                  </h3>
                  <div className="grid grid-cols-2 xl:grid-cols-4 gap-2 text-xs">
                    <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800">
                      <span className="text-slate-600 dark:text-slate-400 block mb-0.5">Published</span>
                      <span className="font-semibold text-slate-900 dark:text-white">
                        {dataset.dates?.published || <span className="text-slate-600 dark:text-slate-400 font-normal italic">Unspecified</span>}
                      </span>
                    </div>

                    <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800">
                      <span className="text-slate-600 dark:text-slate-400 block mb-0.5">Last Updated</span>
                      <span className="font-semibold text-slate-900 dark:text-white">
                        {dataset.dates?.last_updated || <span className="text-slate-600 dark:text-slate-400 font-normal italic">Unspecified</span>}
                      </span>
                    </div>

                    <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800">
                      <span className="text-slate-600 dark:text-slate-400 block mb-0.5">Audit Status</span>
                      <span className={`font-semibold capitalize ${dataset.verification.status === 'verified' ? 'text-emerald-700 dark:text-emerald-400' : 'text-slate-700 dark:text-slate-300'}`}>
                        {dataset.verification.status}
                      </span>
                    </div>

                    <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800">
                      <span className="text-slate-600 dark:text-slate-400 block mb-0.5">Schema Version</span>
                      <span className="font-semibold text-slate-700 dark:text-slate-300">
                        v{dataset.schema_version}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </details>

            {/* Collapsible Technical Metadata */}
            <details className="group bg-white dark:bg-slate-900/60 rounded-xl border border-slate-200 dark:border-slate-800 p-4 text-sm transition-colors">
              <summary className="font-semibold text-slate-700 dark:text-slate-300 cursor-pointer select-none flex items-center justify-between gap-2 list-none rounded-sm focus:outline-hidden focus-visible:ring-2 focus-visible:ring-indigo-500">
                <span className="flex items-center gap-2">
                  <Terminal className="w-4 h-4 text-slate-600 dark:text-slate-400" />
                  <span>Technical Metadata</span>
                </span>
                <span className="text-2xs text-slate-600 dark:text-slate-400 group-open:hidden">Show details</span>
                <span className="text-2xs text-slate-600 dark:text-slate-400 hidden group-open:inline">Hide details</span>
              </summary>
              <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-800/80 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="flex flex-wrap min-w-0 items-center gap-2">
                    <span className="text-slate-600 dark:text-slate-400 font-medium">Dataset ID:</span>
                    <code className="font-mono min-w-0 break-all text-slate-800 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded">
                      {dataset.id}
                    </code>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCopyId(dataset.id)}
                    aria-label="Copy dataset ID"
                    className="inline-flex items-center gap-1.5 px-2.5 min-h-[44px] py-1 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer self-start sm:self-auto focus:outline-hidden focus-visible:ring-2 focus-visible:ring-indigo-500"
                  >
                    {copiedId ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-500" />
                        <span className="text-emerald-700 dark:text-emerald-400 font-medium">Copied ID!</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5 text-slate-600 dark:text-slate-400" />
                        <span>Copy ID</span>
                      </>
                    )}
                  </button>
                </div>

                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="flex flex-wrap min-w-0 items-center gap-2">
                    <span className="text-slate-600 dark:text-slate-400 font-medium">URL Slug:</span>
                    <code className="font-mono min-w-0 break-all text-slate-800 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded">
                      {dataset.slug}
                    </code>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCopySlug(dataset.slug)}
                    aria-label="Copy URL slug"
                    className="inline-flex items-center gap-1.5 px-2.5 min-h-[44px] py-1 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer self-start sm:self-auto focus:outline-hidden focus-visible:ring-2 focus-visible:ring-indigo-500"
                  >
                    {copiedSlug ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-500" />
                        <span className="text-emerald-700 dark:text-emerald-400 font-medium">Copied Slug!</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5 text-slate-600 dark:text-slate-400" />
                        <span>Copy Slug</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </details>
          </div>

          {/* Right Column: Key Specifications & Legal Metadata */}
          <div className="min-w-0 space-y-6">
            {/* Legal & Licensing Info */}
            <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60">
              <h2 className="text-sm font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400 mb-4 flex items-center gap-2">
                <Scale className="w-4 h-4 text-indigo-500" />
                <span>Licensing & Permissions</span>
              </h2>
              <div className="space-y-3 text-sm">
                <div>
                  <span className="text-xs text-slate-600 dark:text-slate-400">License Name</span>
                  <p className="font-semibold text-slate-900 dark:text-white">
                    {dataset.license.name || 'Unspecified License'}
                  </p>
                </div>

                <div>
                  <span className="text-xs text-slate-600 dark:text-slate-400">License Status</span>
                  <p className="font-medium text-slate-700 dark:text-slate-300 capitalize">
                    {(dataset.license.status || 'unknown').replace(/_/g, ' ')}
                  </p>
                </div>

                <div>
                  <span className="text-xs text-slate-600 dark:text-slate-400">Commercial Usage</span>
                  <p className="font-medium text-slate-700 dark:text-slate-300 capitalize">
                    {dataset.license.commercial_use
                      ? dataset.license.commercial_use.replace(/_/g, ' ')
                      : 'Unknown'}
                  </p>
                </div>

                {dataset.license.notes ? (
                  <div className="pt-2 border-t border-slate-100 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                    {dataset.license.notes}
                  </div>
                ) : (dataset.license.status === 'unspecified_by_source' ||
                     dataset.license.status === 'unknown') ? (
                  <div className="pt-2 border-t border-slate-100 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400 leading-relaxed italic">
                    A standardized license is not verified in this catalog record. Review the publisher’s terms before use.
                  </div>
                ) : null}

                {isValidHttpUrl(dataset.license.url) && (
                  <div className="pt-2">
                    <a
                      href={dataset.license.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline"
                    >
                      <span>Review license / access source</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                )}
              </div>
            </div>

            {/* Dataset Statistics */}
            <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60">
              <h2 className="text-sm font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400 mb-4 flex items-center gap-2">
                <BarChart3 className="w-4 h-4 text-indigo-500" />
                <span>Dataset Specifications</span>
              </h2>

              <div className="space-y-4 text-sm">
                {/* Sample count */}
                <div>
                  <span className="text-xs text-slate-600 dark:text-slate-400">Sample Count {dataset.sample_count?.status === 'estimated' ? '(estimated)' : dataset.sample_count?.status === 'unknown' ? '(unverified)' : ''}</span>
                  {dataset.sample_count && typeof dataset.sample_count.total === 'number' && Number.isFinite(dataset.sample_count.total) ? (
                    <div>
                      <p className="text-xl font-extrabold text-slate-900 dark:text-white">
                        {dataset.sample_count.total.toLocaleString()}{' '}
                        <span className="text-xs font-normal text-slate-500">
                          {dataset.sample_count.unit || 'unit unspecified'}
                        </span>
                      </p>
                    </div>
                  ) : (
                    <p className="text-xs text-slate-600 dark:text-slate-400 italic">Unspecified</p>
                  )}
                </div>

                {/* Dataset Splits */}
                {dataset.sample_count?.splits && Object.keys(dataset.sample_count.splits).length > 0 && (
                  <div className="pt-3 border-t border-slate-100 dark:border-slate-800">
                    <span className="text-xs font-semibold text-slate-600 dark:text-slate-400 block mb-1.5">Dataset Splits</span>
                    <div className="flex flex-wrap gap-2 text-xs text-slate-600 dark:text-slate-400">
                      {Object.entries(dataset.sample_count.splits).map(([split, count]) => (
                        <span key={split} className="bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded">
                          <span className="font-medium text-slate-700 dark:text-slate-300">{`${split}:`}</span>{' '}
                          {count !== undefined && count !== null ? (
                            <span>{count.toLocaleString()} {dataset.sample_count?.unit ? <span className="text-2xs text-slate-600 dark:text-slate-400">{dataset.sample_count.unit}</span> : null}</span>
                          ) : (
                            <span className="italic text-slate-600 dark:text-slate-400">Unspecified</span>
                          )}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {/* Quantitative Breakdown */}
                {(() => {
                  const breakdowns = getDatasetBreakdowns(dataset);
                  if (!breakdowns || breakdowns.length === 0) return null;
                  return (
                    <div className="pt-3 border-t border-slate-100 dark:border-slate-800">
                      <span className="text-xs font-semibold text-slate-600 dark:text-slate-400 block mb-1.5">Quantitative Breakdown</span>
                      <div className="space-y-1.5">
                        {breakdowns.map((item, idx) => (
                          <div key={idx} className="flex flex-wrap items-center justify-between gap-1 text-xs px-2 py-1 rounded bg-slate-50 dark:bg-slate-800/60 border border-slate-200/60 dark:border-slate-700/60">
                            <span className="text-slate-600 dark:text-slate-400 capitalize">{item.label}</span>
                            <span className="font-semibold text-slate-900 dark:text-white font-mono">
                              {item.value !== undefined && item.value !== null ? item.value.toLocaleString() : 'Unspecified'}{' '}
                              {item.unit && <span className="text-2xs font-normal text-slate-500 ml-0.5">{item.unit}</span>}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })()}

                {/* Size */}
                <div className="pt-3 border-t border-slate-100 dark:border-slate-800">
                  <div className="flex items-center gap-1.5 mb-1">
                    <HardDrive className="w-3.5 h-3.5 text-slate-600 dark:text-slate-400" />
                    <span className="text-xs text-slate-600 dark:text-slate-400">Dataset Size</span>
                  </div>
                  {typeof dataset.size?.amount === 'number' && Number.isFinite(dataset.size.amount) ? (
                    <div>
                      <p className="text-base font-bold text-slate-900 dark:text-white">
                        {dataset.size.amount} {dataset.size.unit || 'unit unspecified'} {dataset.size.status === 'estimated' ? '(estimated)' : dataset.size.status === 'unknown' ? '(unverified)' : ''}
                      </p>

                    </div>
                  ) : (
                    <p className="text-xs text-slate-600 dark:text-slate-400 italic">Unspecified</p>
                  )}
                  {dataset.size?.file_formats && dataset.size.file_formats.length > 0 && (
                    <p className="text-xs text-slate-600 dark:text-slate-400">{`Formats: ${dataset.size.file_formats.join(', ')}`}</p>
                  )}
                  {dataset.size?.notes && <p className="mt-2 text-xs text-slate-500 leading-relaxed">{dataset.size.notes}</p>}
                </div>
              </div>
            </div>

            {/* Verification Audit Trail */}
            <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60">
              <h2 className="text-sm font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400 mb-3 flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-emerald-500" />
                <span>Metadata Audit</span>
              </h2>
              <div className="space-y-2 text-xs text-slate-600 dark:text-slate-400">
                <p>
                  <span className="font-semibold text-slate-700 dark:text-slate-300">Status:</span>{' '}
                  <span>{dataset.verification.status === 'verified' ? 'Metadata checked' : dataset.verification.status === 'provisional' ? 'Review pending' : 'Not reviewed'}</span>
                </p>
                {dataset.verification.verified_by && (
                  <p>
                    <span className="font-semibold text-slate-700 dark:text-slate-300">Reviewed By:</span>{' '}
                    {dataset.verification.verified_by}
                  </p>
                )}
                {dataset.verification.verified_date && (
                  <p>
                    <span className="font-semibold text-slate-700 dark:text-slate-300">Date:</span>{' '}
                    {dataset.verification.verified_date}
                  </p>
                )}
                {dataset.verification.notes && (
                  <p className="text-slate-500 mt-2 leading-relaxed">
                    {dataset.verification.notes}
                  </p>
                )}
              </div>
            </div>

            {/* Quality & Legal Disclaimer Notice */}
            <div className="p-4 rounded-xl border border-indigo-100 dark:border-indigo-950/60 bg-indigo-50/50 dark:bg-indigo-950/20 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              <div className="flex items-center gap-1.5 font-semibold text-indigo-700 dark:text-indigo-300 mb-1">
                <Info className="w-4 h-4 shrink-0" />
                <span>OpenDatasets Disclaimer</span>
              </div>
              <p>
                Metadata checks refer to cited documentation. Automated validation checks schema, URL syntax, and catalog consistency offline; it does not test live source availability or inspect underlying data quality, labels, bias, or suitability. Access and reuse depend on each publisher’s terms.
              </p>
            </div>
          </div>
        </div>

        {/* Curated evidence is separate from similarity recommendations. */}
        {getDatasetRelationships(dataset.id).length > 0 && (
          <section aria-labelledby="dataset-relationships-heading" className="mt-8">
            <h2 id="dataset-relationships-heading" className="text-lg font-bold text-slate-900 dark:text-white">
              Documented Dataset Relationships
            </h2>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              Curated from cited documentation; check overlap before combining datasets.
            </p>
            <ul className="mt-3 grid gap-3 sm:grid-cols-2">
              {getDatasetRelationships(dataset.id).map((relationship) => (
                <li key={relationship.relatedId + relationship.kind} className="p-3 rounded-xl border border-slate-200 dark:border-slate-800">
                  <span className="text-xs font-semibold text-indigo-700 dark:text-indigo-300">{relationshipLabel(relationship)}</span>
                  <Link to={`/dataset/${encodeURIComponent(relationship.relatedSlug)}`} className="block font-semibold text-sm text-slate-900 dark:text-white hover:underline mt-1">
                    {relationship.relatedName}
                  </Link>
                  <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">{relationship.description}</p>
                  <div className="mt-2 text-xs space-y-1">
                    {relationship.evidence.filter(source => isValidHttpUrl(source.url)).map(source => (
                      <a key={source.url} href={source.url} target="_blank" rel="noopener noreferrer" className="block text-indigo-700 dark:text-indigo-300 underline break-words">
                        Source: {source.title}
                      </a>
                    ))}
                  </div>
                </li>
              ))}
            </ul>
          </section>
        )}

        {/* Related Datasets Section */}
        <section
          aria-labelledby="related-datasets-heading"
          className="mt-12 pt-8 border-t border-slate-200 dark:border-slate-800"
        >
          <div className="mb-6">
            <h2
              id="related-datasets-heading"
              className="text-2xl font-bold text-slate-900 dark:text-white"
            >
              Related Datasets
            </h2>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              Explore datasets matched by catalog metadata. Name patterns are heuristic clues, not proof of a shared dataset family or suitability.
            </p>
          </div>

          {relatedDatasets.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {relatedDatasets.map((related) => {
                const { reasons } = computeRelatednessScore(dataset, related)
                return (
                  <div key={related.id} className="flex flex-col gap-2 min-w-0">
                    <DatasetCard dataset={related} />
                    {reasons.length > 0 && (
                      <div className="px-2 text-xs text-slate-600 dark:text-slate-400 break-words">
                        <p className="font-semibold">Why recommended</p>
                        <ul className="mt-1 space-y-1 list-disc list-inside">
                          {reasons.map(reason => <li key={reason}>{reason}</li>)}
                        </ul>
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          ) : (
            <div className="p-8 rounded-xl border border-dashed border-slate-300 dark:border-slate-800 text-center bg-slate-50/50 dark:bg-slate-900/30">
              <p className="text-sm text-slate-500 dark:text-slate-400">
                No sufficiently related datasets found in the catalog at this time.
              </p>
            </div>
          )}
        </section>
      </div>
    </div>
  )
}
