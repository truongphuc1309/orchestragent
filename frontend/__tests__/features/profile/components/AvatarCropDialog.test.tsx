import { createEvent, fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { AvatarCropDialog } from '@/features/profile/components/AvatarCropDialog'
import { cropImage } from '@/features/profile/cropImage'

vi.mock('@/features/profile/cropImage', () => ({ cropImage: vi.fn() }))

const PNG = new Blob(['png'], { type: 'image/png' })

// jsdom has no pointer capture.
Element.prototype.setPointerCapture = () => {}

beforeEach(() => {
  vi.mocked(cropImage).mockReset().mockResolvedValue(PNG)
})

type Props = Partial<Parameters<typeof AvatarCropDialog>[0]>

function dialog(props: Props = {}) {
  return (
    <AvatarCropDialog
      pictureUrl="blob:picture"
      saving={false}
      error={null}
      onSave={() => {}}
      onClose={() => {}}
      returnFocusTo={{ current: null }}
      {...props}
    />
  )
}

const stage = () => screen.getByRole('group', { name: 'Picture position' })
const slider = () => screen.getByRole('slider', { name: 'Zoom' })
const button = (label: string) => screen.getByRole('button', { name: label })

function picture(): HTMLImageElement {
  const image = stage().querySelector('img')
  if (image === null) throw new Error('no picture')
  return image
}

/** Opens the dialog and lets the browser "read" a picture of 1200 x 600 pixels. */
function open(props?: Props) {
  const view = render(dialog(props))
  const image = picture()
  Object.defineProperty(image, 'naturalWidth', { value: 1200 })
  Object.defineProperty(image, 'naturalHeight', { value: 600 })
  fireEvent.load(image)
  return view
}

/** Saves and returns the position the dialog would cut out. */
async function savedCrop() {
  await userEvent.click(button('Save'))
  return vi.mocked(cropImage).mock.lastCall?.[1]
}

describe('AvatarCropDialog', () => {
  it('shows the chosen picture just covering the frame', () => {
    open()
    expect(screen.getByRole('dialog', { name: 'Edit avatar' })).toBeInTheDocument()
    expect(picture()).toHaveAttribute('src', 'blob:picture')
    expect(picture()).toHaveStyle({ width: '600px', height: '300px' })
  })

  it('moves the picture with the pointer, and stops when it is released', async () => {
    open()
    fireEvent.pointerDown(stage(), { clientX: 100, clientY: 100 })
    fireEvent.pointerMove(stage(), { clientX: 130, clientY: 100 })
    fireEvent.pointerMove(stage(), { clientX: 150, clientY: 100 })
    fireEvent.pointerUp(stage())
    fireEvent.pointerMove(stage(), { clientX: 10, clientY: 100 })
    expect(await savedCrop()).toEqual({ zoom: 1, turns: 0, x: 50, y: 0 })
  })

  it('never moves the picture out of the frame', async () => {
    open()
    fireEvent.pointerDown(stage(), { clientX: 0, clientY: 0 })
    fireEvent.pointerMove(stage(), { clientX: 5000, clientY: 5000 })
    expect(await savedCrop()).toEqual({ zoom: 1, turns: 0, x: 150, y: 0 })
  })

  it('moves the picture with the arrow keys', async () => {
    open()
    await userEvent.click(button('Zoom in'))
    stage().focus()
    await userEvent.keyboard('{ArrowRight}{ArrowRight}{ArrowLeft}{ArrowDown}')
    expect(await savedCrop()).toEqual({ zoom: 1.25, turns: 0, x: 10, y: 10 })
    stage().focus()
    await userEvent.keyboard('{ArrowUp}{ArrowUp}')
    expect(await savedCrop()).toMatchObject({ y: -10 })
  })

  it('zooms with the buttons and the slider, within the limits', async () => {
    open()
    expect(slider()).toHaveValue('1')
    await userEvent.click(button('Zoom out'))
    expect(slider()).toHaveValue('1')
    await userEvent.click(button('Zoom in'))
    expect(slider()).toHaveValue('1.25')
    expect(slider()).toHaveAttribute('aria-valuetext', '125%')
    fireEvent.change(slider(), { target: { value: '3' } })
    await userEvent.click(button('Zoom in'))
    expect(await savedCrop()).toMatchObject({ zoom: 3 })
    expect(picture()).toHaveStyle({ width: '1800px', height: '900px' })
  })

  it('zooms with the wheel without scrolling the page', async () => {
    open()
    const wheel = createEvent.wheel(stage(), { deltaY: -200 })
    fireEvent(stage(), wheel)
    expect(wheel.defaultPrevented).toBe(true)
    expect((await savedCrop())?.zoom).toBeCloseTo(Math.exp(0.4))
  })

  it('turns the picture by a quarter', async () => {
    open()
    await userEvent.click(button('Rotate'))
    expect(await savedCrop()).toMatchObject({ turns: 1 })
    expect(picture().style.transform).toContain('rotate(90deg)')
  })

  it('goes back to the first position with Reset', async () => {
    open()
    await userEvent.click(button('Zoom in'))
    await userEvent.click(button('Rotate'))
    fireEvent.keyDown(stage(), { key: 'ArrowDown' })
    await userEvent.click(button('Reset'))
    expect(await savedCrop()).toEqual({ zoom: 1, turns: 0, x: 0, y: 0 })
  })

  it('hands over what is inside the frame', async () => {
    const onSave = vi.fn()
    open({ onSave })
    const image = picture()
    await userEvent.click(button('Save'))
    expect(vi.mocked(cropImage).mock.lastCall?.[0]).toBe(image)
    expect(onSave).toHaveBeenCalledExactlyOnceWith(PNG)
  })

  it.each([
    ['Cancel', () => userEvent.click(button('Cancel'))],
    ['the close button', () => userEvent.click(button('Close'))],
    ['Escape', () => userEvent.keyboard('{Escape}')],
  ])('closes with %s without saving', async (_name, close) => {
    const onSave = vi.fn()
    const onClose = vi.fn()
    open({ onSave, onClose })
    await close()
    expect(onClose).toHaveBeenCalledOnce()
    expect(onSave).not.toHaveBeenCalled()
  })

  it('gives the keyboard focus back when it is gone', async () => {
    const opener = document.createElement('button')
    document.body.append(opener)
    const view = open({ returnFocusTo: { current: opener } })
    expect(opener).not.toHaveFocus()
    view.unmount()
    await waitFor(() => expect(opener).toHaveFocus())
    opener.remove()
  })

  it('cannot save before the picture is read', () => {
    render(dialog())
    expect(button('Save')).toBeDisabled()
    expect(button('Cancel')).toBeEnabled()
  })

  it('says so when the file is not a picture, and saves nothing', () => {
    render(dialog())
    fireEvent.error(picture())
    expect(screen.getByRole('alert')).toHaveTextContent(
      'This file could not be read as a picture. Choose another one.',
    )
    expect(button('Save')).toBeDisabled()
  })

  it('says so when the picture cannot be cut out', async () => {
    const onSave = vi.fn()
    vi.mocked(cropImage).mockRejectedValue(new Error('no canvas'))
    open({ onSave })
    await userEvent.click(button('Save'))
    await waitFor(() =>
      expect(screen.getByRole('alert')).toHaveTextContent('This picture could not be edited. Choose another one.'),
    )
    expect(onSave).not.toHaveBeenCalled()
  })

  it('shows why the upload failed and keeps the position for another try', async () => {
    const view = open()
    await userEvent.click(button('Zoom in'))
    view.rerender(dialog({ error: 'Could not save your picture.' }))
    expect(screen.getByRole('alert')).toHaveTextContent('Could not save your picture.')
    expect(await savedCrop()).toMatchObject({ zoom: 1.25 })
  })

  it('waits for the upload: nothing can be changed or closed', async () => {
    const onClose = vi.fn()
    const view = open({ onClose })
    view.rerender(dialog({ onClose, saving: true }))
    expect(button('Save')).toBeDisabled()
    expect(button('Save')).toHaveAttribute('aria-busy', 'true')
    expect(button('Cancel')).toBeDisabled()
    expect(slider()).toBeDisabled()
    await userEvent.keyboard('{Escape}')
    expect(onClose).not.toHaveBeenCalled()
  })
})
