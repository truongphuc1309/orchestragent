import { afterEach, describe, expect, it, vi } from 'vitest'
import { rotate, START } from '@/features/profile/crop'
import { cropImage, RESULT_SIZE } from '@/features/profile/cropImage'

const WIDE = { width: 1200, height: 600 }

/** jsdom draws nothing: a canvas that notes what it was asked. */
function fakeCanvas(blob: Blob | null) {
  const calls: unknown[][] = []
  const canvas = document.createElement('canvas')
  const context = {
    imageSmoothingQuality: 'low',
    translate: (...args: unknown[]) => calls.push(['translate', ...args]),
    rotate: (...args: unknown[]) => calls.push(['rotate', ...args]),
    drawImage: (_image: unknown, ...args: unknown[]) => calls.push(['drawImage', ...args]),
  }
  Object.defineProperty(canvas, 'getContext', { value: () => context })
  Object.defineProperty(canvas, 'toBlob', {
    value: (done: (result: Blob | null) => void, type: string) => {
      calls.push(['toBlob', type])
      done(blob)
    },
  })
  return { canvas, calls }
}

function picture() {
  const image = new Image()
  Object.defineProperty(image, 'naturalWidth', { value: WIDE.width })
  Object.defineProperty(image, 'naturalHeight', { value: WIDE.height })
  return image
}

afterEach(() => {
  vi.restoreAllMocks()
})

describe('cropImage', () => {
  it('draws the square inside the frame on 512 x 512 pixels and gives a PNG', async () => {
    const image = picture()
    const png = new Blob(['png'], { type: 'image/png' })
    const { canvas, calls } = fakeCanvas(png)
    vi.spyOn(document, 'createElement').mockReturnValue(canvas)
    await expect(cropImage(image, START)).resolves.toBe(png)
    expect(RESULT_SIZE).toBe(512)
    expect([canvas.width, canvas.height]).toEqual([512, 512])
    expect(calls).toEqual([
      ['translate', 256, 256],
      ['rotate', 0],
      ['drawImage', 300, 0, 600, 600, -256, -256, 512, 512],
      ['toBlob', 'image/png'],
    ])
  })

  it('turns the result as the person turned the picture', async () => {
    const image = picture()
    const { canvas, calls } = fakeCanvas(new Blob(['png']))
    vi.spyOn(document, 'createElement').mockReturnValue(canvas)
    await cropImage(image, rotate(WIDE, START))
    expect(calls[1]).toEqual(['rotate', Math.PI / 2])
  })

  it('fails when the browser gives no picture back', async () => {
    const image = picture()
    const { canvas } = fakeCanvas(null)
    vi.spyOn(document, 'createElement').mockReturnValue(canvas)
    await expect(cropImage(image, START)).rejects.toThrow('The picture could not be saved.')
  })

  it('fails when the browser cannot draw', async () => {
    const image = picture()
    const canvas = document.createElement('canvas')
    Object.defineProperty(canvas, 'getContext', { value: () => null })
    vi.spyOn(document, 'createElement').mockReturnValue(canvas)
    await expect(cropImage(image, START)).rejects.toThrow('This browser cannot draw pictures.')
  })
})
