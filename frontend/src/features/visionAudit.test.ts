import { describe, expect, it } from 'vitest'
import type { DatasetMetadata } from '../types/dataset'
import { documentedImageFormats, makeVisionAuditDescriptor, supportsAuditGuidance, VISIONAUDIT_SCAN_EXAMPLE } from './visionAudit'

const version = 'a'.repeat(64)
const record = { id: 'public_id-12', slug: 'public-id-12', modalities: ['vision'],
  size: { file_formats: ['JPG', '.PNG', 'jpg', 'DICOM', 'mp4', 'zip'] },
  private_path: '/home/private/data' } as unknown as DatasetMetadata

describe('optional VisionAudit public descriptor', () => {
  it('exports only exact public identity fields, not paths or dataset metadata', () => {
    expect(makeVisionAuditDescriptor(record, version)).toEqual({
      schema_version: '1.0', dataset_id: 'public_id-12', dataset_slug: 'public-id-12',
      catalog_version: version, catalog_url: 'https://ibluebird.github.io/OpenDatasets/dataset/public-id-12/',
    })
  })
  it('gates guidance by vision modality, including multimodal vision', () => {
    expect(supportsAuditGuidance({ ...record, modalities: ['vision', 'nlp'] })).toBe(true)
    expect(makeVisionAuditDescriptor({ ...record, modalities: ['nlp'] }, version)).toBeNull()
  })
  it('reports only listed supported extension hints, not compatibility guarantees', () => {
    expect(documentedImageFormats(record)).toEqual(['jpg', 'png'])
    expect(documentedImageFormats({ ...record, size: undefined })).toEqual([])
    expect(documentedImageFormats({ ...record, size: { file_formats: [null, 'PNG'] } as unknown as DatasetMetadata['size'] })).toEqual(['png'])
  })
  it.each(['../../file', 'bad id', 'ab', 'x'.repeat(65), 'public-id\n'])('rejects unsafe ID %s', id => {
    expect(makeVisionAuditDescriptor({ ...record, id }, version)).toBeNull()
  })
  it.each(['../a', 'a/b', 'a?x=y', 'a\n', 'x'.repeat(257), 'a--b', 'a_12'])('rejects unsafe slug %s', slug => {
    expect(makeVisionAuditDescriptor({ ...record, slug }, version)).toBeNull()
  })
  it.each(['', 'a'.repeat(63), 'A'.repeat(64), 'a'.repeat(64) + '\n', 'x'.repeat(64)])('rejects incorrect version', bad => {
    expect(makeVisionAuditDescriptor(record, bad)).toBeNull()
  })
  it('uses a static command with no metadata or local-path interpolation', () => {
    expect(VISIONAUDIT_SCAN_EXAMPLE).toBe('visionaudit scan "./dataset" --quality --duplicates --leakage --statistics --report-dir "./audit-output" --report-format json')
  })
})
