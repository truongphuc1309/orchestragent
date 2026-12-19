import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it, vi } from 'vitest'
import { PriorityField } from '@/features/issue/components/PriorityField'

it('PriorityField offers Urgent to None and answers the chosen one', async () => {
  const onChange = vi.fn()
  render(<PriorityField priority="none" look="field" onChange={onChange} />)
  await userEvent.click(screen.getByRole('button', { name: 'Priority: None' }))
  expect(screen.getAllByRole('menuitemradio').map((item) => item.textContent)).toEqual(['Urgent', 'High', 'Medium', 'Low', 'None'])
  await userEvent.click(screen.getByRole('menuitemradio', { name: 'High' }))
  expect(onChange).toHaveBeenCalledExactlyOnceWith('high')
})
