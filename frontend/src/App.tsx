import React, { lazy } from 'react'
import { BrowserRouter, Routes, Route, Navigate, Link, useParams } from 'react-router-dom'
import { Layout } from './components/Layout'
import { PageMetadata } from './components/PageMetadata'
import { HomePage } from './pages/HomePage'
import type { DatasetMetadata } from './types/dataset'
import { isCategoryId } from './utils/catalogTaxonomy'

const ExplorePage = lazy(() => import('./pages/ExplorePage').then(module => ({ default: module.ExplorePage })))
const DatasetsPage = lazy(() => import('./pages/DatasetsPage').then(module => ({ default: module.DatasetsPage })))
const DatasetDetailPage = lazy(() => import('./pages/DatasetDetailPage').then(module => ({ default: module.DatasetDetailPage })))
const AboutPage = lazy(() => import('./pages/AboutPage').then(module => ({ default: module.AboutPage })))
const SubmitDatasetPage = lazy(() => import('./pages/SubmitDatasetPage').then(module => ({ default: module.SubmitDatasetPage })))
const ComparePage = lazy(() => import('./pages/ComparePage').then(module => ({ default: module.ComparePage })))
const ResearchCollectionsPage = lazy(() => import('./pages/ResearchCollectionsPage').then(module => ({ default: module.ResearchCollectionsPage })))
const ResearchCollectionDetailPage = lazy(() => import('./pages/ResearchCollectionDetailPage').then(module => ({ default: module.ResearchCollectionDetailPage })))

export interface DatasetsRouteDispatcherProps {
  initialCatalog?: DatasetMetadata[]
  CatalogPage: React.ComponentType<{ initialCatalog?: DatasetMetadata[] }>
  DetailPage: React.ComponentType
}

/**
 * Route dispatcher for legacy /datasets/:param URLs:
 * - If :param matches a known category ID (e.g. /datasets/computer-vision), renders DatasetsPage.
 * - Otherwise redirects to the canonical /dataset/:slug detail page, preserving existing
 *   /datasets/:slug deep links and query parameters without depending on a hardcoded slug list.
 */
export const DatasetsRouteDispatcher: React.FC<DatasetsRouteDispatcherProps> = ({ initialCatalog, CatalogPage, DetailPage }) => {
  const { param } = useParams<{ param: string }>()

  if (!param) {
    return <Navigate to="/datasets" replace />
  }

  if (isCategoryId(param)) {
    return <CatalogPage initialCatalog={initialCatalog} />
  }

  // Compatible routing for legacy /datasets/:slug deep links:
  // Renders DatasetDetailPage directly (effectiveSlug binds to :param).
  return <DetailPage />
}

export const NotFoundPage: React.FC = () => (
  <div className="flex-1 max-w-3xl mx-auto px-4 py-16 text-center">
    <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Page Not Found</h1>
    <p className="mt-3 text-sm text-slate-600 dark:text-slate-400">
      The requested page does not exist or has moved.
    </p>
    <Link to="/datasets" className="mt-6 inline-flex px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold">
      Browse All Datasets
    </Link>
  </div>
)

export const App: React.FC = () => {
  return (
    <BrowserRouter basename={import.meta.env.BASE_URL.replace(/\/$/, '') || '/'}>
      <PageMetadata />
      <Routes>
        <Route path="/" element={<Layout />}>
          <Route index element={<HomePage />} />
          <Route path="explore" element={<ExplorePage />} />
          <Route path="collections" element={<ResearchCollectionsPage />} />
          <Route path="collections/:slug" element={<ResearchCollectionDetailPage />} />
          <Route path="datasets" element={<DatasetsPage />} />
          <Route path="datasets/:param" element={<DatasetsRouteDispatcher CatalogPage={DatasetsPage} DetailPage={DatasetDetailPage} />} />
          <Route path="dataset/:slug" element={<DatasetDetailPage />} />
          <Route path="submit" element={<SubmitDatasetPage />} />
          <Route path="compare" element={<ComparePage />} />
          <Route path="about" element={<AboutPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Routes>
    </BrowserRouter>
  )
}

export default App
