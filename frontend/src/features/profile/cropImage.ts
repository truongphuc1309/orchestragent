import { sourceSquare, type Crop } from './crop'

/** Width and height of the saved picture: sharp at every size the app shows, and under 2 MB whatever it holds. */
export const RESULT_SIZE = 512

/**
 * Draws what is inside the frame and gives it back as a PNG. The browser has already applied a photo's stored
 * orientation, and drawing again leaves hidden data (such as where the photo was taken) behind.
 */
export async function cropImage(image: HTMLImageElement, crop: Crop): Promise<Blob> {
  const canvas = document.createElement('canvas')
  canvas.width = RESULT_SIZE
  canvas.height = RESULT_SIZE
  const context = canvas.getContext('2d')
  if (context === null) throw new Error('This browser cannot draw pictures.')
  const { x, y, side } = sourceSquare({ width: image.naturalWidth, height: image.naturalHeight }, crop)
  const half = RESULT_SIZE / 2
  context.imageSmoothingQuality = 'high'
  context.translate(half, half)
  context.rotate((crop.turns * Math.PI) / 2)
  context.drawImage(image, x, y, side, side, -half, -half, RESULT_SIZE, RESULT_SIZE)
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => (blob === null ? reject(new Error('The picture could not be saved.')) : resolve(blob)), 'image/png')
  })
}
