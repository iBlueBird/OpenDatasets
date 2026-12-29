import { useState } from 'react'
import { Download, ExternalLink, ShieldCheck } from 'lucide-react'
import type { DatasetMetadata } from '../types/dataset'
import {
  documentedImageFormats, makeVisionAuditDescriptor, VISIONAUDIT_GUIDE,
  VISIONAUDIT_REPOSITORY, VISIONAUDIT_SCAN_EXAMPLE,
} from '../features/visionAudit'

export function VisionAuditGuidance({ record, version }: { record: DatasetMetadata; version: string }) {
  const descriptor = makeVisionAuditDescriptor(record, version)
  const [downloadError, setDownloadError] = useState(false)
  const formats = documentedImageFormats(record)

  function download() {
    if (!descriptor) return
    let url: string | undefined
    let link: HTMLAnchorElement | undefined
    try {
      url = URL.createObjectURL(new Blob([JSON.stringify(descriptor, null, 2) + '\n'], { type: 'application/json' }))
      link = document.createElement('a')
      link.href = url
      link.download = 'opendatasets-audit.json'
      document.body.appendChild(link)
      link.click()
      setDownloadError(false)
    } catch {
      setDownloadError(true)
    } finally {
      link?.remove()
      if (url) URL.revokeObjectURL(url)
    }
  }

  return (
    <details className="bg-white dark:bg-slate-900/60 p-4 sm:p-6 rounded-xl border border-slate-200 dark:border-slate-800">
      <summary className="font-bold text-lg text-slate-900 dark:text-white cursor-pointer flex items-center gap-2 rounded-sm focus-visible:ring-2 focus-visible:ring-indigo-500">
        <ShieldCheck aria-hidden="true" className="w-5 h-5 text-indigo-500 shrink-0" />
        <span>Local dataset audit with VisionAudit (optional)</span>
      </summary>
      <div className="mt-4 space-y-3 text-sm text-slate-700 dark:text-slate-300">
        <p>This catalog describes metadata. No audit of the underlying dataset is asserted. Obtain an authorized local copy from the publisher yourself, then inspect supported image files with BlueBird's independent VisionAudit tool.</p>
        <p>
          {formats.length ? <>Catalog-listed image file formats: <strong>{formats.join(', ')}</strong>. Confirm the actual decoded files and layout before scanning.</> :
            <>No supported standalone image file format is documented in this record. Only use this workflow if your local copy contains supported image files.</>}
          {' '}Video, point-cloud, archive and specialized medical container formats are not directly supported. A vision modality alone does not establish compatibility.
        </p>
        <p>Image integrity is always checked. Optional modules measure first-frame quality, find exact and heuristic duplicate candidates, examine cross-split evidence and compute descriptive statistics. Confirm split folders; missing or ambiguous splits limit leakage analysis.</p>
        {record.tasks.includes('object-detection') && (
          <p>For object detection, if your local labels actually use supported YOLO bounding boxes or COCO bounding boxes, follow the guide for annotation validation. The catalog task does not establish annotation format.</p>
        )}
        <pre tabIndex={0} aria-label="Example VisionAudit command" className="text-xs whitespace-pre-wrap break-all bg-slate-50 dark:bg-slate-800 rounded-lg p-3 overflow-auto focus-visible:ring-2 focus-visible:ring-indigo-500">{VISIONAUDIT_SCAN_EXAMPLE}</pre>
        <p className="text-xs">Replace the example directories with your own; write reports outside the dataset. Quality warnings are heuristics, not deletion advice. No data or local paths are sent to OpenDatasets.</p>
        {descriptor ? (
          <div className="space-y-2">
            <button type="button" onClick={download} className="inline-flex min-h-[44px] items-center gap-2 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-50 dark:hover:bg-indigo-950/60 text-sm font-semibold focus-visible:ring-2 focus-visible:ring-indigo-500">
              <Download aria-hidden="true" className="w-4 h-4" /> Download audit descriptor (JSON)
            </button>
            {downloadError && <p role="alert">Download failed. Try again or use the API/SDK example in the integration guide.</p>}
            <p className="text-xs">Public dataset ID, slug, catalog version and canonical URL only. Keep this descriptor next to your local report; VisionAudit association commands require the compatible integration implementation described in the guide.</p>
          </div>
        ) : <p role="status" className="text-xs">A valid versioned descriptor is unavailable. Reload the dataset before exporting.</p>}
        <div className="flex flex-wrap gap-x-4 gap-y-2">
          <a className="inline-flex items-center gap-1.5 min-h-[44px] font-semibold text-indigo-700 dark:text-indigo-300 underline" href={VISIONAUDIT_GUIDE} target="_blank" rel="noopener noreferrer">Integration guide <ExternalLink aria-hidden="true" className="w-3.5 h-3.5" /></a>
          <a className="inline-flex items-center gap-1.5 min-h-[44px] font-semibold text-indigo-700 dark:text-indigo-300 underline" href={VISIONAUDIT_REPOSITORY} target="_blank" rel="noopener noreferrer">VisionAudit project <ExternalLink aria-hidden="true" className="w-3.5 h-3.5" /></a>
        </div>
      </div>
    </details>
  )
}
