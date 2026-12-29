import { useEffect } from 'react'
import type { DatasetMetadata } from '../types/dataset'
import { warmSearchCatalog } from '../utils/searchEngine'

/** Home still fetches only its compact summary. In catalog pages, warm the
 * already-loaded data in small idle slices with a bounded timer fallback.
 */
export function useSearchWarmup(catalog: DatasetMetadata[]) {
  useEffect(() => {
    if (!catalog.length) return
    let handle: number
    let cancelled = false
    const useIdle = typeof window.requestIdleCallback === 'function'
    const schedule = () => {
      handle = useIdle
        ? window.requestIdleCallback(deadline => run(deadline.timeRemaining()), { timeout: 1000 })
        : window.setTimeout(() => run(8), 16)
    }
    const run = (budgetMs: number) => {
      if (!cancelled && !warmSearchCatalog(catalog, budgetMs)) schedule()
    }
    schedule()
    return () => {
      cancelled = true
      if (useIdle) window.cancelIdleCallback(handle)
      else window.clearTimeout(handle)
    }
  }, [catalog])
}
