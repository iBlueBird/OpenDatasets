import { useId, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import type { DatasetMetadata } from '../types/dataset'
import { makeWorkspaceExport, resolveSelection, type WorkspaceExportFormat } from '../utils/researchWorkspace'
import type { useResearchWorkspace } from '../hooks/useResearchWorkspace'


const button = 'inline-flex items-center justify-center min-h-11 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-sm font-medium text-slate-700 dark:text-slate-200 hover:border-indigo-500 dark:hover:border-indigo-400 focus-visible:ring-2 focus-visible:ring-indigo-500 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed'
const input = 'min-h-11 rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-1.5 bg-white dark:bg-slate-950 text-sm text-slate-800 dark:text-slate-200 min-w-0 max-w-full focus-visible:ring-2 focus-visible:ring-indigo-500'

export function ResearchWorkspace({ workspace, catalog, bookmarks, version }: {
  workspace: ReturnType<typeof useResearchWorkspace>
  catalog: DatasetMetadata[]
  bookmarks: string[]
  version: string
}) {
  const { lists, active, setActiveId, apply, message, setMessage } = workspace
  const [open, setOpen] = useState(false)
  const [name, setName] = useState('')
  const [rename, setRename] = useState('')
  const [confirmDelete, setConfirmDelete] = useState('')
  const [showItems, setShowItems] = useState(false)
  const labelId = useId()
  const panelId = useId()
  const selection = active?.slugs ?? bookmarks
  const { records, missingSlugs } = useMemo(() => resolveSelection(catalog, selection), [catalog, selection])
  function exportSelection(format: WorkspaceExportFormat) {
    try {
      const result = makeWorkspaceExport(format, catalog, selection, active?.name ?? 'Saved datasets', version)
      const url = URL.createObjectURL(new Blob([result.content], { type: result.mime }))
      try {
        const link = document.createElement('a')
        link.href = url
        link.download = `opendatasets-selection.${result.extension}`
        link.click()
      } finally {
        window.setTimeout(() => URL.revokeObjectURL(url), 1000)
      }
      setMessage(result.warning ?? `Exported ${records.length} dataset(s).`)
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Unable to export selection.')
    }
  }

  return (
    <section className="mb-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/40 p-3 sm:p-4">
      <button type="button" className="text-sm font-semibold text-indigo-700 dark:text-indigo-300 min-h-11 focus-visible:ring-2 focus-visible:ring-indigo-500 cursor-pointer"
        aria-expanded={open} aria-controls={panelId} onClick={() => { setOpen(!open); if (open) setActiveId('') }}>
        Research workspace {open ? '−' : '+'}
      </button>
      <p className="text-xs text-slate-600 dark:text-slate-400">Organize local shortlists and export reproducible dataset metadata, not raw data.</p>
      <div id={panelId} hidden={!open} className="mt-3 space-y-3">
        <p id={labelId} className="text-xs text-slate-600 dark:text-slate-400">Saved bookmarks remain separate. Shortlists are stored on this browser only.</p>
        <div className="flex flex-wrap items-end gap-2">
          <label className="flex min-w-0 flex-col gap-1 text-sm font-medium">Export or edit selection
            <select className={input} aria-describedby={labelId} value={active?.id ?? ''} onChange={event => {
              setActiveId(event.target.value); setRename(''); setConfirmDelete(''); setShowItems(false)
            }}>
              <option value="">Saved datasets ({bookmarks.length})</option>
              {lists.map(list => <option value={list.id} key={list.id}>{list.name} ({list.slugs.length})</option>)}
            </select>
          </label>
          <form className="flex flex-wrap gap-2 min-w-0 items-end" onSubmit={event => {
            event.preventDefault()
            const id = globalThis.crypto?.randomUUID?.() ?? `list-${Date.now()}-${Math.random().toString(36).slice(2)}`
            if (apply({ type: 'create', id, name })) { setName(''); setRename(''); setConfirmDelete(''); setShowItems(false) }
          }}>
            <label className="flex flex-col gap-1 text-sm font-medium">New shortlist name
              <input className={input} value={name} onChange={event => setName(event.target.value)} maxLength={80} required />
            </label>
            <button type="submit" className={button}>Create shortlist</button>
          </form>
        </div>
        {active && (
          <>
            <p className="text-sm text-slate-600 dark:text-slate-400">Use “Add to shortlist” on dataset cards while this shortlist is selected.</p>
            <div className="flex flex-wrap gap-2 items-end">
              <form className="flex flex-wrap gap-2 items-end" onSubmit={event => {
                event.preventDefault()
                if (apply({ type: 'rename', id: active.id, name: rename })) setRename('')
              }}>
                <label className="flex flex-col gap-1 text-sm font-medium">Rename shortlist
                  <input className={input} placeholder={active.name} maxLength={80} required value={rename} onChange={event => setRename(event.target.value)} />
                </label>
                <button type="submit" className={button}>Rename</button>
              </form>
              <button type="button" className={button} disabled={!bookmarks.length} onClick={() => apply({ type: 'add', id: active.id, slugs: bookmarks })}>Add saved datasets</button>
              {confirmDelete === active.id ? <>
                <button type="button" className={button} onClick={() => { if (apply({ type: 'delete', id: active.id })) setConfirmDelete('') }}>Confirm delete shortlist</button>
                <button type="button" className={button} onClick={() => setConfirmDelete('')}>Cancel</button>
              </> : <button type="button" className={button} onClick={() => setConfirmDelete(active.id)}>Delete shortlist</button>}
            </div>
          </>
        )}
        <div className="flex flex-wrap gap-2 items-center">
          <span className="text-sm font-medium">{records.length} available dataset(s){missingSlugs.length > 0 ? ` · ${missingSlugs.length} unavailable` : ''}</span>
          {active && selection.length > 0 && <button type="button" className={button} aria-expanded={showItems} onClick={() => setShowItems(!showItems)}>{showItems ? 'Hide' : 'Manage'} shortlist items</button>}
          {(['json', 'csv', 'bibtex'] as const).map(format => <button key={format} type="button" className={button} disabled={!records.length} onClick={() => exportSelection(format)}>Export {format === 'bibtex' ? 'BibTeX' : format.toUpperCase()}</button>)}
        </div>
        {showItems && active && <ul className="max-h-64 overflow-y-auto divide-y divide-slate-200 dark:divide-slate-800">
          {selection.map(slug => <li key={slug} className="flex flex-wrap gap-2 items-center justify-between py-1 text-sm">
            {missingSlugs.includes(slug) ? <span className="break-all">{slug} (unavailable)</span> : <Link className="text-indigo-700 dark:text-indigo-300 hover:underline break-all" to={`/dataset/${slug}`}>{records.find(record => record.slug === slug)?.name ?? slug}</Link>}
            <button type="button" className={button} aria-label={`Remove ${slug} from shortlist`} onClick={() => apply({ type: 'toggle', id: active.id, slug })}>Remove</button>
          </li>)}
        </ul>}
        <p role="status" className="text-sm break-words text-slate-700 dark:text-slate-300">{message}</p>
      </div>
    </section>
  )
}
