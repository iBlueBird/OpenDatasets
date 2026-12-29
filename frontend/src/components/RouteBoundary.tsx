import React, { Component, Suspense } from 'react'
import { Loader2 } from 'lucide-react'
import { useLocation } from 'react-router-dom'

interface Props { children: React.ReactNode; pathname: string }
interface State { failed: boolean; pathname: string }

class RouteErrorBoundary extends Component<Props, State> {
  state: State = { failed: false, pathname: this.props.pathname }

  static getDerivedStateFromProps(props: Props, state: State): Partial<State> | null {
    return props.pathname !== state.pathname ? { pathname: props.pathname, failed: false } : null
  }

  static getDerivedStateFromError(): Partial<State> {
    return { failed: true }
  }

  render() {
    if (this.state.failed) {
      return (
        <div role="alert" className="flex-1 max-w-3xl mx-auto px-4 py-16 text-center">
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Unable to load this page</h1>
          <p className="mt-3 text-sm text-slate-600 dark:text-slate-400">
            The connection may have been interrupted, or a newer catalog version may be available.
          </p>
          <button type="button" onClick={() => window.location.reload()}
            className="mt-6 min-h-11 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold">
            Reload page
          </button>
        </div>
      )
    }
    return this.props.children
  }
}

/** Keep the layout and navigation available while a route chunk downloads.
 * Reset failures on navigation; a manual reload recovers stale deployment chunks. */
export function RouteBoundary({ children }: Pick<Props, "children">) {
  const { pathname } = useLocation()
  return (
    <RouteErrorBoundary pathname={pathname}>
      <Suspense fallback={
        <div role="status" className="flex-1 flex items-center justify-center gap-2 py-16 text-sm text-slate-600 dark:text-slate-300">
          <Loader2 aria-hidden="true" className="w-5 h-5 animate-spin motion-reduce:animate-none" />
          Loading page...
        </div>
      }>
        {children}
      </Suspense>
    </RouteErrorBoundary>
  )
}
