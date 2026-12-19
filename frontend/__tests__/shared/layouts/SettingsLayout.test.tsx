import { render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router'
import { describe, expect, it, vi } from 'vitest'
import { NavItem } from '@/shared/layouts/NavItem'
import { SettingsLayout } from '@/shared/layouts/SettingsLayout'

vi.mock('@/shared/layouts/NavItem', () => ({
  NavItem: vi.fn(({ label }: { label: string }) => <span>{label}</span>),
}))

describe('SettingsLayout', () => {
  it('shows the settings menu beside the page', () => {
    render(
      <MemoryRouter initialEntries={['/w/acme/settings/members']}>
        <Routes>
          <Route path="/w/acme/settings" element={<SettingsLayout />}>
            <Route path="members" element={<p>Members page</p>} />
          </Route>
        </Routes>
      </MemoryRouter>,
    )
    expect(screen.getByRole('navigation', { name: 'Settings' })).toHaveTextContent('InformationMembersStatusesProfile')
    expect(screen.getByText('Members page')).toBeInTheDocument()
    expect(vi.mocked(NavItem).mock.calls.map(([props]) => [props.to, props.label, props.disabled === true])).toEqual([
      ['information', 'Information', false],
      ['members', 'Members', false],
      ['statuses', 'Statuses', false],
      ['profile', 'Profile', false],
    ])
  })
})
