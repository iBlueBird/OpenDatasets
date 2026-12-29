import type { DatasetMetadata } from '../types/dataset'
import routes from '../seo/routes.json'

export const VISIONAUDIT_REPOSITORY = 'https://github.com/iBlueBird/VisionAudit'
export const VISIONAUDIT_GUIDE = 'https://github.com/iBlueBird/OpenDatasets/blob/main/docs/visionaudit-integration.md'

// The descriptor is intentionally separate from catalog schemas and contains only
// public stable identity, never metadata paths, an audit result, or user data.
export interface VisionAuditDescriptor {
  schema_version: '1.0'
  dataset_id: string
  dataset_slug: string
  catalog_version: string
  catalog_url: string
}

const exactMatch = (value: string, pattern: RegExp): boolean => value.match(pattern)?.[0] === value
const imageFormats = new Set(['jpg', 'jpeg', 'png', 'bmp', 'tif', 'tiff', 'webp', 'gif'])

export function supportsAuditGuidance(record: DatasetMetadata): boolean {
  return record.modalities.includes('vision')
}

export function documentedImageFormats(record: DatasetMetadata): string[] {
  const formats = record.size?.file_formats
  if (!Array.isArray(formats)) return []
  return [...new Set(formats
    .filter(format => typeof format === 'string')
    .map(format => format.toLowerCase().replace(/^\./, ''))
    .filter(format => imageFormats.has(format)))]
}

export function makeVisionAuditDescriptor(record: DatasetMetadata, version: string): VisionAuditDescriptor | null {
  if (!supportsAuditGuidance(record) ||
      !exactMatch(record.id, /^[a-z0-9][a-z0-9_-]{1,62}[a-z0-9]$/) ||
      record.slug.length > 256 ||
      !exactMatch(record.slug, /^[a-z0-9]+(?:-[a-z0-9]+)*$/) ||
      !exactMatch(version, /^[0-9a-f]{64}$/)) return null
  return {
    schema_version: '1.0',
    dataset_id: record.id,
    dataset_slug: record.slug,
    catalog_version: version,
    catalog_url: routes.siteUrl + 'dataset/' + record.slug + '/',
  }
}

export const VISIONAUDIT_SCAN_EXAMPLE =
  'visionaudit scan "./dataset" --quality --duplicates --leakage --statistics --report-dir "./audit-output" --report-format json'
