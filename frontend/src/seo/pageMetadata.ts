import type { DatasetMetadata } from '../types/dataset'
import config from './routes.json'

export interface Metadata {
  title: string
  description: string
  route: string | null
  indexable: boolean
  structuredData?: Record<string, unknown>
}

interface StaticPage {
  title: string
  description: string
  indexable: boolean
}

interface Collection {
  title: string
  slug: string
  description: string
}

// Research collections are optional, and use the same source manifest as the
// static generation step. No extra network fetch is required.
const collections = Object.values(import.meta.glob<Collection[]>('../data/researchCollections.json', {
  eager: true,
  import: 'default',
})).flat()
const staticRoutes: Readonly<Record<string, StaticPage>> = config.routes
const categories: Readonly<Record<string, {name: string; description: string}>> = config.categories
const aliases: Readonly<Record<string, string>> = config.aliases
const licensesWithKnownTerms = new Set(['verified_open', 'verified_non_commercial', 'public_domain'])
const catalogId = config.siteUrl + '#catalog'

export const canonicalUrl = (route: string) => config.siteUrl + (route ? route + '/' : '')

const catalogStructuredData = () => ({
  '@context': 'https://schema.org',
  '@type': 'DataCatalog',
  '@id': catalogId,
  name: config.name,
  description: staticRoutes[''].description,
  url: config.siteUrl,
  publisher: { '@type': 'Organization', name: 'BlueBird' },
})

function isHttpUrl(value?: string): value is string {
  if (!value) return false
  try {
    const url = new URL(value)
    return ['http:', 'https:'].includes(url.protocol) && !!url.hostname && !url.username && !url.password
  } catch {
    return false
  }
}

export function datasetMetadata(record: DatasetMetadata): Metadata {
  const route = 'dataset/' + record.slug
  const url = canonicalUrl(route)
  const structuredData: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'Dataset',
    '@id': url + '#dataset',
    name: record.name,
    description: record.description,
    url,
    includedInDataCatalog: { '@type': 'DataCatalog', '@id': catalogId, name: config.name, url: config.siteUrl },
  }
  if (isHttpUrl(record.homepage_url)) structuredData.sameAs = record.homepage_url
  if (record.publisher.name && record.publisher.type !== 'unknown') {
    structuredData.publisher = {
      '@type': record.publisher.type === 'individual' ? 'Person' : 'Organization',
      name: record.publisher.name,
    }
  }
  if (record.verification.status === 'verified' && licensesWithKnownTerms.has(record.license.status) &&
      isHttpUrl(record.license.url)) {
    structuredData.license = record.license.url
  }
  const keywords = [...new Set([...record.tasks, ...record.tags])]
  if (keywords.length) structuredData.keywords = keywords
  const paper = record.citation?.paper_url
  if (isHttpUrl(paper)) structuredData.citation = paper
  // This catalog describes records; it never asserts that it hosts raw data.
  return {
    route,
    title: record.name + ' | OpenDatasets',
    description: record.description.trim().replace(/\s+/g, ' '),
    indexable: true,
    structuredData,
  }
}

export function staticMetadata(pathname: string): Metadata | undefined {
  const route = pathname.replace(/^\/+|\/+$/g, '')
  if (Object.hasOwn(staticRoutes, route)) {
    return { ...staticRoutes[route], route, ...(route ? {} : { structuredData: catalogStructuredData() }) }
  }
  const category = /^datasets\/([^/]+)$/.exec(route)?.[1]
  if (category && Object.hasOwn(categories, category)) {
    return {
      route,
      title: categories[category].name + ' Datasets | OpenDatasets',
      description: categories[category].description,
      indexable: true,
    }
  }
  if (route === 'collections' && collections.length) {
    return {
      route,
      title: 'Research Collections | OpenDatasets',
      description: 'Explore curated collections of datasets for focused machine learning research.',
      indexable: true,
    }
  }
  const collection = collections.find((item) => route === 'collections/' + item.slug)
  if (collection) return { route, title: collection.title + ' | OpenDatasets', description: collection.description, indexable: true }
}

export function datasetSlug(pathname: string): string | undefined {
  const route = pathname.replace(/^\/+|\/+$/g, '')
  const matched = /^datasets?\/([^/]+)$/.exec(route)?.[1]
  if (!matched || (route.startsWith('datasets/') && Object.hasOwn(categories, matched))) return
  try {
    const decoded = decodeURIComponent(matched)
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(decoded)) return
    return Object.hasOwn(aliases, decoded) ? aliases[decoded] : decoded
  } catch {
    return
  }
}
