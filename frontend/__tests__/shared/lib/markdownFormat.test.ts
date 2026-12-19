import { describe, expect, it } from 'vitest'
import { applyFormat, type Edit } from '@/shared/lib/markdownFormat'

/** The text with the selection written as [ and ]: the easiest way to read what an edit did. */
function show(edit: Edit): string {
  return `${edit.value.slice(0, edit.start)}[${edit.value.slice(edit.start, edit.end)}]${edit.value.slice(edit.end)}`
}

/** Applies a format to a text whose selection is written as [ and ]. */
function run(marked: string, format: Parameters<typeof applyFormat>[3]): string {
  const start = marked.indexOf('[')
  const end = marked.indexOf(']') - 1
  const value = marked.replace('[', '').replace(']', '')
  return show(applyFormat(value, start, end, format))
}

describe('markdown formatting', () => {
  describe('bold, italic and code', () => {
    it('wraps the selection and keeps it selected', () => {
      expect(run('say [hello] now', 'bold')).toBe('say **[hello]** now')
      expect(run('say [hello] now', 'italic')).toBe('say _[hello]_ now')
      expect(run('say [hello] now', 'code')).toBe('say `[hello]` now')
    })

    it('puts the cursor between the markers when nothing is selected', () => {
      expect(run('say [] now', 'bold')).toBe('say **[]** now')
    })

    it('takes the markers off when the selection is already wrapped', () => {
      expect(run('say **[hello]** now', 'bold')).toBe('say [hello] now')
    })

    it('takes the markers off when the selection includes them', () => {
      expect(run('say [**hello**] now', 'bold')).toBe('say [hello] now')
    })

    it('does not mistake a single marker for a pair', () => {
      expect(run('a *[b]* c', 'bold')).toBe('a ***[b]*** c')
    })

    it('turns a selection over several lines into a fenced block', () => {
      expect(run('[one\ntwo]', 'code')).toBe('```\n[one\ntwo]\n```')
      expect(run('before\n[one\ntwo]\nafter', 'code')).toBe('before\n```\n[one\ntwo]\n```\nafter')
    })
  })

  describe('links', () => {
    it('makes the selected words the text and selects the address to type', () => {
      expect(run('see [the docs] please', 'link')).toBe('see [the docs]([https://]) please')
    })

    it('inserts an empty link when nothing is selected', () => {
      expect(run('[]', 'link')).toBe('[link text]([https://])')
    })

    it('makes a selected address the target of a link', () => {
      expect(run('go [https://example.com] now', 'link')).toBe('go [[link text]](https://example.com) now')
    })
  })

  describe('lists and quotes', () => {
    it('adds a bullet to every selected line', () => {
      expect(run('[a\nb]\nc', 'bullets')).toBe('[- a\n- b]\nc')
    })

    it('numbers the lines', () => {
      expect(run('[a\nb\nc]', 'numbers')).toBe('[1. a\n2. b\n3. c]')
    })

    it('quotes the lines', () => {
      expect(run('[a\nb]', 'quote')).toBe('[> a\n> b]')
    })

    it('takes the prefix off when every line already has it', () => {
      expect(run('[- a\n- b]', 'bullets')).toBe('[a\nb]')
      expect(run('[1. a\n2. b]', 'numbers')).toBe('[a\nb]')
    })

    it('adds the prefix to all lines when only some have it', () => {
      expect(run('[- a\nb]', 'bullets')).toBe('[- a\n- b]')
    })

    it('turns a bullet list into a numbered one instead of stacking prefixes', () => {
      expect(run('[- a\n- b]', 'numbers')).toBe('[1. a\n2. b]')
    })

    it('changes only the line of the cursor when nothing is selected, and keeps the cursor in place', () => {
      expect(run('one\ntw[]o\nthree', 'bullets')).toBe('one\n- tw[]o\nthree')
    })

    it('makes a task list, also from a plain list, and back', () => {
      expect(run('[a\n- b]', 'tasks')).toBe('[- [ ] a\n- [ ] b]')
      expect(applyFormat('- [ ] a\n- [x] b', 0, 15, 'tasks').value).toBe('a\nb')
      expect(applyFormat('- [x] a', 0, 7, 'bullets').value).toBe('- a')
    })

    it('leaves blank lines alone and does not count them', () => {
      expect(run('[a\n\nb]', 'numbers')).toBe('[1. a\n\n2. b]')
    })

    it('does not mistake a dash or a number in the text for a list marker', () => {
      expect(run('[-5 degrees]', 'bullets')).toBe('[- -5 degrees]')
    })

    it('does not take in the next line when the selection ends right after a line break', () => {
      const value = 'a\nb\nc'
      // Selecting "a\n" (0 to 2) must change only the first line.
      expect(applyFormat(value, 0, 2, 'bullets').value).toBe('- a\nb\nc')
    })
  })
})
