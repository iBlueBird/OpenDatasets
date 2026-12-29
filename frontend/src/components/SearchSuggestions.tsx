interface SearchSuggestionsProps {
  id: string
  items: string[]
  onSelect: (value: string) => void
}

/** Native autocomplete plus visible keyboard/touch-friendly suggestions.
 * Buttons help when native datalist hides corrected spellings. */
export function SearchSuggestions({ id, items, onSelect }: SearchSuggestionsProps) {
  return (
    <>
      <datalist id={id}>{items.map(item => <option key={item} value={item} />)}</datalist>
      {items.length > 0 && (
        <div role="group" aria-label="Search suggestions" className="mt-2 flex flex-wrap items-center gap-1.5 text-xs">
          <span className="text-slate-600 dark:text-slate-400">Suggestions:</span>
          {items.slice(0, 4).map(item => (
            <button key={item} type="button" onClick={() => onSelect(item)}
              title={item}
              className="max-w-full truncate min-h-8 rounded-md border border-indigo-200 dark:border-indigo-800 px-2 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-50 dark:hover:bg-indigo-950 focus-visible:outline-2 focus-visible:outline-indigo-500 cursor-pointer">
              {item}
            </button>
          ))}
        </div>
      )}
    </>
  )
}
