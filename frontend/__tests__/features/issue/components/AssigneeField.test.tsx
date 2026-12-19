import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { AssigneeField } from '@/features/issue/components/AssigneeField'
import { OTHER_MEMBER, OTHER_PERSON, SAMPLE_ME, SAMPLE_MEMBER, SAMPLE_PERSON } from '../../../support/samples'

async function open(assignee: Parameters<typeof AssigneeField>[0]['assignee']) {
  const onChange = vi.fn()
  render(
    <AssigneeField
      assignee={assignee}
      members={[SAMPLE_MEMBER, OTHER_MEMBER]}
      meId={SAMPLE_ME.id}
      look="field"
      onChange={onChange}
    />,
  )
  await userEvent.click(screen.getByRole('button', { name: `Assignee: ${assignee?.name ?? 'Unassigned'}` }))
  return onChange
}

describe('AssigneeField', () => {
  it('offers nobody and every member', async () => {
    const onChange = await open(null)
    expect(screen.getByRole('menuitemradio', { name: 'Unassigned' })).toBeChecked()
    await userEvent.click(screen.getByRole('menuitemradio', { name: 'Lena Kowalski' }))
    expect(onChange).toHaveBeenCalledExactlyOnceWith(OTHER_MEMBER.userId)
  })

  it('assigns to oneself in one step', async () => {
    const onChange = await open(OTHER_PERSON)
    await userEvent.click(screen.getByRole('menuitem', { name: 'Assign to me' }))
    expect(onChange).toHaveBeenCalledExactlyOnceWith(SAMPLE_ME.id)
  })

  it('does not offer that to who already has it, and takes the assignee off', async () => {
    const onChange = await open(SAMPLE_PERSON)
    expect(screen.queryByRole('menuitem', { name: 'Assign to me' })).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('menuitemradio', { name: 'Unassigned' }))
    expect(onChange).toHaveBeenCalledExactlyOnceWith(null)
  })

  it('still names somebody who left, without offering them', async () => {
    await open({ id: '0193b9a2-7c1e-7d40-8a5e-2f1d3c4b6b99', name: 'Minh Tran', avatarUrl: null })
    expect(screen.queryByRole('menuitemradio', { name: 'Minh Tran' })).not.toBeInTheDocument()
    expect(screen.queryByRole('menuitemradio', { checked: true })).not.toBeInTheDocument()
  })
})
