import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { toast } from 'sonner'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AvatarCropDialog } from '@/features/profile/components/AvatarCropDialog'
import { AvatarField } from '@/features/profile/components/AvatarField'
import { ApiError } from '@/shared/api/errors'
import { UserAvatar } from '@/shared/components/UserAvatar'
import { SAMPLE_ME } from '../../../support/samples'

type Options = { onSuccess?: () => void; onError?: () => void }

const state = vi.hoisted(() => {
  const holder: {
    upload: ReturnType<typeof vi.fn>
    reset: ReturnType<typeof vi.fn>
    uploadError: Error | null
    uploading: boolean
    remove: ReturnType<typeof vi.fn>
  } = { upload: vi.fn(), reset: vi.fn(), uploadError: null, uploading: false, remove: vi.fn() }
  return holder
})

vi.mock('@/features/profile/hooks', () => ({
  useUploadAvatar: () => ({
    mutate: state.upload,
    reset: state.reset,
    error: state.uploadError,
    isPending: state.uploading,
  }),
  useRemoveAvatar: () => ({ mutate: state.remove, isPending: false }),
}))
vi.mock('@/features/profile/components/AvatarCropDialog', () => ({
  AvatarCropDialog: vi.fn(() => <p>Crop dialog</p>),
}))
vi.mock('@/shared/components/UserAvatar', () => ({ UserAvatar: vi.fn(() => <span>Picture</span>) }))

const createObjectURL = vi.fn((file: File) => `blob:${file.name}`)
const revokeObjectURL = vi.fn()
const WITHOUT_PICTURE = { ...SAMPLE_ME, avatarUrl: null }

beforeEach(() => {
  state.upload = vi.fn()
  state.reset = vi.fn()
  state.remove = vi.fn()
  state.uploadError = null
  state.uploading = false
  vi.mocked(AvatarCropDialog).mockClear()
  vi.mocked(UserAvatar).mockClear()
  createObjectURL.mockClear()
  revokeObjectURL.mockClear()
  // jsdom has no object URLs.
  Object.assign(URL, { createObjectURL, revokeObjectURL })
})

afterEach(() => {
  vi.restoreAllMocks()
})

const photo = (type = 'image/png', bytes = 10) => new File([new Uint8Array(bytes)], 'me.png', { type })

/** Chooses a file the way the picker does; `accept` is only a hint there, so wrong types come through. */
async function choose(file: File) {
  await userEvent.setup({ applyAccept: false }).upload(screen.getByLabelText('Choose a picture'), file)
}

const dialogProps = () => {
  const props = vi.mocked(AvatarCropDialog).mock.lastCall?.[0]
  if (props === undefined) throw new Error('the dialog is not open')
  return props
}

describe('AvatarField', () => {
  it('shows the current picture, large, and what may be uploaded', () => {
    render(<AvatarField me={SAMPLE_ME} />)
    expect(vi.mocked(UserAvatar).mock.lastCall?.[0]).toEqual({
      name: 'Ana Silva',
      imageUrl: SAMPLE_ME.avatarUrl,
      size: 80,
    })
    expect(screen.getByText('PNG, JPG or WebP, up to 2 MB.')).toBeInTheDocument()
    expect(screen.getByLabelText('Choose a picture')).toHaveAttribute('accept', 'image/png,image/jpeg,image/webp')
  })

  it('opens the file picker from "Change"', async () => {
    const click = vi.spyOn(HTMLInputElement.prototype, 'click').mockImplementation(() => {})
    render(<AvatarField me={SAMPLE_ME} />)
    await userEvent.click(screen.getByRole('button', { name: 'Change' }))
    expect(click).toHaveBeenCalledOnce()
  })

  it('opens the dialog with the chosen file and uploads nothing yet', async () => {
    render(<AvatarField me={SAMPLE_ME} />)
    expect(screen.queryByText('Crop dialog')).not.toBeInTheDocument()
    await choose(photo())
    expect(dialogProps()).toMatchObject({ pictureUrl: 'blob:me.png', saving: false, error: null })
    expect(dialogProps().returnFocusTo.current).toBe(screen.getByRole('button', { name: 'Change' }))
    expect(state.reset).toHaveBeenCalledOnce()
    expect(state.upload).not.toHaveBeenCalled()
  })

  it.each([
    ['a GIF', photo('image/gif'), 'Choose a PNG, JPG or WebP picture.'],
    ['a file over 2 MB', photo('image/png', 2 * 1024 * 1024 + 1), 'The picture must be at most 2 MB.'],
  ])('refuses %s before the dialog', async (_name, file, message) => {
    render(<AvatarField me={SAMPLE_ME} />)
    await choose(file)
    expect(screen.getByRole('alert')).toHaveTextContent(message)
    expect(screen.queryByText('Crop dialog')).not.toBeInTheDocument()
    await choose(photo())
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('uploads what the dialog gives, then closes it and says so', async () => {
    const success = vi.spyOn(toast, 'success')
    const picture = new Blob(['png'])
    state.upload = vi.fn((_picture: Blob, options: Options) => options.onSuccess?.())
    render(<AvatarField me={SAMPLE_ME} />)
    await choose(photo())
    act(() => dialogProps().onSave(picture))
    expect(state.upload.mock.calls[0]?.[0]).toBe(picture)
    expect(screen.queryByText('Crop dialog')).not.toBeInTheDocument()
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:me.png')
    expect(success).toHaveBeenCalledWith('Avatar updated')
  })

  it.each([
    [
      'the reason of a refused picture',
      new ApiError({ status: 400, code: 'avatar.too_large', detail: 'Too large.' }),
      'Too large.',
    ],
    [
      'to try again when the storage is down',
      new ApiError({ status: 503, code: 'storage.unavailable', detail: 'x' }),
      'Could not save your picture. Try again in a moment.',
    ],
  ])('keeps the dialog open after a failed upload and tells %s', async (_name, error, message) => {
    const view = render(<AvatarField me={SAMPLE_ME} />)
    await choose(photo())
    state.uploadError = error
    view.rerender(<AvatarField me={SAMPLE_ME} />)
    expect(dialogProps().error).toBe(message)
    expect(vi.mocked(UserAvatar).mock.lastCall?.[0].imageUrl).toBe(SAMPLE_ME.avatarUrl)
  })

  it('tells the dialog while the upload runs', async () => {
    state.uploading = true
    render(<AvatarField me={SAMPLE_ME} />)
    await choose(photo())
    expect(dialogProps().saving).toBe(true)
  })

  it('uploads nothing when the dialog is closed, and takes the same file again', async () => {
    render(<AvatarField me={SAMPLE_ME} />)
    const file = photo()
    await choose(file)
    act(() => dialogProps().onClose())
    expect(screen.queryByText('Crop dialog')).not.toBeInTheDocument()
    expect(screen.getByLabelText('Choose a picture')).toHaveValue('')
    await choose(file)
    expect(screen.getByText('Crop dialog')).toBeInTheDocument()
    expect(state.upload).not.toHaveBeenCalled()
  })

  it('offers "Remove" only when there is a picture', () => {
    const view = render(<AvatarField me={WITHOUT_PICTURE} />)
    expect(screen.queryByRole('button', { name: 'Remove' })).not.toBeInTheDocument()
    view.rerender(<AvatarField me={SAMPLE_ME} />)
    expect(screen.getByRole('button', { name: 'Remove' })).toBeInTheDocument()
  })

  it('removes the picture at once and keeps the focus nearby', async () => {
    state.remove = vi.fn((_input: undefined, options: Options) => options.onSuccess?.())
    render(<AvatarField me={SAMPLE_ME} />)
    await userEvent.click(screen.getByRole('button', { name: 'Remove' }))
    expect(state.remove).toHaveBeenCalledOnce()
    expect(screen.getByRole('button', { name: 'Change' })).toHaveFocus()
  })

  it('says so when the picture could not be removed', async () => {
    const error = vi.spyOn(toast, 'error')
    state.remove = vi.fn((_input: undefined, options: Options) => options.onError?.())
    render(<AvatarField me={SAMPLE_ME} />)
    await userEvent.click(screen.getByRole('button', { name: 'Remove' }))
    expect(error).toHaveBeenCalledWith('Could not remove your picture. Try again in a moment.')
  })
})
