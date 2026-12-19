import { Minus, Plus, RotateCw } from 'lucide-react'
import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type RefObject } from 'react'
import { Notice } from '@/shared/components/Notice'
import { Button } from '@/shared/ui/button'
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/shared/ui/dialog'
import { FRAME_SIZE, MAX_ZOOM, MIN_ZOOM, moveBy, rotate, scaleOf, START, zoomTo, type Crop, type Size } from '../crop'
import { cropImage } from '../cropImage'

const ZOOM_STEP = 0.25
const KEY_STEP = 10
const ARROWS: Partial<Record<string, readonly [number, number]>> = {
  ArrowLeft: [-KEY_STEP, 0],
  ArrowRight: [KEY_STEP, 0],
  ArrowUp: [0, -KEY_STEP],
  ArrowDown: [0, KEY_STEP],
}

/**
 * "Edit avatar": the person moves, zooms and turns the chosen picture behind a round frame. Mount it with one picture
 * and unmount it to close. `onSave` gets what is inside the frame, as a PNG; while `saving` the dialog stays.
 */
export function AvatarCropDialog({
  pictureUrl,
  saving,
  error,
  onSave,
  onClose,
  returnFocusTo,
}: {
  /** Address of the chosen file in this browser (an object URL). */
  pictureUrl: string
  saving: boolean
  /** Why the last try to save failed, or null. */
  error: string | null
  onSave: (picture: Blob) => void
  onClose: () => void
  /** Gets the keyboard focus when the dialog is gone: it was opened by the file picker, not by a button it knows. */
  returnFocusTo: RefObject<HTMLElement | null>
}) {
  const image = useRef<HTMLImageElement>(null)
  const stage = useRef<HTMLDivElement>(null)
  const dragFrom = useRef<{ x: number; y: number } | null>(null)
  const [picture, setPicture] = useState<Size | null>(null)
  const [crop, setCrop] = useState(START)
  const [problem, setProblem] = useState<string | null>(null)
  const ready = picture !== null && !saving

  function change(next: (picture: Size, crop: Crop) => Crop) {
    if (ready) setCrop((current) => next(picture, current))
  }

  useEffect(() => {
    const element = stage.current
    if (!ready || element === null) return
    // Not onWheel: React listens passively, and the page behind must not scroll.
    const zoom = (event: WheelEvent) => {
      event.preventDefault()
      setCrop((current) => zoomTo(picture, current, current.zoom * Math.exp(event.deltaY * -0.002)))
    }
    element.addEventListener('wheel', zoom, { passive: false })
    return () => element.removeEventListener('wheel', zoom)
  }, [ready, picture])

  function move(event: PointerEvent) {
    const from = dragFrom.current
    if (from === null) return
    const to = { x: event.clientX, y: event.clientY }
    dragFrom.current = to
    change((size, current) => moveBy(size, current, to.x - from.x, to.y - from.y))
  }

  function moveWithKeys(event: KeyboardEvent) {
    const step = event.target === event.currentTarget ? ARROWS[event.key] : undefined
    if (step === undefined) return
    event.preventDefault()
    change((size, current) => moveBy(size, current, step[0], step[1]))
  }

  async function save() {
    if (!ready || image.current === null) return
    setProblem(null)
    try {
      onSave(await cropImage(image.current, crop))
    } catch {
      setProblem('This picture could not be edited. Choose another one.')
    }
  }

  const scale = picture === null ? 0 : scaleOf(picture, crop.zoom)
  const message = problem ?? error

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !saving) onClose()
      }}
    >
      <DialogContent
        className="sm:max-w-[560px]"
        onCloseAutoFocus={(event) => {
          event.preventDefault()
          returnFocusTo.current?.focus()
        }}
      >
        <DialogHeader>
          <DialogTitle>Edit avatar</DialogTitle>
          <DialogDescription className="sr-only">
            Drag the picture, or use the arrow keys on it, to choose what is inside the round frame.
          </DialogDescription>
        </DialogHeader>
        <DialogBody className="flex flex-col gap-4">
          <div className="relative">
            <div
              ref={stage}
              role="group"
              aria-label="Picture position"
              tabIndex={0}
              onKeyDown={moveWithKeys}
              onPointerDown={(event) => {
                event.currentTarget.setPointerCapture(event.pointerId)
                dragFrom.current = { x: event.clientX, y: event.clientY }
              }}
              onPointerMove={move}
              onPointerUp={() => (dragFrom.current = null)}
              onPointerCancel={() => (dragFrom.current = null)}
              className="relative h-[420px] cursor-move touch-none overflow-hidden rounded-md bg-crop-stage outline-none select-none focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring"
            >
              <img
                ref={image}
                src={pictureUrl}
                alt=""
                draggable={false}
                onLoad={(event) =>
                  setPicture({ width: event.currentTarget.naturalWidth, height: event.currentTarget.naturalHeight })
                }
                onError={() => setProblem('This file could not be read as a picture. Choose another one.')}
                style={{
                  width: (picture?.width ?? 0) * scale,
                  height: (picture?.height ?? 0) * scale,
                  transform: `translate(-50%, -50%) translate(${crop.x}px, ${crop.y}px) rotate(${crop.turns * 90}deg)`,
                }}
                className="absolute top-1/2 left-1/2 max-w-none"
              />
              <div
                aria-hidden="true"
                style={{ width: FRAME_SIZE, height: FRAME_SIZE }}
                className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full border border-crop-frame shadow-[0_0_0_999px_var(--crop-dim)]"
              />
            </div>
            <Button
              size="icon"
              aria-label="Rotate"
              title="Rotate"
              disabled={!ready}
              onClick={() => change(rotate)}
              className="absolute top-3 right-3 bg-crop-control text-crop-control-foreground hover:bg-crop-stage"
            >
              <RotateCw aria-hidden="true" />
            </Button>
          </div>
          <div className="flex items-center gap-3">
            <Button
              variant="subtle"
              size="icon"
              aria-label="Zoom out"
              disabled={!ready}
              onClick={() => change((size, current) => zoomTo(size, current, current.zoom - ZOOM_STEP))}
            >
              <Minus aria-hidden="true" />
            </Button>
            <input
              type="range"
              aria-label="Zoom"
              min={MIN_ZOOM}
              max={MAX_ZOOM}
              step={0.01}
              value={crop.zoom}
              aria-valuetext={`${Math.round(crop.zoom * 100)}%`}
              disabled={!ready}
              onChange={(event) => {
                const zoom = event.target.valueAsNumber
                change((size, current) => zoomTo(size, current, zoom))
              }}
              className="min-w-0 flex-1 rounded-sm accent-primary outline-offset-2 focus-visible:outline-2 focus-visible:outline-ring"
            />
            <Button
              variant="subtle"
              size="icon"
              aria-label="Zoom in"
              disabled={!ready}
              onClick={() => change((size, current) => zoomTo(size, current, current.zoom + ZOOM_STEP))}
            >
              <Plus aria-hidden="true" />
            </Button>
          </div>
          {message !== null && <Notice tone="danger">{message}</Notice>}
        </DialogBody>
        <DialogFooter className="justify-between">
          <Button variant="subtle" disabled={!ready} onClick={() => setCrop(START)}>
            Reset
          </Button>
          <div className="flex gap-2">
            <Button disabled={saving} onClick={onClose}>
              Cancel
            </Button>
            <Button variant="primary" loading={saving} disabled={!ready} onClick={() => void save()}>
              Save
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
