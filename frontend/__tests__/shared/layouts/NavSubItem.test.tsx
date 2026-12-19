import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { describe, expect, it } from 'vitest'
import { NavSubItem } from '@/shared/layouts/NavSubItem'

function renderAt(path: string) {
  render(
    <MemoryRouter initialEntries={[path]}>
      <NavSubItem to="/w/acme/projects/web" label="Website" code="WEB" />
    </MemoryRouter>,
  )
  return screen.getByRole('link', { name: 'Website WEB' })
}

describe('NavSubItem', () => {
  it('links to its page with its name and code', () => {
    const link = renderAt('/w/acme/issues')
    expect(link).toHaveAttribute('href', '/w/acme/projects/web')
    expect(link).not.toHaveAttribute('aria-current')
  })

  it('is marked on its page', () => {
    expect(renderAt('/w/acme/projects/web')).toHaveAttribute('aria-current', 'page')
  })
})
