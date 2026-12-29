import React, { useState, useEffect, useRef } from 'react'
import { Link } from 'react-router-dom'
import {
  ShieldCheck,
  AlertCircle,
  HelpCircle,
  ArrowRight,
  Building2,
  Scale,
  Check,
  GitCompareArrows,
  Bookmark,
} from 'lucide-react'
import type { DatasetMetadata } from '../types/dataset'

export interface DatasetCardProps {
  dataset: DatasetMetadata
  animateOnScroll?: boolean
  isSelected?: boolean
  onToggleSelect?: (slug: string) => void
  isSelectionDisabled?: boolean
  isBookmarked?: boolean
  onToggleBookmark?: (slug: string) => void
  shortlistSelected?: boolean
  onToggleShortlist?: (slug: string) => void
}

export const DatasetCard: React.FC<DatasetCardProps> = ({
  dataset,
  animateOnScroll = true,
  isSelected = false,
  onToggleSelect,
  isSelectionDisabled = false,
  isBookmarked = false,
  onToggleBookmark,
  shortlistSelected = false,
  onToggleShortlist,
}) => {
  // Initialize visibility state: if animateOnScroll is disabled, in non-browser/SSR
  // environments, or if reduced-motion is requested, render immediately visible.
  const [isVisible, setIsVisible] = useState(() => {
    if (!animateOnScroll) return true
    if (typeof window === 'undefined' || typeof IntersectionObserver === 'undefined') {
      return true
    }
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      return true
    }
    return false
  })

  const cardRef = useRef<HTMLElement>(null)

  useEffect(() => {
    if (isVisible || !animateOnScroll) return
    if (typeof IntersectionObserver === 'undefined') return

    const node = cardRef.current
    if (!node) return

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setIsVisible(true)
            observer.unobserve(entry.target)
          }
        }
      },
      {
        rootMargin: '40px 0px',
        threshold: 0.05,
      },
    )

    observer.observe(node)

    return () => {
      observer.disconnect()
    }
  }, [isVisible, animateOnScroll])

  if (!dataset || !dataset.id || !dataset.slug) {
    return null
  }

  const renderVerificationBadge = (status?: string) => {
    switch (status) {
      case 'verified':
        return (
          <span
            title="Metadata checked against cited documentation; underlying data has not been audited"
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800"
          >
            <ShieldCheck className="w-3 h-3 text-emerald-500" />
            Metadata checked
          </span>
        )
      case 'provisional':
        return (
          <span
            title="Metadata is provisional and pending review"
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300 border border-amber-200 dark:border-amber-800"
          >
            <AlertCircle className="w-3 h-3 text-amber-500" />
            Review pending
          </span>
        )
      default:
        return (
          <span
            title="Metadata has not been verified"
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 border border-slate-200 dark:border-slate-700"
          >
            <HelpCircle className="w-3 h-3 text-slate-400" />
            Not reviewed
          </span>
        )
    }
  }

  const renderLicenseBadge = (license?: DatasetMetadata['license']) => {
    if (!license) {
      return (
        <span
          title="License unspecified"
          className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-medium border bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 border-slate-200 dark:border-slate-700"
        >
          <Scale className="w-3 h-3 shrink-0 opacity-70" />
          <span className="break-words">License unspecified</span>
        </span>
      )
    }

    const isVerifiedOpen = license.status === 'verified_open'
    const isUnspecifiedOrUnknown =
      license.status === 'unspecified_by_source' || license.status === 'unknown'
    const declaredName = license.spdx_id || license.name
    const statusLabel = license.status === 'unspecified_by_source' ? 'License unspecified' : 'License unknown'
    const badgeLabel = isUnspecifiedOrUnknown
      ? [statusLabel, declaredName && !/^(unknown|unspecified)$/i.test(declaredName) ? declaredName : null].filter(Boolean).join(' · ')
      : declaredName || 'Unknown license'

    return (
      <span
        title={[declaredName, license.notes].filter(Boolean).join(' — ') || badgeLabel}
        className={`inline-flex max-w-full items-center gap-1 px-2 py-0.5 rounded text-xs font-medium border ${
          isVerifiedOpen
            ? 'bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300 border-blue-200 dark:border-blue-800'
            : isUnspecifiedOrUnknown
              ? 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 border-slate-200 dark:border-slate-700'
              : 'bg-purple-50 text-purple-700 dark:bg-purple-950/60 dark:text-purple-300 border-purple-200 dark:border-purple-800'
        }`}
      >
        <Scale className="w-3 h-3 shrink-0 opacity-70" />
        <span className="min-w-0 break-words">{badgeLabel}</span>
      </span>
    )
  }

  const modalities = Array.isArray(dataset.modalities) ? dataset.modalities : []
  const tasks = Array.isArray(dataset.tasks) ? dataset.tasks : []
  const tags = Array.isArray(dataset.tags) ? dataset.tags : []
  const publisherName = dataset.publisher?.name || 'Unknown Publisher'
  const verificationStatus = dataset.verification?.status || 'unverified'

  return (
    <article
      ref={cardRef}
      onFocusCapture={() => setIsVisible(true)}
      data-testid={`dataset-card-${dataset.id}`}
      data-revealed={isVisible ? 'true' : 'false'}
      className={`group relative min-w-0 flex flex-col justify-between p-4 sm:p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60 hover:border-indigo-400 dark:hover:border-indigo-600 transition-all duration-300 ease-out hover:-translate-y-0.5 hover:shadow-md motion-reduce:transition-none motion-reduce:transform-none motion-reduce:opacity-100 ${
        isSelected ? 'ring-2 ring-indigo-500/30 border-indigo-500 dark:border-indigo-500' : ''
      } ${
        isVisible
          ? 'opacity-100 translate-y-0'
          : 'opacity-0 translate-y-2.5'
      }`}
    >
      {/* Top-Right Fixed Bookmark Action */}
      {onToggleBookmark && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation()
            e.preventDefault()
            onToggleBookmark(dataset.slug)
          }}
          aria-label={
            isBookmarked
              ? `Remove ${dataset.name} from bookmarks`
              : `Bookmark ${dataset.name}`
          }
          aria-pressed={isBookmarked}
          title={isBookmarked ? 'Saved to bookmarks' : 'Save dataset'}
          className={`absolute top-3 right-3 z-10 flex items-center justify-center w-11 h-11 rounded-lg transition-colors cursor-pointer focus:outline-hidden focus-visible:ring-2 focus-visible:ring-amber-500/70 ${
            isBookmarked
              ? 'text-amber-500 dark:text-amber-400 hover:text-amber-600 dark:hover:text-amber-300'
              : 'text-slate-600 hover:text-amber-500 dark:text-slate-400 dark:hover:text-amber-400 hover:bg-slate-100/50 dark:hover:bg-slate-800/50'
          }`}
        >
          <Bookmark
            className={`w-4 h-4 transition-colors ${
              isBookmarked
                ? 'fill-amber-500 text-amber-500 dark:fill-amber-400 dark:text-amber-400'
                : ''
            }`}
          />
        </button>
      )}

      <div>
        {/* Title first; reserve space for the independent bookmark control. */}
        <h3 className={`text-lg font-bold leading-snug break-words text-slate-900 dark:text-white group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors ${onToggleBookmark ? 'pr-12' : ''}`}>
          <Link to={`/dataset/${dataset.slug}`} className="rounded-sm focus:outline-hidden focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:underline">
            {dataset.name}
          </Link>
        </h3>

        <div className={`flex items-start gap-1.5 text-xs text-slate-600 dark:text-slate-400 mt-2 mb-4 ${onToggleBookmark ? 'pr-12' : ''}`}>
          <Building2 className="w-3.5 h-3.5 shrink-0 mt-0.5" />
          <span className="min-w-0 break-words">{publisherName}</span>
        </div>

        {/* Keep license/review status separate from modality tags. */}
        <div className="flex items-start gap-1.5 flex-wrap mb-2">
          {renderVerificationBadge(verificationStatus)}
          {renderLicenseBadge(dataset.license)}
        </div>
        <div className="flex items-center gap-1.5 flex-wrap mb-3">
          {modalities.map((modality) => (
            <span
              key={modality}
              className="max-w-full break-words px-2 py-0.5 rounded text-xs font-semibold uppercase tracking-wider bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800"
            >
              {modality}
            </span>
          ))}
        </div>

        {/* Short Description */}
        <p className="text-sm text-slate-600 dark:text-slate-300 line-clamp-3 break-words leading-relaxed mb-4">
          {dataset.description}
        </p>

        {/* Tasks and Tags */}
        <div className="flex flex-wrap gap-1.5 mb-5">
          {tasks.map((task) => (
            <span
              key={task}
              className="max-w-full break-words px-2 py-0.5 rounded text-xs bg-slate-100 text-slate-700 dark:bg-slate-800/80 dark:text-slate-300"
            >
              #{task}
            </span>
          ))}
          {tags.slice(0, 3).map((tag) => (
            <span
              key={tag}
              className="max-w-full break-words px-2 py-0.5 rounded text-xs bg-slate-50 text-slate-600 dark:bg-slate-800/40 dark:text-slate-400 border border-slate-200 dark:border-slate-800"
            >
              {tag}
            </span>
          ))}
        </div>
      </div>

      {/* Card Action Link */}
      <div className="pt-4 border-t border-slate-100 dark:border-slate-800/80 flex flex-wrap items-center justify-between gap-x-2 gap-y-1 text-xs mt-auto min-h-[44px]">
        <div>
          {onToggleSelect && (
            <button
              type="button"
              onClick={() => onToggleSelect(dataset.slug)}
              disabled={Boolean(isSelectionDisabled && !isSelected)}
              aria-pressed={isSelected}
              aria-label={
                isSelected
                  ? `Remove ${dataset.name} from comparison`
                  : `Add ${dataset.name} to comparison`
              }
              title={
                isSelectionDisabled && !isSelected
                  ? 'Maximum of 3 datasets can be compared'
                  : isSelected
                    ? `Remove ${dataset.name} from comparison`
                    : `Add ${dataset.name} to comparison`
              }
              className={`inline-flex items-center gap-1.5 min-h-[44px] font-semibold text-xs transition-colors rounded-sm focus:outline-hidden focus-visible:ring-2 focus-visible:ring-indigo-500 ${
                isSelected
                  ? 'text-indigo-600 dark:text-indigo-400 hover:text-indigo-700 dark:hover:text-indigo-300 cursor-pointer'
                  : isSelectionDisabled
                    ? 'text-slate-400 dark:text-slate-600 cursor-not-allowed opacity-50'
                    : 'text-slate-500 hover:text-indigo-600 dark:text-slate-400 dark:hover:text-indigo-400 cursor-pointer'
              }`}
            >
              {isSelected ? (
                <>
                  <Check className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
                  <span>Selected</span>
                </>
              ) : (
                <>
                  <GitCompareArrows className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500 group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors" />
                  <span>Compare</span>
                </>
              )}
            </button>
          )}
        </div>
        {onToggleShortlist && (
          <button type="button" aria-pressed={shortlistSelected}
            aria-label={`${shortlistSelected ? 'Remove' : 'Add'} ${dataset.name} ${shortlistSelected ? 'from' : 'to'} shortlist`}
            className="inline-flex min-h-11 items-center text-indigo-600 dark:text-indigo-400 font-semibold hover:underline focus-visible:ring-2 focus-visible:ring-indigo-500 cursor-pointer"
            onClick={() => onToggleShortlist(dataset.slug)}>
            {shortlistSelected ? 'Remove from shortlist' : 'Add to shortlist'}
          </button>
        )}
        <Link
          to={`/dataset/${dataset.slug}`}
          aria-label={`View details for ${dataset.name}`}
          className="inline-flex items-center min-h-[44px] gap-1 font-semibold text-indigo-600 dark:text-indigo-400 hover:underline focus:outline-hidden focus-visible:ring-2 focus-visible:ring-indigo-500 rounded-sm transition-colors ml-auto"
        >
          <span>View Details</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </div>
    </article>
  )
}
