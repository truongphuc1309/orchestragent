import { describe, expect, it } from 'vitest'
import { skillText } from '@/test/fixtures'
import {
  MAX_SKILL_CONTENT,
  MAX_SKILL_DESCRIPTION,
  MAX_SKILL_FILE_BYTES,
  parseSkill,
  SKILL_TEMPLATE,
  skillFileProblem,
} from './skills'

function problemOf(content: string): string {
  const parsed = parseSkill(content)
  if (parsed.ok) {
    throw new Error('Expected a problem')
  }
  return parsed.problem
}

describe('parseSkill', () => {
  it('reads the name and description from the front matter', () => {
    expect(parseSkill(skillText('code-review', 'Reviews a change before it is merged'))).toEqual({
      ok: true,
      name: 'code-review',
      description: 'Reviews a change before it is merged',
    })
  })

  it('accepts the template a new skill starts with', () => {
    expect(parseSkill(SKILL_TEMPLATE)).toMatchObject({ ok: true, name: 'my-skill' })
  })

  it('accepts quoted values, Windows line breaks and extra fields', () => {
    const content = '---\r\nname: "api-docs"\r\ndescription: \'Writes docs: with a colon\'\r\nallowed-tools: Read\r\n---\r\nBody'

    expect(parseSkill(content)).toEqual({ ok: true, name: 'api-docs', description: 'Writes docs: with a colon' })
  })

  it('reads a folded block description as one line, like the server', () => {
    const content = '---\nname: release-notes\ndescription: >\n  Writes short release notes\n  from a list of changes.\n---\nBody'

    expect(parseSkill(content)).toEqual({
      ok: true,
      name: 'release-notes',
      description: 'Writes short release notes from a list of changes.',
    })
  })

  it('keeps the lines of a literal block description', () => {
    const content = '---\nname: notes\ndescription: |\n  First line.\n  Second line.\n---\nBody'

    expect(parseSkill(content)).toEqual({ ok: true, name: 'notes', description: 'First line.\nSecond line.' })
  })

  it('lets a plain value go on over indented lines', () => {
    const content = '---\nname: notes\ndescription: Writes notes\n  and tells everyone.\n---\nBody'

    expect(parseSkill(content)).toMatchObject({ ok: true, description: 'Writes notes and tells everyone.' })
  })

  it('does not count an empty block as a description', () => {
    expect(problemOf('---\nname: notes\ndescription: >\n---\nBody')).toContain('description')
  })

  it('reads keys the way the server does: with the exact spelling', () => {
    expect(problemOf('---\nName: notes\ndescription: d\n---\nBody')).toContain('name')
  })

  it('needs the opening --- line first', () => {
    expect(problemOf('name: x\ndescription: y')).toContain('Start the skill with a ---')
    expect(problemOf('\n---\nname: x\ndescription: y\n---')).toContain('Start the skill with a ---')
    expect(problemOf('')).toContain('Start the skill with a ---')
  })

  it('needs the closing --- line', () => {
    expect(problemOf('---\nname: x\ndescription: y\n')).toContain('closing ---')
  })

  it('needs a name and a description', () => {
    expect(problemOf('---\ndescription: y\n---')).toContain('name:')
    expect(problemOf('---\nname:\ndescription: y\n---')).toContain('name:')
    expect(problemOf('---\nname: x\n---')).toContain('description:')
    expect(problemOf('---\nname: x\ndescription:   \n---')).toContain('description:')
  })

  it('accepts only lowercase letters, digits and single hyphens in the name', () => {
    for (const name of ['Code-Review', 'code_review', 'code review', '-code', 'code-', 'code--review', 'é']) {
      expect(problemOf(skillText(name, 'd')), name).toContain('lowercase letters, digits and single hyphens')
    }
    for (const name of ['a', 'code-review-2', '2fast']) {
      expect(parseSkill(skillText(name, 'd')).ok, name).toBe(true)
    }
  })

  it('limits the name to 64 characters and the description to 1024', () => {
    expect(parseSkill(skillText('a'.repeat(64), 'd')).ok).toBe(true)
    expect(problemOf(skillText('a'.repeat(65), 'd'))).toContain('64 characters')
    expect(parseSkill(skillText('x', 'd'.repeat(MAX_SKILL_DESCRIPTION))).ok).toBe(true)
    expect(problemOf(skillText('x', 'd'.repeat(MAX_SKILL_DESCRIPTION + 1)))).toContain('1024 characters')
  })

  it('limits the whole text to 50,000 characters', () => {
    const body = 'x'.repeat(MAX_SKILL_CONTENT)

    expect(problemOf(skillText('x', 'd', body))).toContain('50000 characters')
    expect(parseSkill(skillText('x', 'd', 'x'.repeat(100))).ok).toBe(true)
  })
})

describe('skillFileProblem', () => {
  const file = (name: string, type = '', size = 10) => new File([new Uint8Array(size)], name, { type })

  it('accepts a Markdown file of a reasonable size', () => {
    expect(skillFileProblem(file('SKILL.md'))).toBeNull()
    expect(skillFileProblem(file('notes.MARKDOWN'))).toBeNull()
    expect(skillFileProblem(file('skill', 'text/markdown'))).toBeNull()
    expect(skillFileProblem(file('SKILL.md', 'text/markdown', MAX_SKILL_FILE_BYTES))).toBeNull()
  })

  it('refuses other files and large ones', () => {
    expect(skillFileProblem(file('skill.txt', 'text/plain'))).toBe('Choose a Markdown file (.md).')
    expect(skillFileProblem(file('logo.png', 'image/png'))).toBe('Choose a Markdown file (.md).')
    expect(skillFileProblem(file('SKILL.md', '', MAX_SKILL_FILE_BYTES + 1))).toBe('The file must be at most 50 KB.')
  })
})
