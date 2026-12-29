import { useEffect, useState } from 'react'
import { readShortlists, SHORTLIST_EVENT, SHORTLIST_KEY, storeShortlistAction, type Shortlist, type ShortlistAction } from '../utils/researchWorkspace'

export function useResearchWorkspace() {
  const [lists, setLists] = useState<Shortlist[]>([])
  const [activeId, setActiveId] = useState('')
  const [message, setMessage] = useState('')
  useEffect(() => {
    function refresh() {
      try { setLists(readShortlists()) }
      catch { setMessage('Local shortlists could not be read. Your stored data has not been overwritten.') }
    }
    function onStorage(event: StorageEvent) {
      if (event.key === SHORTLIST_KEY || event.key === null) refresh()
    }
    refresh()
    window.addEventListener(SHORTLIST_EVENT, refresh)
    window.addEventListener('storage', onStorage)
    return () => {
      window.removeEventListener(SHORTLIST_EVENT, refresh)
      window.removeEventListener('storage', onStorage)
    }
  }, [])
  const active = lists.find(list => list.id === activeId)
  function apply(action: ShortlistAction) {
    try {
      setLists(storeShortlistAction(action))
      setMessage('Shortlist saved in this browser.')
      if (action.type === 'create') setActiveId(action.id)
      if (action.type === 'delete') setActiveId('')
      return true
    } catch (error) {
      setMessage(error instanceof Error ? `Could not save shortlist: ${error.message}` : 'Could not save shortlist.')
      return false
    }
  }
  return { lists, active, setActiveId, apply, message, setMessage }
}
