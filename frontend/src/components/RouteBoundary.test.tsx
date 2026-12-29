import { describe, expect, it } from 'vitest'
import { lazy } from 'react'
import { MemoryRouter } from 'react-router-dom'
import { renderToString } from 'react-dom/server'
import { RouteBoundary } from './RouteBoundary'

describe('route chunk loading', () => {
  it('shows an accessible fallback for a pending lazy page', () => {
    const Pending = lazy(() => new Promise<{ default: () => null }>(() => {}))
    const html = renderToString(
      <MemoryRouter><RouteBoundary><Pending /></RouteBoundary></MemoryRouter>,
    )
    expect(html).toContain('role="status"')
    expect(html).toContain('Loading page...')
  })

  it('renders ready page content without a permanent loader', () => {
    const html = renderToString(
      <MemoryRouter><RouteBoundary><h1>Research Collections</h1></RouteBoundary></MemoryRouter>,
    )
    expect(html).toContain('<h1>Research Collections</h1>')
    expect(html).not.toContain('Loading page...')
  })
})
