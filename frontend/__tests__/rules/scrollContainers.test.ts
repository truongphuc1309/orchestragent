import { describe, expect, it } from 'vitest'

/**
 * Every element that scrolls its content (a board, a wide table, a code block) must also be positioned
 * (`relative`). Otherwise absolutely positioned children, such as `sr-only` texts, take the whole page as their
 * containing block, escape the scroll area and make the entire page scroll sideways (a v1 bug).
 */
const sources = import.meta.glob<string>('/src/**/*.tsx', { query: '?raw', import: 'default', eager: true })

/** Any class string (in className="..." or inside cn('...')) that scrolls on one or both axes. */
const SCROLLING = /(['"`])([^'"`]*\boverflow-(?:x-|y-)?auto\b[^'"`]*)\1/g

describe('scroll containers', () => {
  const files = Object.entries(sources)

  it('finds scrolling elements to check', () => {
    const found = files.flatMap(([, text]) => [...text.matchAll(SCROLLING)])
    expect(found.length).toBeGreaterThan(3)
  })

  it('makes every scrolling element the containing block of its content', () => {
    const offenders = files.flatMap(([path, text]) =>
      [...text.matchAll(SCROLLING)]
        .filter((match) => !/\b(?:relative|absolute|fixed|sticky)\b/.test(match[2] ?? ''))
        .map((match) => `${path}: ${match[2]}`),
    )
    expect(offenders).toEqual([])
  })
})
