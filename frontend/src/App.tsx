import React from 'react'
import { BrowserRouter, Routes, Route, Navigate, Link, useParams } from 'react-router-dom'
import { Layout } from './components/Layout'
import { PageMetadata } from './components/PageMetadata'
import { HomePage } from './pages/HomePage'
import { ExplorePage } from './pages/ExplorePage'
import { DatasetsPage } from './pages/DatasetsPage'
import { DatasetDetailPage } from './pages/DatasetDetailPage'
import { AboutPage } from './pages/AboutPage'
import { SubmitDatasetPage } from './pages/SubmitDatasetPage'
import { ComparePage } from './pages/ComparePage'
import { ResearchCollectionsPage } from './pages/ResearchCollectionsPage'
import { ResearchCollectionDetailPage } from './pages/ResearchCollectionDetailPage'
import type { DatasetMetadata } from './types/dataset'
import { isCategoryId } from './utils/datasetFilters'

export interface DatasetsRouteDispatcherProps {
  initialCatalog?: DatasetMetadata[]
}

/**
 * Route dispatcher for legacy /datasets/:param URLs:
 * - If :param matches a known category ID (e.g. /datasets/computer-vision), renders DatasetsPage.
 * - Otherwise redirects to the canonical /dataset/:slug detail page, preserving existing
 *   /datasets/:slug deep links and query parameters without depending on a hardcoded slug list.
 */
export const DatasetsRouteDispatcher: React.FC<DatasetsRouteDispatcherProps> = ({ initialCatalog }) => {
  const { param } = useParams<{ param: string }>()

  if (!param) {
    return <Navigate to="/datasets" replace />
  }

  if (isCategoryId(param)) {
    return <DatasetsPage initialCatalog={initialCatalog} />
  }

  // Compatible routing for legacy /datasets/:slug deep links:
  // Renders DatasetDetailPage directly (effectiveSlug binds to :param).
  return <DatasetDetailPage />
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
          <Route path="datasets/:param" element={<DatasetsRouteDispatcher />} />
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
