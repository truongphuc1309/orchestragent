import { describe, expect, it } from 'vitest'
import { moveBy, rotate, scaleOf, sourceSquare, START, zoomTo, type Crop, type Size } from '@/features/profile/crop'

const WIDE: Size = { width: 1200, height: 600 }
const TALL: Size = { width: 600, height: 1200 }
const SMALL: Size = { width: 100, height: 50 }
const FAR = 100_000

/** True when the square lies inside the picture: then no empty area can show in the frame. */
function inside(picture: Size, crop: Crop): boolean {
  const { x, y, side } = sourceSquare(picture, crop)
  const slack = 1e-6
  return x >= -slack && y >= -slack && x + side <= picture.width + slack && y + side <= picture.height + slack
}

describe('the first position', () => {
  it.each([
    ['wide', WIDE, { x: 300, y: 0, side: 600 }],
    ['tall', TALL, { x: 0, y: 300, side: 600 }],
    ['small', SMALL, { x: 25, y: 0, side: 50 }],
  ])('shows the middle of a %s picture, its shorter side filling the frame', (_name, picture, square) => {
    expect(sourceSquare(picture, START)).toEqual(square)
    expect(Math.min(picture.width, picture.height) * scaleOf(picture, 1)).toBe(300)
  })
})

describe('moveBy', () => {
  it('moves the picture with the pointer', () => {
    const crop = moveBy(WIDE, START, 50, 0)
    expect(crop).toEqual({ ...START, x: 50 })
    // The picture went right, so the frame shows what is further left: 50 screen pixels are 100 of the picture.
    expect(sourceSquare(WIDE, crop)).toEqual({ x: 200, y: 0, side: 600 })
  })

  it('stops at the edges of the picture', () => {
    expect(sourceSquare(WIDE, moveBy(WIDE, START, FAR, FAR))).toEqual({ x: 0, y: 0, side: 600 })
    expect(sourceSquare(WIDE, moveBy(WIDE, START, -FAR, -FAR))).toEqual({ x: 600, y: 0, side: 600 })
    expect(sourceSquare(TALL, moveBy(TALL, START, FAR, -FAR))).toEqual({ x: 0, y: 600, side: 600 })
  })

  it.each([WIDE, TALL, SMALL])('never shows an empty area, at any zoom, turn and edge (%j)', (picture) => {
    for (const zoom of [1, 1.7, 3]) {
      let crop = zoomTo(picture, START, zoom)
      for (let turn = 0; turn < 4; turn += 1) {
        for (const [dx, dy] of [[FAR, FAR], [FAR, -FAR], [-FAR, FAR], [-FAR, -FAR]] as const) {
          expect(inside(picture, moveBy(picture, crop, dx, dy))).toBe(true)
        }
        crop = rotate(picture, crop)
      }
    }
  })
})

describe('zoomTo', () => {
  it('keeps the middle of the frame in the middle', () => {
    const moved = moveBy(WIDE, START, 40, 0)
    const before = sourceSquare(WIDE, moved)
    const after = sourceSquare(WIDE, zoomTo(WIDE, moved, 2))
    expect(after.side).toBe(300)
    expect(after.x + after.side / 2).toBeCloseTo(before.x + before.side / 2)
    expect(after.y + after.side / 2).toBeCloseTo(before.y + before.side / 2)
  })

  it('stays between 1 and 3', () => {
    expect(zoomTo(WIDE, START, 0.2).zoom).toBe(1)
    expect(zoomTo(WIDE, START, 9).zoom).toBe(3)
  })

  it('pulls a picture at its edge back when zooming out', () => {
    const corner = moveBy(WIDE, zoomTo(WIDE, START, 3), FAR, FAR)
    expect(inside(WIDE, zoomTo(WIDE, corner, 1))).toBe(true)
  })
})

describe('rotate', () => {
  it('is back where it was after four turns', () => {
    const crop = moveBy(WIDE, zoomTo(WIDE, START, 2), 30, -20)
    expect(rotate(WIDE, rotate(WIDE, rotate(WIDE, rotate(WIDE, crop))))).toEqual(crop)
  })

  it('keeps what is in the frame, and lets a wide picture move up and down afterwards', () => {
    const left = moveBy(WIDE, START, FAR, 0)
    const turned = rotate(WIDE, left)
    expect(turned).toEqual({ zoom: 1, turns: 1, x: 0, y: 150 })
    expect(sourceSquare(WIDE, turned)).toEqual(sourceSquare(WIDE, left))
    expect(sourceSquare(WIDE, moveBy(WIDE, turned, 0, -FAR))).toEqual({ x: 600, y: 0, side: 600 })
    expect(moveBy(WIDE, turned, 50, 0).x).toBe(0)
  })
})
