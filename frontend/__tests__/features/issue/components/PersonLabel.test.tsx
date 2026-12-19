import { render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { PersonLabel } from '@/features/issue/components/PersonLabel'

vi.mock('@/shared/components/UserAvatar', () => ({
  UserAvatar: (props: object) => <span data-testid="avatar">{JSON.stringify(props)}</span>,
}))

it('PersonLabel shows picture and name; the picture is not read out', () => {
  render(<PersonLabel person={{ name: 'Ana Silva', avatarUrl: '/api/a' }} size={24} />)
  expect(screen.getByText('Ana Silva')).toBeInTheDocument()
  expect(screen.getByTestId('avatar')).toHaveTextContent('{"name":"Ana Silva","imageUrl":"/api/a","size":24}')
  expect(screen.getByTestId('avatar').closest('[aria-hidden="true"]')).not.toBeNull()
})
