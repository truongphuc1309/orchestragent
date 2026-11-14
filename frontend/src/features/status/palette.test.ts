/// <reference types="node" />
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { STATUS_PALETTE } from './palette'
import { STATUS_COLORS } from './schemas'

// Read from disk: the test setup turns stylesheets into nothing (css: false), so an import would be empty.
const css = readFileSync(`${process.cwd()}/src/index.css`, 'utf8')

/** The tokens a class such as bg-lozenge-orange or text-lozenge-orange-foreground stands for. */
function tokensOf(classes: string): string[] {
  return classes.split(' ').map((name) => name.replace(/^(bg|text)-/, ''))
}

describe('status palette', () => {
  it('has the nine colours the server accepts, each with a label, a lozenge and a dot', () => {
    expect(Object.keys(STATUS_PALETTE).sort()).toEqual([...STATUS_COLORS].sort())
    for (const color of STATUS_COLORS) {
      const entry = STATUS_PALETTE[color]
      expect(entry.label.length).toBeGreaterThan(0)
      expect(entry.lozenge).toMatch(/^bg-lozenge-\S+ text-lozenge-\S+-foreground$/)
      expect(entry.dot).toMatch(/^bg-lozenge-\S+-foreground$/)
    }
  })

  it('gives every colour its own look', () => {
    const lozenges = STATUS_COLORS.map((color) => STATUS_PALETTE[color].lozenge)
    expect(new Set(lozenges).size).toBe(STATUS_COLORS.length)
  })

  it('can read the tokens it checks', () => {
    expect(css).toContain('--lozenge-neutral:')
  })

  it('only uses colours that are tokens of index.css, in the light and the dark theme', () => {
    const darkStart = css.indexOf('.dark {')
    const light = css.slice(css.indexOf(':root {'), darkStart)
    const dark = css.slice(darkStart)
    for (const color of STATUS_COLORS) {
      const { lozenge, dot } = STATUS_PALETTE[color]
      for (const token of [...tokensOf(lozenge), ...tokensOf(dot)]) {
        // lozenge-orange-foreground: declared for Tailwind in @theme and given a value in both themes.
        expect(css, `--color-${token}`).toContain(`--color-${token}:`)
        expect(light, `--${token} (light)`).toContain(`--${token}:`)
        expect(dark, `--${token} (dark)`).toContain(`--${token}:`)
      }
    }
  })
})
