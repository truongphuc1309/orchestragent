import type { Page } from '@playwright/test'

/** A real PNG of 1200 x 600 pixels, drawn by the browser: the left half red, the right half blue. */
export async function redAndBluePng(page: Page): Promise<Buffer> {
  const base64 = await page.evaluate(() => {
    const canvas = document.createElement('canvas')
    canvas.width = 1200
    canvas.height = 600
    const context = canvas.getContext('2d')
    if (!context) throw new Error('no canvas')
    context.fillStyle = 'rgb(255, 0, 0)'
    context.fillRect(0, 0, 600, 600)
    context.fillStyle = 'rgb(0, 0, 255)'
    context.fillRect(600, 0, 600, 600)
    return canvas.toDataURL('image/png').split(',')[1] ?? ''
  })
  return Buffer.from(base64, 'base64')
}

/** Loads a picture in the browser and names the colour at points given as fractions of its size. */
export async function coloursOf(page: Page, url: string, points: [number, number][]) {
  return page.evaluate(
    async ([address, at]) => {
      const picture = await createImageBitmap(await (await fetch(address)).blob())
      const canvas = new OffscreenCanvas(picture.width, picture.height)
      const context = canvas.getContext('2d')
      if (!context) throw new Error('no canvas')
      context.drawImage(picture, 0, 0)
      const colours = at.map(([x, y]) => {
        const [red = 0, , blue = 0] = context.getImageData(x * picture.width, y * picture.height, 1, 1).data
        return red > 200 && blue < 60 ? 'red' : blue > 200 && red < 60 ? 'blue' : 'other'
      })
      return { size: [picture.width, picture.height], colours }
    },
    [url, points] as const,
  )
}
