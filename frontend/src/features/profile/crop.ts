/**
 * Where a picture lies behind the round frame of the "Edit avatar" dialog. Pure arithmetic: sizes in screen pixels
 * unless said otherwise, y grows downwards, and the picture always covers the whole frame.
 */
export const FRAME_SIZE = 300
export const MIN_ZOOM = 1
export const MAX_ZOOM = 3

export type Size = { width: number; height: number }

export type Crop = {
  /** 1 = the picture just covers the frame. */
  zoom: number
  /** Clockwise quarter turns: 0, 1, 2 or 3. */
  turns: number
  /** How far the picture's centre is from the frame's centre. */
  x: number
  y: number
}

/** The first position: centred, upright, as small as the frame allows. */
export const START: Crop = { zoom: MIN_ZOOM, turns: 0, x: 0, y: 0 }

/** Screen pixels per picture pixel. The shorter side fills the frame, whichever way the picture is turned. */
export function scaleOf(picture: Size, zoom: number): number {
  return (FRAME_SIZE / Math.min(picture.width, picture.height)) * zoom
}

function between(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

/** Pulls the picture back so that no empty area shows inside the frame. */
function cover(picture: Size, crop: Crop): Crop {
  const scale = scaleOf(picture, crop.zoom)
  const onItsSide = crop.turns % 2 === 1
  const spareX = Math.max(0, ((onItsSide ? picture.height : picture.width) * scale - FRAME_SIZE) / 2)
  const spareY = Math.max(0, ((onItsSide ? picture.width : picture.height) * scale - FRAME_SIZE) / 2)
  return { ...crop, x: between(crop.x, 0 - spareX, spareX), y: between(crop.y, 0 - spareY, spareY) }
}

export function moveBy(picture: Size, crop: Crop, dx: number, dy: number): Crop {
  return cover(picture, { ...crop, x: crop.x + dx, y: crop.y + dy })
}

/** Zooms around the middle of the frame: what is there stays there. */
export function zoomTo(picture: Size, crop: Crop, zoom: number): Crop {
  const next = between(zoom, MIN_ZOOM, MAX_ZOOM)
  const ratio = next / crop.zoom
  return cover(picture, { ...crop, zoom: next, x: crop.x * ratio, y: crop.y * ratio })
}

/** A quarter turn clockwise around the middle of the frame. */
export function rotate(picture: Size, crop: Crop): Crop {
  return cover(picture, { ...crop, turns: (crop.turns + 1) % 4, x: 0 - crop.y, y: crop.x })
}

/** The square of the picture inside the frame, in pixels of the picture before any turn. */
export function sourceSquare(picture: Size, crop: Crop): { x: number; y: number; side: number } {
  const scale = scaleOf(picture, crop.zoom)
  const side = FRAME_SIZE / scale
  // From the picture's centre to the frame's centre, then turned back.
  let dx = 0 - crop.x / scale
  let dy = 0 - crop.y / scale
  for (let turn = 0; turn < crop.turns; turn += 1) [dx, dy] = [dy, 0 - dx]
  return { x: (picture.width - side) / 2 + dx, y: (picture.height - side) / 2 + dy, side }
}
