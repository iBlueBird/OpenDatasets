import React, { useEffect, useRef, useState } from 'react'
import { Link, NavLink } from 'react-router-dom'
import { Database, Menu, X, ExternalLink, Bookmark } from 'lucide-react'
import { GithubIcon } from './icons/GithubIcon'

export const Header: React.FC = () => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const menuButton = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!mobileMenuOpen) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMobileMenuOpen(false)
        menuButton.current?.focus()
      }
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [mobileMenuOpen])

  const navLinkClass = ({ isActive }: { isActive: boolean }) =>
    `inline-flex min-h-11 items-center px-3 py-2 rounded-md text-sm font-medium transition-colors ${
      isActive
        ? 'text-indigo-600 bg-indigo-50 dark:text-indigo-400 dark:bg-indigo-950/60 font-semibold'
        : 'text-slate-700 hover:text-indigo-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:text-indigo-400 dark:hover:bg-slate-800/60'
    }`

  const mobileNavLinkClass = ({ isActive }: { isActive: boolean }) =>
    `flex min-h-11 items-center px-3 py-2 rounded-md text-base font-medium transition-colors ${
      isActive
        ? 'text-indigo-600 bg-indigo-50 dark:text-indigo-400 dark:bg-indigo-950/60 font-semibold'
        : 'text-slate-700 hover:text-indigo-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:text-indigo-400 dark:hover:bg-slate-800/60'
    }`

  return (
    <header className="sticky top-0 z-50 bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border-b border-slate-200 dark:border-slate-800">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex min-h-16 items-center justify-between gap-3">
          {/* Logo & Brand */}
          <div className="flex min-w-0 items-center gap-3">
            <Link
              to="/"
              className="flex items-center gap-2.5 text-slate-900 dark:text-white font-bold text-xl tracking-tight focus-visible:outline-2 focus-visible:outline-indigo-500 rounded-md"
            >
              <div className="flex shrink-0 items-center justify-center w-9 h-9 rounded-lg bg-gradient-to-br from-indigo-500 to-violet-600 text-white shadow-sm">
                <Database className="w-5 h-5" />
              </div>
              <span className="bg-gradient-to-r from-indigo-600 via-indigo-700 to-violet-700 dark:from-indigo-400 dark:to-violet-400 bg-clip-text text-transparent">
                OpenDatasets
              </span>
            </Link>
            <span className="hidden xl:inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-indigo-100 text-indigo-700 dark:bg-indigo-900/60 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800">
              Open Source
            </span>
          </div>

          {/* Desktop Navigation */}
          <nav className="hidden lg:flex items-center gap-0.5" aria-label="Main Navigation">
            <NavLink to="/" end className={navLinkClass}>
              Home
            </NavLink>
            <NavLink to="/explore" className={navLinkClass}>
              Explore
            </NavLink>
            <NavLink to="/datasets" className={navLinkClass}>
              Datasets
            </NavLink>
            <NavLink to="/collections" className={navLinkClass}>
              Collections
            </NavLink>
            <NavLink to="/about" className={navLinkClass}>
              About
            </NavLink>
          </nav>

          {/* External links & actions */}
          <div className="hidden lg:flex shrink-0 items-center gap-2">
            <Link to="/datasets?saved=true" aria-label="Saved datasets" className="inline-flex min-h-11 items-center gap-1.5 px-2.5 rounded-md text-sm font-medium text-slate-700 hover:bg-indigo-50 hover:text-indigo-700 dark:text-slate-300 dark:hover:bg-indigo-950/60 dark:hover:text-indigo-300">
              <Bookmark className="w-4 h-4" aria-hidden="true" /><span>Saved</span>
            </Link>
            <a
              href="https://github.com/iBlueBird/OpenDatasets"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="GitHub Repository"
              className="inline-flex min-h-11 items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 dark:text-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 rounded-md transition-colors"
            >
              <GithubIcon className="w-4 h-4" />
              <span>GitHub</span>
              <ExternalLink className="w-3 h-3 text-slate-400" />
            </a>
          </div>

          {/* Mobile menu button */}
          <div className="flex lg:hidden">
            <button
              ref={menuButton}
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-label="Toggle navigation menu"
              aria-expanded={mobileMenuOpen}
              aria-controls="mobile-navigation"
              className="min-h-11 min-w-11 p-2 rounded-md text-slate-600 hover:text-slate-900 hover:bg-slate-100 dark:text-slate-300 dark:hover:text-white dark:hover:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile menu dropdown */}
      {mobileMenuOpen ? (
        <nav id="mobile-navigation" aria-label="Mobile navigation" className="lg:hidden max-h-[calc(100dvh-4rem)] overflow-y-auto border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-4 pt-2 pb-4 space-y-1">
          <NavLink
            to="/"
            end
            className={mobileNavLinkClass}
            onClick={() => setMobileMenuOpen(false)}
          >
            Home
          </NavLink>
          <NavLink
            to="/explore"
            className={mobileNavLinkClass}
            onClick={() => setMobileMenuOpen(false)}
          >
            Explore
          </NavLink>
          <NavLink
            to="/datasets"
            className={mobileNavLinkClass}
            onClick={() => setMobileMenuOpen(false)}
          >
            Datasets
          </NavLink>
          <NavLink
            to="/collections"
            className={mobileNavLinkClass}
            onClick={() => setMobileMenuOpen(false)}
          >
            Collections
          </NavLink>
          <NavLink
            to="/about"
            className={mobileNavLinkClass}
            onClick={() => setMobileMenuOpen(false)}
          >
            About
          </NavLink>
          <div className="pt-2 border-t border-slate-200 dark:border-slate-800 space-y-1">
            <Link to="/datasets?saved=true" onClick={() => setMobileMenuOpen(false)} className="flex min-h-11 items-center gap-2 px-3 rounded-md text-base font-medium text-slate-700 hover:bg-indigo-50 hover:text-indigo-700 dark:text-slate-300 dark:hover:bg-indigo-950/60 dark:hover:text-indigo-300">
              <Bookmark className="w-4 h-4" aria-hidden="true" /> Saved datasets
            </Link>
            <a
              href="https://github.com/iBlueBird/OpenDatasets"
              target="_blank"
              rel="noopener noreferrer"
              className="flex min-h-11 items-center justify-center gap-2 w-full px-3 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 rounded-md hover:bg-slate-200 dark:hover:bg-slate-700"
            >
              <GithubIcon className="w-4 h-4" />
              <span>BlueBird / OpenDatasets</span>
              <ExternalLink className="w-3.5 h-3.5 text-slate-400" />
            </a>
          </div>
        </nav>
      ) : <nav id="mobile-navigation" hidden aria-label="Mobile navigation" />}
    </header>
  )
}
