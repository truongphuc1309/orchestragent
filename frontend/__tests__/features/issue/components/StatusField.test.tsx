import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it, vi } from 'vitest'
import { StatusField } from '@/features/issue/components/StatusField'
import { SAMPLE_STATUSES } from '../../../support/samples'

vi.mock('@/features/status', () => ({ StatusLozenge: ({ status }: { status: { name: string } }) => <span>{status.name}</span> }))

it('StatusField offers every status in the order of the workspace and answers its ID', async () => {
  const onChange = vi.fn()
  render(
    <StatusField name="Status of WEB-12" status={SAMPLE_STATUSES[0]} statuses={SAMPLE_STATUSES} look="row" onChange={onChange} />,
  )
  await userEvent.click(screen.getByRole('button', { name: 'Status of WEB-12: To do' }))
  expect(screen.getAllByRole('menuitemradio').map((item) => item.textContent)).toEqual(['To do', 'In Progress', 'Done'])
  await userEvent.click(screen.getByRole('menuitemradio', { name: 'Done' }))
  expect(onChange).toHaveBeenCalledExactlyOnceWith(SAMPLE_STATUSES[2].id)
})
