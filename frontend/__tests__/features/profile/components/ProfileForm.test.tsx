import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { toast } from 'sonner'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Me } from '@/features/auth'
import { ProfileForm } from '@/features/profile/components/ProfileForm'
import { ApiError } from '@/shared/api/errors'
import { SAMPLE_ME } from '../../../support/samples'

type Options = { onSuccess: (saved: Me) => void; onError: (error: Error) => void }

const state = vi.hoisted(() => ({ mutate: vi.fn(), isPending: false }))

vi.mock('@/features/profile/hooks', () => ({
  useUpdateProfile: () => ({ mutate: state.mutate, isPending: state.isPending }),
}))

beforeEach(() => {
  state.mutate = vi.fn()
  state.isPending = false
})

function answer(with_: Me | Error) {
  state.mutate = vi.fn((_change: unknown, options: Options) =>
    with_ instanceof Error ? options.onError(with_) : options.onSuccess(with_),
  )
}

const name = () => screen.getByRole('textbox', { name: 'Name' })
const about = () => screen.getByRole('textbox', { name: 'About you' })
const save = () => userEvent.click(screen.getByRole('button', { name: 'Save changes' }))

async function type(field: HTMLElement, text: string) {
  await userEvent.clear(field)
  if (text !== '') {
    await userEvent.click(field)
    await userEvent.paste(text)
  }
}

describe('ProfileForm', () => {
  it('starts with the current name, about text and email', () => {
    render(<ProfileForm me={SAMPLE_ME} />)
    expect(name()).toHaveValue('Ana Silva')
    expect(about()).toHaveValue('Product manager')
    expect(about()).toHaveAccessibleDescription('Shown on your profile to other members.')
    expect(about()).toHaveAttribute('placeholder', 'Tell your team a little about yourself')
  })

  it('asks for the name, then shows the email, then the about text', () => {
    render(<ProfileForm me={SAMPLE_ME} />)
    const email = screen.getByRole('textbox', { name: 'Email' })
    expect(screen.getAllByRole('textbox')).toEqual([name(), email, about()])
  })

  it('shows the email without letting anyone change it', async () => {
    render(<ProfileForm me={SAMPLE_ME} />)
    const email = screen.getByRole('textbox', { name: 'Email' })
    expect(email).toHaveAttribute('readonly')
    expect(email).toHaveAccessibleDescription('Comes from your Google account.')
    await userEvent.type(email, 'x')
    expect(email).toHaveValue('ana@acme.dev')
  })

  it('saves both fields, shows them as the server stored them, and says so', async () => {
    const success = vi.spyOn(toast, 'success')
    answer({ ...SAMPLE_ME, displayName: 'Countess', bio: 'one\ntwo' })
    render(<ProfileForm me={SAMPLE_ME} />)
    await type(name(), '  Countess ')
    await type(about(), 'one\ntwo  ')
    await save()
    expect(state.mutate.mock.calls[0]?.[0]).toEqual({ displayName: '  Countess ', bio: 'one\ntwo  ' })
    expect(name()).toHaveValue('Countess')
    expect(about()).toHaveValue('one\ntwo')
    expect(success).toHaveBeenCalledWith('Profile saved')
    success.mockRestore()
  })

  it('saves with Enter in the name', async () => {
    render(<ProfileForm me={SAMPLE_ME} />)
    await userEvent.type(name(), '{Enter}')
    expect(state.mutate).toHaveBeenCalledOnce()
  })

  it('does not save an empty name, says why, and forgets it when the person types', async () => {
    render(<ProfileForm me={SAMPLE_ME} />)
    await type(name(), '   ')
    await save()
    expect(state.mutate).not.toHaveBeenCalled()
    expect(screen.getByRole('alert')).toHaveTextContent('Name is required.')
    expect(name()).toBeInvalid()
    expect(name()).toHaveFocus()
    expect(name()).toHaveAccessibleDescription('Name is required.')
    await userEvent.type(name(), 'A')
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('does not save an about text that is too long', async () => {
    render(<ProfileForm me={SAMPLE_ME} />)
    await type(about(), 'a'.repeat(501))
    await save()
    expect(state.mutate).not.toHaveBeenCalled()
    expect(screen.getByRole('alert')).toHaveTextContent('About you must be at most 500 characters.')
    expect(about()).toHaveFocus()
  })

  it.each([
    ['profile.name_invalid', name],
    ['profile.bio_invalid', about],
  ])('shows the refusal %s at its field', async (code, field) => {
    answer(new ApiError({ status: 400, code, detail: 'No control characters.' }))
    render(<ProfileForm me={SAMPLE_ME} />)
    await save()
    expect(screen.getByRole('alert')).toHaveTextContent('No control characters.')
    expect(field()).toBeInvalid()
  })

  it('keeps what was typed when saving fails, and says to try again', async () => {
    const error = vi.spyOn(toast, 'error')
    answer(new ApiError({ status: 503, code: 'auth.unavailable', detail: 'x' }))
    render(<ProfileForm me={SAMPLE_ME} />)
    await type(name(), 'Countess')
    await save()
    expect(error).toHaveBeenCalledWith('Could not save your profile. Try again in a moment.')
    expect(name()).toHaveValue('Countess')
    error.mockRestore()
  })

  it('keeps typed text when the person changes for another reason (a new picture)', async () => {
    const { rerender } = render(<ProfileForm me={SAMPLE_ME} />)
    await type(name(), 'Countess')
    rerender(<ProfileForm me={{ ...SAMPLE_ME, avatarUrl: null }} />)
    expect(name()).toHaveValue('Countess')
    expect(state.mutate).not.toHaveBeenCalled()
  })

  it('keeps what was typed while saving', async () => {
    let finish: () => void = () => {}
    state.mutate = vi.fn((_change: unknown, options: Options) => {
      finish = () => options.onSuccess({ ...SAMPLE_ME, displayName: 'Countess' })
    })
    render(<ProfileForm me={SAMPLE_ME} />)
    await type(name(), 'Countess')
    await save()
    await userEvent.type(name(), ' of Lovelace')
    finish()
    expect(name()).toHaveValue('Countess of Lovelace')
  })

  it('cannot be sent twice at once', async () => {
    state.isPending = true
    render(<ProfileForm me={SAMPLE_ME} />)
    expect(screen.getByRole('button', { name: 'Save changes' })).toBeDisabled()
    await userEvent.type(name(), '{Enter}')
    expect(state.mutate).not.toHaveBeenCalled()
  })
})
