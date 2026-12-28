import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'
import { getDatasetBySlug } from '../services/catalogService'
import { canonicalUrl, datasetMetadata, datasetSlug, staticMetadata, type Metadata } from '../seo/pageMetadata'

function setMeta(attribute: 'name' | 'property', name: string, content?: string) {
  let tag = document.head.querySelector<HTMLMetaElement>(`meta[${attribute}="${name}"]`)
  if (content === undefined) {
    tag?.remove()
    return
  }
  if (!tag) {
    tag = document.createElement('meta')
    tag.setAttribute(attribute, name)
    document.head.append(tag)
  }
  tag.content = content
}

function applyMetadata(metadata: Metadata) {
  const { title, description, route, indexable, structuredData } = metadata
  document.title = title
  setMeta('name', 'description', description)
  setMeta('name', 'robots', indexable ? 'index,follow' : 'noindex,follow')
  setMeta('property', 'og:type', 'website')
  setMeta('property', 'og:site_name', 'OpenDatasets')
  setMeta('property', 'og:title', title)
  setMeta('property', 'og:description', description)
  let canonical = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]')
  if (route === null) {
    canonical?.remove()
    setMeta('property', 'og:url')
  } else {
    if (!canonical) {
      canonical = document.createElement('link')
      canonical.rel = 'canonical'
      document.head.append(canonical)
    }
    canonical.href = canonicalUrl(route)
    setMeta('property', 'og:url', canonical.href)
  }
  let script = document.head.querySelector<HTMLScriptElement>('#page-structured-data')
  if (structuredData) {
    if (!script) {
      script = document.createElement('script')
      script.id = 'page-structured-data'
      script.type = 'application/ld+json'
      document.head.append(script)
    }
    script.textContent = JSON.stringify(structuredData)
  } else {
    script?.remove()
  }
}

/** Keep the document head correct during client navigation without loading the
 * catalog on the home page. Direct requests already have generated metadata. */
export function PageMetadata() {
  const { pathname } = useLocation()
  useEffect(() => {
    const page = staticMetadata(pathname)
    if (page) {
      applyMetadata(page)
      return
    }
    const slug = datasetSlug(pathname)
    if (!slug) {
      applyMetadata({
        route: null, title: 'Page Not Found | OpenDatasets',
        description: 'The requested catalog page could not be found.', indexable: false,
      })
      return
    }
    const route = 'dataset/' + slug
    const staticCanonical = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]')?.href
    // Keep complete, valid direct-entry metadata across transient fetch errors.
    const hasStaticMetadata = staticCanonical === canonicalUrl(route) &&
      !!document.head.querySelector('#page-structured-data')
    if (!hasStaticMetadata) {
      applyMetadata({ route: null, title: 'Dataset | OpenDatasets', description: 'Dataset metadata and source references.', indexable: false })
    }
    let ignore = false
    getDatasetBySlug(slug).then((record) => {
      if (ignore) return
      applyMetadata(record ? datasetMetadata(record) : {
        route: null, title: 'Dataset Not Found | OpenDatasets',
        description: 'No matching dataset was found in the catalog.', indexable: false,
      })
    }).catch(() => {
      // No metadata claim is made on a network error. Keep the static metadata
      // if the route arrived via a generated HTML page.
    })
    return () => { ignore = true }
  }, [pathname])
  return null
}
