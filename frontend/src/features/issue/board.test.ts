import { describe, expect, it } from 'vitest'
import type { Status } from '@/features/status/schemas'
import { DEFAULT_STATUSES, DONE, IN_PROGRESS, issue, issueId, status, statusId, statusRef, TODO } from '@/test/fixtures'
import { applyMove, boardColumns, column, dropInto, moveAcross, moveTarget, positionBetween, targetOf } from './board'
import type { Issue } from './schemas'

/** A status the workspace made up, between In Progress and Done. */
const REVIEW: Status = status({ id: statusId(10), name: 'Code review', color: 'orange', category: 'in_progress' })
const STATUSES = [TODO, IN_PROGRESS, REVIEW, DONE].map(statusRef)

function card(n: number, of: Status, position: number): Issue {
  return issue({ id: issueId(n), number: n, title: `Issue ${n}`, status: statusRef(of), position })
}

const A = card(1, TODO, 1024)
const B = card(2, TODO, 2048)
const C = card(3, TODO, 3072)
const X = card(4, IN_PROGRESS, 1024)
const Y = card(5, IN_PROGRESS, 2048)
const ALL = [A, B, C, X, Y]

describe('column', () => {
  it('lists one status from top to bottom, whatever order the server sent', () => {
    expect(column([C, X, A, Y, B], TODO.id).map((i) => i.number)).toEqual([1, 2, 3])
    expect(column([C, X, A, Y, B], IN_PROGRESS.id).map((i) => i.number)).toEqual([4, 5])
    expect(column(ALL, DONE.id)).toEqual([])
  })

  // Numbers count per project since step 13, so they cannot order issues of two projects: the older issue wins.
  it('breaks ties by creation time', () => {
    const older = { ...card(9, TODO, 5), createdAt: '2026-01-01T10:00:00Z' }
    const newer = { ...card(7, TODO, 5), createdAt: '2026-01-02T10:00:00Z' }
    expect(column([newer, older], TODO.id).map((i) => i.number)).toEqual([9, 7])
  })
})

describe('positionBetween', () => {
  it('matches the server arithmetic', () => {
    expect(positionBetween(null, null)).toBe(1024)
    expect(positionBetween(1024, 2048)).toBe(1536)
    expect(positionBetween(null, 1024)).toBe(0)
    expect(positionBetween(2048, null)).toBe(3072)
  })
})

describe('moveTarget', () => {
  const move = (activeId: string, overStatus: string, overId: string | null) =>
    moveTarget(ALL, STATUSES, activeId, overStatus, overId)

  it('moves a card down inside its column: it lands after the card it is dropped on', () => {
    expect(move(A.id, TODO.id, B.id)).toEqual({ statusId: TODO.id, aboveId: B.id, belowId: C.id })
    expect(move(A.id, TODO.id, C.id)).toEqual({ statusId: TODO.id, aboveId: C.id, belowId: null })
  })

  it('moves a card up inside its column: it lands before the card it is dropped on', () => {
    expect(move(C.id, TODO.id, A.id)).toEqual({ statusId: TODO.id, aboveId: null, belowId: A.id })
    expect(move(C.id, TODO.id, B.id)).toEqual({ statusId: TODO.id, aboveId: A.id, belowId: B.id })
  })

  it('moves a card into another column before the card it is dropped on', () => {
    expect(move(A.id, IN_PROGRESS.id, Y.id)).toEqual({ statusId: IN_PROGRESS.id, aboveId: X.id, belowId: Y.id })
    expect(move(A.id, IN_PROGRESS.id, X.id)).toEqual({ statusId: IN_PROGRESS.id, aboveId: null, belowId: X.id })
  })

  it('puts a card dropped on the column itself at the bottom', () => {
    expect(move(A.id, IN_PROGRESS.id, null)).toEqual({ statusId: IN_PROGRESS.id, aboveId: Y.id, belowId: null })
    expect(move(A.id, TODO.id, null)).toEqual({ statusId: TODO.id, aboveId: C.id, belowId: null })
  })

  it('puts a card dropped on an empty column alone in it, a custom one included', () => {
    expect(move(A.id, DONE.id, null)).toEqual({ statusId: DONE.id, aboveId: null, belowId: null })
    expect(move(A.id, REVIEW.id, null)).toEqual({ statusId: REVIEW.id, aboveId: null, belowId: null })
  })

  it('reports nothing to do when the card stays where it is', () => {
    expect(move(B.id, TODO.id, B.id)).toBeNull()
    // Dropped below the last card when it already is last, or on the card directly below it.
    expect(move(C.id, TODO.id, null)).toBeNull()
    // Dropping B on A is a real move (B goes above A); it is not the same as staying put.
    expect(move(B.id, TODO.id, A.id)).toEqual({ statusId: TODO.id, aboveId: null, belowId: A.id })
  })

  it('ignores a card that is not on the board', () => {
    expect(move(issueId(99), TODO.id, A.id)).toBeNull()
  })

  it('never names the dragged card as its own neighbour', () => {
    for (const target of [A, B, C, X, Y]) {
      for (const overStatus of [TODO.id, IN_PROGRESS.id, REVIEW.id, DONE.id]) {
        for (const over of [null, ...ALL.map((i) => i.id)]) {
          const result = move(target.id, overStatus, over)
          expect(result?.aboveId).not.toBe(target.id)
          expect(result?.belowId).not.toBe(target.id)
        }
      }
    }
  })
})

describe('the order shown while a card is dragged', () => {
  const START = boardColumns(ALL, STATUSES)

  it('has one column for every status, in the order of the statuses, empty ones too', () => {
    expect(Object.keys(START)).toEqual([TODO.id, IN_PROGRESS.id, REVIEW.id, DONE.id])
    expect(START[TODO.id]).toEqual([A.id, B.id, C.id])
    expect(START[IN_PROGRESS.id]).toEqual([X.id, Y.id])
    expect(START[REVIEW.id]).toEqual([])
    expect(START[DONE.id]).toEqual([])
  })

  it('leaves an issue whose status is not among the statuses off the board', () => {
    const columns = boardColumns(ALL, STATUSES.slice(0, 1))
    expect(Object.keys(columns)).toEqual([TODO.id])
    expect(columns[TODO.id]).toEqual([A.id, B.id, C.id])
  })

  it('moves a card dragged over another column into it at once, before or after the card it is over', () => {
    const before = moveAcross(START, A.id, IN_PROGRESS.id, Y.id)
    expect(before[IN_PROGRESS.id]).toEqual([X.id, A.id, Y.id])
    expect(before[TODO.id]).toEqual([B.id, C.id])

    expect(moveAcross(START, A.id, IN_PROGRESS.id, Y.id, true)[IN_PROGRESS.id]).toEqual([X.id, Y.id, A.id])
    expect(moveAcross(START, A.id, REVIEW.id, null)[REVIEW.id]).toEqual([A.id])
  })

  it('leaves a drag inside one column to the sortable animation, and says so by returning the same object', () => {
    expect(moveAcross(START, A.id, TODO.id, C.id)).toBe(START)
    expect(moveAcross(START, issueId(99), DONE.id, null)).toBe(START)
  })

  it('keeps the place the drag chose when the card is dropped on the background of its new column', () => {
    const dragged = moveAcross(START, A.id, IN_PROGRESS.id, Y.id)

    const dropped = dropInto(dragged, A.id, IN_PROGRESS.id, null, TODO.id)

    expect(dropped[IN_PROGRESS.id]).toEqual([X.id, A.id, Y.id])
    expect(targetOf(START, dropped, A.id)).toEqual({ statusId: IN_PROGRESS.id, aboveId: X.id, belowId: Y.id })
  })

  it('reorders inside the new column when the card is dropped on one of its cards', () => {
    const dragged = moveAcross(START, A.id, IN_PROGRESS.id, X.id)

    expect(dropInto(dragged, A.id, IN_PROGRESS.id, Y.id, TODO.id)[IN_PROGRESS.id]).toEqual([X.id, Y.id, A.id])
    expect(dropInto(dragged, A.id, IN_PROGRESS.id, A.id, TODO.id)).toBe(dragged)
  })

  it('reports nothing to do when a card dragged away comes back to its old place', () => {
    const away = moveAcross(START, B.id, REVIEW.id, null)
    const back = moveAcross(away, B.id, TODO.id, C.id)

    expect(back[TODO.id]).toEqual([A.id, B.id, C.id])
    expect(targetOf(START, back, B.id)).toBeNull()
  })

  it('works with just the three default statuses', () => {
    const columns = boardColumns(ALL, DEFAULT_STATUSES.map(statusRef))
    expect(Object.keys(columns)).toEqual([TODO.id, IN_PROGRESS.id, DONE.id])
  })
})

describe('applyMove', () => {
  it('shows the card in its new column and place straight away', () => {
    const moved = applyMove(ALL, C.id, { statusId: TODO.id, aboveId: A.id, belowId: B.id }, STATUSES)

    expect(column(moved, TODO.id).map((i) => i.number)).toEqual([1, 3, 2])
  })

  it('changes the status of a card moved elsewhere, with its name and colour, and leaves the others alone', () => {
    const moved = applyMove(ALL, A.id, { statusId: REVIEW.id, aboveId: null, belowId: null }, STATUSES)

    expect(moved.find((i) => i.id === A.id)?.status).toEqual(statusRef(REVIEW))
    expect(column(moved, TODO.id).map((i) => i.number)).toEqual([2, 3])
    expect(moved.find((i) => i.id === B.id)).toBe(B)
  })

  it('moves a card between two others of another column', () => {
    const moved = applyMove(ALL, A.id, { statusId: IN_PROGRESS.id, aboveId: X.id, belowId: Y.id }, STATUSES)

    expect(column(moved, IN_PROGRESS.id).map((i) => i.number)).toEqual([4, 1, 5])
  })

  it('ends what waited for a person when the status changes, and keeps it when the card stays in its column', () => {
    const waiting = { ...A, attention: 'review' as const }

    const elsewhere = applyMove([waiting, B], A.id, { statusId: DONE.id, aboveId: null, belowId: null }, STATUSES)
    const sameColumn = applyMove([waiting, B], A.id, { statusId: TODO.id, aboveId: B.id, belowId: null }, STATUSES)

    expect(elsewhere.find((i) => i.id === A.id)?.attention).toBeNull()
    expect(sameColumn.find((i) => i.id === A.id)?.attention).toBe('review')
  })

  it('keeps the old status until the server answers when the new one is not known', () => {
    const moved = applyMove(ALL, A.id, { statusId: statusId(99), aboveId: null, belowId: null }, STATUSES)

    expect(moved.find((i) => i.id === A.id)?.status).toEqual(statusRef(TODO))
  })

  it('does not change the list it was given', () => {
    const before = JSON.stringify(ALL)
    applyMove(ALL, A.id, { statusId: DONE.id, aboveId: null, belowId: null }, STATUSES)
    expect(JSON.stringify(ALL)).toBe(before)
  })
})
