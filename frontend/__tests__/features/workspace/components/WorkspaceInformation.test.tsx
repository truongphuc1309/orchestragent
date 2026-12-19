import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { toast } from 'sonner'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AvatarCropDialog } from '@/features/profile'
import { WorkspaceInformation } from '@/features/workspace/components/WorkspaceInformation'
import type { Role, Workspace } from '@/features/workspace/schemas'
import { ApiError } from '@/shared/api/errors'
import { fail, fakeMutation, succeed, type FakeMutation } from '../../../support/mutation'
import { OTHER_WORKSPACE, SAMPLE_WORKSPACE } from '../../../support/samples'

const state = vi.hoisted(() => {
  const holder: { rename: FakeMutation | null; upload: FakeMutation | null; remove: FakeMutation | null } = {
    rename: null,
    upload: null,
    remove: null,
  }
  return holder
})

vi.mock('@/features/workspace/hooks', () => ({
  useRenameWorkspace: () => state.rename,
  useUploadWorkspaceAvatar: () => state.upload,
  useRemoveWorkspaceAvatar: () => state.remove,
}))
vi.mock('@/features/profile', () => ({
  AvatarCropDialog: vi.fn(() => <p>Crop dialog</p>),
  PICTURE_TYPES: ['image/png', 'image/jpeg', 'image/webp'],
  pictureError: (file: File) => (file.type === 'image/gif' ? 'Choose a PNG, JPG or WebP picture.' : null),
}))
vi.mock('@/features/workspace/components/WorkspaceAvatar', () => ({
  WorkspaceAvatar: ({ name, imageUrl }: { name: string; imageUrl: string | null }) => (
    <span>{`avatar ${name} ${imageUrl ?? 'letter'}`}</span>
  ),
}))
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }))

let rename: FakeMutation
let upload: FakeMutation
let remove: FakeMutation
const createObjectURL = vi.fn((file: File) => `blob:${file.name}`)
const revokeObjectURL = vi.fn()

beforeEach(() => {
  rename = fakeMutation()
  upload = fakeMutation()
  remove = fakeMutation()
  Object.assign(state, { rename, upload, remove })
  vi.mocked(AvatarCropDialog).mockClear()
  vi.mocked(toast.success).mockClear()
  Object.assign(URL, { createObjectURL, revokeObjectURL })
})

afterEach(() => {
  createObjectURL.mockClear()
  revokeObjectURL.mockClear()
})

function renderInfo(role: Role = 'owner', picture = false) {
  const workspace: Workspace = { ...(picture ? OTHER_WORKSPACE : SAMPLE_WORKSPACE), name: 'Acme', key: 'ACME', role }
  render(<WorkspaceInformation workspace={workspace} />)
  return workspace
}

const name = () => screen.getByRole('textbox', { name: 'Workspace name' })
const choose = (file: File) => userEvent.setup({ applyAccept: false }).upload(screen.getByLabelText('Choose a picture'), file)
const dialogProps = () => {
  const props = vi.mocked(AvatarCropDialog).mock.lastCall?.[0]
  if (props === undefined) throw new Error('the dialog is not open')
  return props
}

describe('WorkspaceInformation', () => {
  it('shows the picture, the name and the key that cannot change, with the address', () => {
    renderInfo()
    expect(screen.getByText('avatar Acme letter')).toBeInTheDocument()
    expect(screen.getByText('PNG, JPG or WebP, up to 2 MB.')).toBeInTheDocument()
    expect(name()).toHaveValue('Acme')
    const key = screen.getByRole('textbox', { name: 'Workspace key' })
    expect(key).toHaveValue('ACME')
    expect(key).toHaveAttribute('readonly')
    expect(key).toHaveAccessibleDescription(
      `The key is the workspace address (${window.location.host}/w/acme) and cannot be changed. Issue IDs come from each project’s own key.`,
    )
  })

  it('saves a new name', async () => {
    renderInfo()
    expect(screen.getByRole('button', { name: 'Save changes' })).toBeDisabled()
    await userEvent.clear(name())
    await userEvent.type(name(), ' Acme Inc ')
    await userEvent.click(screen.getByRole('button', { name: 'Save changes' }))
    expect(rename.mutate.mock.calls[0]?.[0]).toBe('Acme Inc')
    succeed(rename, { ...SAMPLE_WORKSPACE, name: 'Acme Inc' })
    expect(toast.success).toHaveBeenCalledWith('Workspace updated')
  })

  it('refuses an empty name, and shows a refused one', async () => {
    renderInfo()
    await userEvent.clear(name())
    await userEvent.click(screen.getByRole('button', { name: 'Save changes' }))
    expect(name()).toHaveAccessibleDescription('Workspace name is required.')
    expect(rename.mutate).not.toHaveBeenCalled()
    await userEvent.type(name(), 'X')
    await userEvent.click(screen.getByRole('button', { name: 'Save changes' }))
    fail(rename, new ApiError({ status: 400, code: 'workspace.name_invalid', detail: 'Name has a control character.' }))
    expect(name()).toHaveAccessibleDescription('Name has a control character.')
  })

  it('crops a chosen picture and uploads it', async () => {
    renderInfo()
    await choose(new File(['png'], 'logo.png', { type: 'image/png' }))
    expect(dialogProps().pictureUrl).toBe('blob:logo.png')
    const picture = new Blob(['cropped'])
    dialogProps().onSave(picture)
    expect(upload.mutate.mock.calls[0]?.[0]).toBe(picture)
    succeed(upload, SAMPLE_WORKSPACE)
    expect(toast.success).toHaveBeenCalledWith('Picture updated')
    expect(screen.queryByText('Crop dialog')).not.toBeInTheDocument()
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:logo.png')
  })

  it('refuses a wrong picture before cropping', async () => {
    renderInfo()
    await choose(new File(['gif'], 'a.gif', { type: 'image/gif' }))
    expect(screen.getByRole('alert')).toHaveTextContent('Choose a PNG, JPG or WebP picture.')
    expect(AvatarCropDialog).not.toHaveBeenCalled()
  })

  it("passes the server's refusal of the picture to the dialog", async () => {
    upload.error = new ApiError({ status: 400, code: 'avatar.too_large', detail: 'The picture is larger than 2 MB.' })
    renderInfo()
    await choose(new File(['png'], 'logo.png', { type: 'image/png' }))
    expect(dialogProps().error).toBe('The picture is larger than 2 MB.')
  })

  it('removes the picture', async () => {
    renderInfo('admin', true)
    await userEvent.click(screen.getByRole('button', { name: 'Remove' }))
    expect(remove.mutate).toHaveBeenCalledOnce()
    succeed(remove, SAMPLE_WORKSPACE)
    expect(toast.success).toHaveBeenCalledWith('Picture removed')
    expect(screen.getByRole('button', { name: 'Change' })).toHaveFocus()
  })

  it('shows a member the same fields, read only, without buttons', () => {
    renderInfo('member', true)
    expect(name()).toHaveAttribute('readonly')
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
    expect(screen.queryByLabelText('Choose a picture')).not.toBeInTheDocument()
  })
})
