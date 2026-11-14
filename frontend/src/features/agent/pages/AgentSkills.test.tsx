import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { routes } from '@/app/routes'
import { ACME, ADA, agent, agentId, MIA, runtime, runtimeId, skill, skillId, skillText } from '@/test/fixtures'
import { fakeServer, json, noContent, problem, type RecordedRequest } from '@/test/fakeServer'
import { renderRoutes } from '@/test/render'
import type { Agent, Skill } from '../schemas'
import { SKILL_TEMPLATE } from '../skills'

const BASE = `/api/workspaces/${ACME.id}`
const SKILLS = (id: string) => `${BASE}/agents/${id}/skills`

const REVIEW = skill({ id: skillId(1), name: 'code-review', description: 'Reviews a change before it is merged' })
const DOCS = skill({ id: skillId(2), name: 'api-docs', description: 'Writes the API documentation' })

const BUILDER = agent({ id: agentId(1), name: 'Builder', skillCount: 2 })
const REVIEWER = agent({
  id: agentId(2),
  name: 'Reviewer',
  createdById: MIA.userId,
  createdByName: 'Mia',
  skillCount: 1,
})

type Handler = (request: RecordedRequest) => Response | Promise<Response>

function contentOf(request: RecordedRequest | undefined): unknown {
  const body = request?.body
  return typeof body === 'object' && body !== null && 'content' in body ? body.content : undefined
}

/**
 * The agents page; the fake server keeps the skills of each agent like the real one (the list is ordered by
 * name, a skill's name and description come from its text).
 */
function setup(options: { role?: 'owner' | 'member'; skills?: Skill[]; agents?: Agent[] } = {}, extra: Record<string, Handler> = {}) {
  const { role = 'owner', agents = [BUILDER, REVIEWER] } = options
  let skills = options.skills ?? [REVIEW, DOCS]
  const handlers: Record<string, Handler> = {
    'GET /api/me': () => json(200, ADA),
    'GET /api/workspaces': () => json(200, [{ ...ACME, role }]),
    [`GET ${BASE}/agents`]: () => json(200, agents),
    [`GET ${BASE}/runtimes`]: () => json(200, [runtime({ id: runtimeId(1) })]),
    [`GET ${SKILLS(BUILDER.id)}`]: () => json(200, [...skills].sort((a, b) => a.name.localeCompare(b.name))),
    [`GET ${SKILLS(REVIEWER.id)}`]: () => json(200, [REVIEW]),
    [`POST ${SKILLS(BUILDER.id)}`]: (request) => {
      const content = String(contentOf(request))
      const created = skill({ id: skillId(9), name: /name: (\S+)/.exec(content)?.[1] ?? 'x', content })
      skills = [...skills, created]
      return json(201, created)
    },
    [`PUT ${SKILLS(BUILDER.id)}/${REVIEW.id}`]: (request) => {
      const content = String(contentOf(request))
      const saved = { ...REVIEW, content, updatedAt: '2026-02-01T10:00:00Z' }
      skills = skills.map((candidate) => (candidate.id === REVIEW.id ? saved : candidate))
      return json(200, saved)
    },
    [`DELETE ${SKILLS(BUILDER.id)}/${DOCS.id}`]: () => {
      skills = skills.filter((candidate) => candidate.id !== DOCS.id)
      return noContent()
    },
    ...extra,
  }
  const server = fakeServer(handlers)
  renderRoutes(routes, ['/w/acme/agents'])
  return server
}

async function openSkills() {
  const user = userEvent.setup()
  await user.click(await screen.findByRole('button', { name: 'Edit Builder' }))
  const dialog = await screen.findByRole('dialog', { name: 'Edit agent' })
  await user.click(within(dialog).getByRole('tab', { name: 'Skills' }))
  await within(dialog).findByRole('list', { name: 'Skills' })
  return { user, dialog }
}

/** Replaces the text of the skill editor in one go (typing a whole SKILL.md key by key would be slow). */
function write(dialog: HTMLElement, text: string) {
  fireEvent.change(within(dialog).getByLabelText('Skill content'), { target: { value: text } })
}

function skillFile(text: string, name = 'SKILL.md', type = 'text/markdown') {
  return new File([text], name, { type })
}

describe('the skills of an agent', () => {
  beforeEach(() => {
    document.cookie = 'XSRF-TOKEN=test-token; path=/'
  })
  afterEach(() => {
    vi.unstubAllGlobals()
    document.cookie = 'XSRF-TOKEN=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/'
  })

  describe('the list', () => {
    it('shows each skill with its name, description and when it changed, ordered by name', async () => {
      setup()
      const { dialog } = await openSkills()

      const items = within(within(dialog).getByRole('list', { name: 'Skills' })).getAllByRole('listitem')
      expect(items).toHaveLength(2)
      expect(items[0]).toHaveTextContent('api-docs')
      expect(items[0]).toHaveTextContent('Writes the API documentation')
      expect(items[1]).toHaveTextContent('code-review')
      expect(items[1]).toHaveTextContent('Reviews a change before it is merged')
      expect(items[1]).toHaveTextContent('Updated Jan 9, 2026')
    })

    it('invites the user to add the first skill', async () => {
      setup({ skills: [] })
      const user = userEvent.setup()
      await user.click(await screen.findByRole('button', { name: 'Edit Builder' }))
      const dialog = await screen.findByRole('dialog', { name: 'Edit agent' })

      await user.click(within(dialog).getByRole('tab', { name: 'Skills' }))

      expect(await within(dialog).findByText('No skills yet. Add the first one.')).toBeInTheDocument()
    })

    it('offers a retry when the skills cannot be loaded', async () => {
      let healthy = false
      setup({}, { [`GET ${SKILLS(BUILDER.id)}`]: () => (healthy ? json(200, [REVIEW]) : problem(500, {})) })
      const user = userEvent.setup()
      await user.click(await screen.findByRole('button', { name: 'Edit Builder' }))
      const dialog = await screen.findByRole('dialog', { name: 'Edit agent' })
      await user.click(within(dialog).getByRole('tab', { name: 'Skills' }))

      expect(await within(dialog).findByRole('alert')).toHaveTextContent('Could not load the skills.')
      healthy = true
      await user.click(within(dialog).getByRole('button', { name: 'Try again' }))

      expect(await within(dialog).findByText('code-review')).toBeInTheDocument()
    })

    it('shows how many skills an agent has on its card', async () => {
      setup({ agents: [BUILDER, REVIEWER, agent({ id: agentId(3), name: 'Bare' })] })

      const builder = (await screen.findByRole('heading', { name: 'Builder' })).closest('li')
      expect(builder).toHaveTextContent('2 skills')
      expect(screen.getByRole('heading', { name: 'Reviewer' }).closest('li')).toHaveTextContent('1 skill')
      expect(screen.getByRole('heading', { name: 'Reviewer' }).closest('li')).not.toHaveTextContent('1 skills')
      expect(screen.getByRole('heading', { name: 'Bare' }).closest('li')).not.toHaveTextContent('skill')
    })
  })

  describe('adding a skill', () => {
    it('starts from a template, and a skill written in the editor is sent as it is', async () => {
      const server = setup()
      const { user, dialog } = await openSkills()

      await user.click(within(dialog).getByRole('button', { name: 'Add skill' }))
      expect(within(dialog).getByLabelText('Skill content')).toHaveValue(SKILL_TEMPLATE)
      expect(within(dialog).getByText(/Name: my-skill\./)).toBeInTheDocument()
      const text = skillText('release-notes', 'Writes release notes from merged changes')
      write(dialog, text)
      expect(within(dialog).getByText(/Name: release-notes\. Description: Writes release notes/)).toBeInTheDocument()
      await user.click(within(dialog).getByRole('button', { name: 'Add skill' }))

      expect(await screen.findByText('Skill release-notes was added')).toBeInTheDocument()
      expect(contentOf(server.calls(`POST ${SKILLS(BUILDER.id)}`)[0])).toBe(text)
      const list = await within(dialog).findByRole('list', { name: 'Skills' })
      expect(within(list).getByText('release-notes')).toBeInTheDocument()
    })

    it('reads a .md file into the editor, where it can still be changed before it is saved', async () => {
      const server = setup()
      const { user, dialog } = await openSkills()
      await user.click(within(dialog).getByRole('button', { name: 'Add skill' }))
      const text = skillText('from-file', 'Came in as an upload', '# Upload\n\nSteps.\n')

      await user.upload(within(dialog).getByLabelText('Skill file'), skillFile(text))

      await waitFor(() => expect(within(dialog).getByLabelText('Skill content')).toHaveValue(text))
      expect(within(dialog).getByText(/Name: from-file\. Description: Came in as an upload/)).toBeInTheDocument()
      expect(server.calls(`POST ${SKILLS(BUILDER.id)}`)).toHaveLength(0)
      await user.click(within(dialog).getByRole('button', { name: 'Add skill' }))

      expect(await screen.findByText('Skill from-file was added')).toBeInTheDocument()
      expect(contentOf(server.calls(`POST ${SKILLS(BUILDER.id)}`)[0])).toBe(text)
    })

    it('refuses a file that is not Markdown or is too large, and leaves the editor alone', async () => {
      const user = userEvent.setup({ applyAccept: false })
      const server = setup()
      await user.click(await screen.findByRole('button', { name: 'Edit Builder' }))
      const dialog = await screen.findByRole('dialog', { name: 'Edit agent' })
      await user.click(within(dialog).getByRole('tab', { name: 'Skills' }))
      await user.click(await within(dialog).findByRole('button', { name: 'Add skill' }))
      const input = within(dialog).getByLabelText('Skill file')

      await user.upload(input, skillFile('hello', 'notes.txt', 'text/plain'))
      expect(await within(dialog).findByRole('alert')).toHaveTextContent('Choose a Markdown file (.md).')
      await user.upload(input, skillFile('x'.repeat(50 * 1024 + 1)))
      expect(await within(dialog).findByRole('alert')).toHaveTextContent('The file must be at most 50 KB.')

      expect(within(dialog).getByLabelText('Skill content')).toHaveValue(SKILL_TEMPLATE)
      expect(server.calls(`POST ${SKILLS(BUILDER.id)}`)).toHaveLength(0)
    })

    it('tells what is wrong with a skill without sending it', async () => {
      const server = setup()
      const { user, dialog } = await openSkills()
      await user.click(within(dialog).getByRole('button', { name: 'Add skill' }))
      write(dialog, 'Just some notes, no front matter.')
      // Until the person tries to save, the reason is a hint, not an alert.
      expect(within(dialog).queryByRole('alert')).not.toBeInTheDocument()

      await user.click(within(dialog).getByRole('button', { name: 'Add skill' }))

      expect(await within(dialog).findByRole('alert')).toHaveTextContent('Start the skill with a ---')
      write(dialog, skillText('Bad Name', 'd'))
      expect(within(dialog).getByRole('alert')).toHaveTextContent('lowercase letters, digits and single hyphens')
      expect(server.calls(`POST ${SKILLS(BUILDER.id)}`)).toHaveLength(0)
    })

    it('shows the reason when the server refuses the skill, and keeps the text', async () => {
      setup({}, { [`POST ${SKILLS(BUILDER.id)}`]: () => problem(409, { detail: 'The agent already has a skill called code-review', code: 'skill.name_taken' }) })
      const { user, dialog } = await openSkills()
      await user.click(within(dialog).getByRole('button', { name: 'Add skill' }))
      const text = skillText('code-review', 'Again')
      write(dialog, text)

      await user.click(within(dialog).getByRole('button', { name: 'Add skill' }))

      expect(await within(dialog).findByText('The agent already has a skill called code-review')).toBeInTheDocument()
      expect(within(dialog).getByLabelText('Skill content')).toHaveValue(text)
    })

    it('goes back to the list without saving when cancelled', async () => {
      const server = setup()
      const { user, dialog } = await openSkills()
      await user.click(within(dialog).getByRole('button', { name: 'Add skill' }))

      await user.click(within(dialog).getByRole('button', { name: 'Cancel' }))

      expect(await within(dialog).findByRole('list', { name: 'Skills' })).toBeInTheDocument()
      expect(server.calls(`POST ${SKILLS(BUILDER.id)}`)).toHaveLength(0)
    })

    it('stops offering to add a skill at twenty', async () => {
      const many = Array.from({ length: 20 }, (_, index) => skill({ id: skillId(index + 1), name: `skill-${index + 10}` }))
      setup({ skills: many })
      const { dialog } = await openSkills()

      expect(within(dialog).getByRole('button', { name: 'Add skill' })).toBeDisabled()
      expect(within(dialog).getByText('An agent can have at most 20 skills.')).toBeInTheDocument()
    })
  })

  describe('editing and deleting', () => {
    it('opens a skill with its text and saves the change', async () => {
      const server = setup()
      const { user, dialog } = await openSkills()

      await user.click(within(dialog).getByRole('button', { name: 'Edit skill code-review' }))
      expect(within(dialog).getByLabelText('Skill content')).toHaveValue(REVIEW.content)
      const text = skillText('code-review', 'Reviews every change twice')
      write(dialog, text)
      await user.click(within(dialog).getByRole('button', { name: 'Save skill' }))

      expect(await screen.findByText('Skill code-review was saved')).toBeInTheDocument()
      expect(contentOf(server.calls(`PUT ${SKILLS(BUILDER.id)}/${REVIEW.id}`)[0])).toBe(text)
      expect(await within(dialog).findByRole('list', { name: 'Skills' })).toBeInTheDocument()
    })

    it('asks before deleting a skill, then deletes it', async () => {
      const server = setup()
      const { user, dialog } = await openSkills()

      await user.click(within(dialog).getByRole('button', { name: 'Delete skill api-docs' }))
      const confirm = await screen.findByRole('dialog', { name: 'Delete the skill api-docs?' })
      expect(server.calls(`DELETE ${SKILLS(BUILDER.id)}/${DOCS.id}`)).toHaveLength(0)
      await user.click(within(confirm).getByRole('button', { name: 'Delete' }))

      expect(await screen.findByText('Skill api-docs was deleted')).toBeInTheDocument()
      expect(server.calls(`DELETE ${SKILLS(BUILDER.id)}/${DOCS.id}`)).toHaveLength(1)
      await waitFor(() => expect(within(dialog).queryByText('api-docs')).not.toBeInTheDocument())
    })

    it('does nothing when the deletion is cancelled', async () => {
      const server = setup()
      const { user, dialog } = await openSkills()

      await user.click(within(dialog).getByRole('button', { name: 'Delete skill api-docs' }))
      const confirm = await screen.findByRole('dialog', { name: 'Delete the skill api-docs?' })
      await user.click(within(confirm).getByRole('button', { name: 'Cancel' }))

      expect(server.requests.filter((request) => request.method === 'DELETE')).toEqual([])
      expect(within(dialog).getByText('api-docs')).toBeInTheDocument()
    })

    it('tells the user when the server refuses the deletion', async () => {
      setup({}, { [`DELETE ${SKILLS(BUILDER.id)}/${DOCS.id}`]: () => problem(409, { detail: 'An archived agent cannot be changed. Restore it first.' }) })
      const { user, dialog } = await openSkills()

      await user.click(within(dialog).getByRole('button', { name: 'Delete skill api-docs' }))
      await user.click(within(await screen.findByRole('dialog', { name: 'Delete the skill api-docs?' })).getByRole('button', { name: 'Delete' }))

      expect(await screen.findByText('An archived agent cannot be changed. Restore it first.')).toBeInTheDocument()
    })
  })

  describe('people who may not change the agent', () => {
    it('can read the skills but not change them', async () => {
      setup({ role: 'member' })
      const user = userEvent.setup()
      const card = (await screen.findByRole('heading', { name: 'Reviewer' })).closest('li')
      expect(card).not.toBeNull()
      if (card === null) {
        return
      }
      expect(within(card).queryByRole('button', { name: 'Edit Reviewer' })).not.toBeInTheDocument()

      await user.click(within(card).getByRole('button', { name: 'Skills of Reviewer' }))

      const dialog = await screen.findByRole('dialog', { name: 'Skills of Reviewer' })
      expect(await within(dialog).findByText('code-review')).toBeInTheDocument()
      expect(within(dialog).queryByRole('button', { name: 'Add skill' })).not.toBeInTheDocument()
      expect(within(dialog).queryByRole('button', { name: /Edit skill/ })).not.toBeInTheDocument()
      expect(within(dialog).queryByRole('button', { name: /Delete skill/ })).not.toBeInTheDocument()
    })

    it('has no skills button for an agent without skills', async () => {
      setup({ role: 'member', agents: [{ ...REVIEWER, skillCount: 0 }] })

      const card = (await screen.findByRole('heading', { name: 'Reviewer' })).closest('li')

      expect(card?.querySelector('button')).toBeNull()
    })

    it('has the skills of their own agent in the edit dialog, with the buttons to change them', async () => {
      setup({ role: 'member' })
      const { dialog } = await openSkills()

      expect(within(dialog).getByRole('button', { name: 'Add skill' })).toBeInTheDocument()
      expect(within(dialog).getByRole('button', { name: 'Edit skill code-review' })).toBeInTheDocument()
    })
  })
})
