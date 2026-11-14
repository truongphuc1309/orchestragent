import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { z } from 'zod'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { routes } from '@/app/routes'
import type { Role } from '@/features/workspace/schemas'
import { ACME, ADA, DONE, IN_PROGRESS, status, statusId, TODO } from '@/test/fixtures'
import { fakeServer, json, noContent, problem } from '@/test/fakeServer'
import { renderRoutes } from '@/test/render'
import { statusCategorySchema, statusColorSchema, type Status } from '../schemas'

const createBody = z.object({ name: z.string(), color: statusColorSchema, category: statusCategorySchema })
const changesBody = z.object({
  name: z.string().optional(),
  color: statusColorSchema.optional(),
  category: statusCategorySchema.optional(),
})
const orderBody = z.object({ ids: z.array(z.string()) })

const BASE = `/api/workspaces/${ACME.id}/statuses`
const REVIEW = status({ id: statusId(10), name: 'Code review', color: 'orange', category: 'in_progress', issueCount: 2 })

/** Board order: To do, Code review, In Progress, Done. To do and Done are the only ones of their category. */
const INITIAL: Status[] = [{ ...TODO, issueCount: 3 }, REVIEW, IN_PROGRESS, { ...DONE, issueCount: 1 }]

type Handler = (request: { body: unknown }) => Response

/** A server that keeps the statuses, like the real one, so the page shows what a change did. */
function setup(role: Role, extra: Record<string, Handler> = {}) {
  let statuses: Status[] = INITIAL
  const server = fakeServer({
    'GET /api/me': () => json(200, ADA),
    'GET /api/workspaces': () => json(200, [{ ...ACME, role }]),
    [`GET ${BASE}`]: () => json(200, statuses),
    [`POST ${BASE}`]: (request) => {
      const created = status({ id: statusId(50), issueCount: 0, ...createBody.parse(request.body) })
      statuses = [...statuses, created]
      return json(201, created)
    },
    [`PATCH ${BASE}/${REVIEW.id}`]: (request) => {
      statuses = statuses.map((s) => (s.id === REVIEW.id ? { ...s, ...changesBody.parse(request.body) } : s))
      return json(200, statuses.find((s) => s.id === REVIEW.id))
    },
    [`PUT ${BASE}/order`]: (request) => {
      const { ids } = orderBody.parse(request.body)
      statuses = ids.flatMap((id) => statuses.filter((s) => s.id === id))
      return json(200, statuses)
    },
    [`DELETE ${BASE}/${REVIEW.id}?moveTo=${IN_PROGRESS.id}`]: () => {
      statuses = statuses
        .filter((s) => s.id !== REVIEW.id)
        .map((s) => (s.id === IN_PROGRESS.id ? { ...s, issueCount: s.issueCount + 2 } : s))
      return noContent()
    },
    [`DELETE ${BASE}/${IN_PROGRESS.id}`]: () => {
      statuses = statuses.filter((s) => s.id !== IN_PROGRESS.id)
      return noContent()
    },
    ...extra,
  })
  renderRoutes(routes, ['/w/acme/settings/statuses'])
  return server
}

/** The names in the list, from top to bottom. */
function rows(): string[] {
  return within(screen.getByRole('list', { name: 'Statuses' }))
    .getAllByRole('listitem')
    .map((row) => within(row).getAllByText(/./)[0]?.textContent ?? '')
}

function rowOf(name: string): HTMLElement {
  const row = within(screen.getByRole('list', { name: 'Statuses' }))
    .getAllByRole('listitem')
    .find((candidate) => within(candidate).queryByText(name, { selector: '[data-slot="badge"]' }) !== null)
  if (row === undefined) {
    throw new Error(`No row for ${name}`)
  }
  return row
}

describe('StatusesPage', () => {
  beforeEach(() => {
    document.cookie = 'XSRF-TOKEN=test-token; path=/'
  })
  afterEach(() => {
    vi.unstubAllGlobals()
    document.cookie = 'XSRF-TOKEN=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/'
  })

  describe('listing', () => {
    it('lists the statuses in board order with their category and number of issues', async () => {
      setup('owner')

      await screen.findByRole('list', { name: 'Statuses' })

      expect(rows()).toEqual(['To do', 'Code review', 'In Progress', 'Done'])
      expect(rowOf('Code review')).toHaveTextContent('In progress')
      expect(rowOf('Code review')).toHaveTextContent('2 issues')
      expect(rowOf('To do')).toHaveTextContent('3 issues')
      expect(rowOf('Done')).toHaveTextContent('1 issue')
      // Each status wears the colour the workspace chose.
      expect(within(rowOf('Code review')).getByText('Code review')).toHaveClass('bg-lozenge-orange')
    })

    it('explains what the three categories do for agents and the review', async () => {
      setup('owner')
      await screen.findByRole('list', { name: 'Statuses' })

      const categories = screen.getByRole('region', { name: 'Categories' })

      expect(categories).toHaveTextContent('first In progress status when an agent starts')
      expect(categories).toHaveTextContent('first Done status when its review is approved')
      expect(categories).toHaveTextContent('sent back from review returns to it')
    })

    it('is linked from the settings of the sidebar', async () => {
      setup('member')

      const link = await screen.findByRole('link', { name: 'Statuses' })

      expect(link).toHaveAttribute('href', '/w/acme/settings/statuses')
    })

    it('shows why the statuses could not be loaded and tries again', async () => {
      let healthy = false
      setup('owner', { [`GET ${BASE}`]: () => (healthy ? json(200, INITIAL) : problem(500, {})) })
      const user = userEvent.setup()

      expect(await screen.findByText('Could not load the statuses.')).toBeInTheDocument()
      healthy = true
      await user.click(screen.getByRole('button', { name: 'Try again' }))

      expect(await screen.findByRole('list', { name: 'Statuses' })).toBeInTheDocument()
    })
  })

  describe('as a member', () => {
    it('can only look: no way to add, edit, order or delete', async () => {
      setup('member')
      await screen.findByRole('list', { name: 'Statuses' })

      expect(rows()).toEqual(['To do', 'Code review', 'In Progress', 'Done'])
      expect(screen.queryByRole('button', { name: 'Add status' })).not.toBeInTheDocument()
      expect(screen.queryByRole('button', { name: /^Edit / })).not.toBeInTheDocument()
      expect(screen.queryByRole('button', { name: /^Delete / })).not.toBeInTheDocument()
      expect(screen.queryByRole('button', { name: /^Move / })).not.toBeInTheDocument()
      expect(screen.getByText('Only admins and owners can change the statuses.')).toBeInTheDocument()
    })
  })

  describe('adding', () => {
    it('adds a status with a name, a colour and a category', async () => {
      const server = setup('admin')
      const user = userEvent.setup()
      await screen.findByRole('list', { name: 'Statuses' })

      await user.click(screen.getByRole('button', { name: 'Add status' }))
      const dialog = await screen.findByRole('dialog', { name: 'Add status' })
      await user.type(within(dialog).getByLabelText('Name'), '  QA  ')
      await user.click(within(dialog).getByRole('radio', { name: 'Teal' }))
      await user.click(within(dialog).getByRole('combobox', { name: 'Category' }))
      await user.click(await screen.findByRole('option', { name: 'In progress' }))
      await user.click(within(dialog).getByRole('button', { name: 'Add status' }))

      await waitFor(() => expect(server.calls(`POST ${BASE}`)).toHaveLength(1))
      expect(server.calls(`POST ${BASE}`)[0]?.body).toEqual({ name: 'QA', color: 'teal', category: 'in_progress' })
      expect(await screen.findByText('Status "QA" was added')).toBeInTheDocument()
      await waitFor(() => expect(rows()).toEqual(['To do', 'Code review', 'In Progress', 'Done', 'QA']))
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    })

    it('starts as a gray To do status', async () => {
      const server = setup('owner')
      const user = userEvent.setup()
      await screen.findByRole('list', { name: 'Statuses' })

      await user.click(screen.getByRole('button', { name: 'Add status' }))
      const dialog = await screen.findByRole('dialog', { name: 'Add status' })
      await user.type(within(dialog).getByLabelText('Name'), 'Ideas')
      await user.click(within(dialog).getByRole('button', { name: 'Add status' }))

      await waitFor(() => expect(server.calls(`POST ${BASE}`)).toHaveLength(1))
      expect(server.calls(`POST ${BASE}`)[0]?.body).toEqual({ name: 'Ideas', color: 'gray', category: 'todo' })
    })

    it('does not send an empty name and says so', async () => {
      const server = setup('owner')
      const user = userEvent.setup()
      await screen.findByRole('list', { name: 'Statuses' })

      await user.click(screen.getByRole('button', { name: 'Add status' }))
      const dialog = await screen.findByRole('dialog', { name: 'Add status' })
      await user.type(within(dialog).getByLabelText('Name'), '   ')
      await user.click(within(dialog).getByRole('button', { name: 'Add status' }))

      expect(await within(dialog).findByText('Enter a name for the status')).toBeInTheDocument()
      expect(server.calls(`POST ${BASE}`)).toHaveLength(0)
    })

    it('shows the reason when the server refuses, for example a name that is taken, and keeps the dialog', async () => {
      setup('owner', {
        [`POST ${BASE}`]: () =>
          problem(409, { detail: 'A status called "QA" already exists', code: 'status.name_taken' }),
      })
      const user = userEvent.setup()
      await screen.findByRole('list', { name: 'Statuses' })

      await user.click(screen.getByRole('button', { name: 'Add status' }))
      const dialog = await screen.findByRole('dialog', { name: 'Add status' })
      await user.type(within(dialog).getByLabelText('Name'), 'QA')
      await user.click(within(dialog).getByRole('button', { name: 'Add status' }))

      expect(await within(dialog).findByRole('alert')).toHaveTextContent('A status called "QA" already exists')
      expect(screen.getByRole('dialog', { name: 'Add status' })).toBeInTheDocument()
    })
  })

  describe('editing', () => {
    it('renames and recolours a status, sending only what changed', async () => {
      const server = setup('owner')
      const user = userEvent.setup()
      await screen.findByRole('list', { name: 'Statuses' })

      await user.click(within(rowOf('Code review')).getByRole('button', { name: 'Edit Code review' }))
      const dialog = await screen.findByRole('dialog', { name: 'Edit status' })
      expect(within(dialog).getByLabelText('Name')).toHaveValue('Code review')
      expect(within(dialog).getByRole('radio', { name: 'Orange' })).toBeChecked()
      await user.clear(within(dialog).getByLabelText('Name'))
      await user.type(within(dialog).getByLabelText('Name'), 'Peer review')
      await user.click(within(dialog).getByRole('radio', { name: 'Pink' }))
      await user.click(within(dialog).getByRole('button', { name: 'Save' }))

      await waitFor(() => expect(server.calls(`PATCH ${BASE}/${REVIEW.id}`)).toHaveLength(1))
      expect(server.calls(`PATCH ${BASE}/${REVIEW.id}`)[0]?.body).toEqual({ name: 'Peer review', color: 'pink' })
      expect(await screen.findByText('Status saved')).toBeInTheDocument()
      await waitFor(() => expect(rows()).toEqual(['To do', 'Peer review', 'In Progress', 'Done']))
      expect(within(rowOf('Peer review')).getByText('Peer review')).toHaveClass('bg-lozenge-pink')
    })

    it('changes the category of a status when its category has another one', async () => {
      const server = setup('owner')
      const user = userEvent.setup()
      await screen.findByRole('list', { name: 'Statuses' })

      await user.click(within(rowOf('Code review')).getByRole('button', { name: 'Edit Code review' }))
      const dialog = await screen.findByRole('dialog', { name: 'Edit status' })
      await user.click(within(dialog).getByRole('combobox', { name: 'Category' }))
      await user.click(await screen.findByRole('option', { name: 'Done' }))
      await user.click(within(dialog).getByRole('button', { name: 'Save' }))

      await waitFor(() => expect(server.calls(`PATCH ${BASE}/${REVIEW.id}`)).toHaveLength(1))
      expect(server.calls(`PATCH ${BASE}/${REVIEW.id}`)[0]?.body).toEqual({ category: 'done' })
    })

    it('sends nothing when nothing changed', async () => {
      const server = setup('owner')
      const user = userEvent.setup()
      await screen.findByRole('list', { name: 'Statuses' })

      await user.click(within(rowOf('Code review')).getByRole('button', { name: 'Edit Code review' }))
      const dialog = await screen.findByRole('dialog', { name: 'Edit status' })
      await user.click(within(dialog).getByRole('button', { name: 'Save' }))

      await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
      expect(server.calls(`PATCH ${BASE}/${REVIEW.id}`)).toHaveLength(0)
    })

    it('cannot move the only status of a category to another category, and says why', async () => {
      setup('owner')
      const user = userEvent.setup()
      await screen.findByRole('list', { name: 'Statuses' })

      await user.click(within(rowOf('To do')).getByRole('button', { name: 'Edit To do' }))
      const dialog = await screen.findByRole('dialog', { name: 'Edit status' })

      expect(within(dialog).getByRole('combobox', { name: 'Category' })).toBeDisabled()
      expect(dialog).toHaveTextContent('the only To do status, and every category needs one')
    })

    it('shows the reason when the server refuses the change', async () => {
      setup('owner', {
        [`PATCH ${BASE}/${REVIEW.id}`]: () =>
          problem(409, { detail: 'A status called "Done" already exists', code: 'status.name_taken' }),
      })
      const user = userEvent.setup()
      await screen.findByRole('list', { name: 'Statuses' })

      await user.click(within(rowOf('Code review')).getByRole('button', { name: 'Edit Code review' }))
      const dialog = await screen.findByRole('dialog', { name: 'Edit status' })
      await user.clear(within(dialog).getByLabelText('Name'))
      await user.type(within(dialog).getByLabelText('Name'), 'Done')
      await user.click(within(dialog).getByRole('button', { name: 'Save' }))

      expect(await within(dialog).findByRole('alert')).toHaveTextContent('A status called "Done" already exists')
    })
  })

  describe('ordering', () => {
    it('moves a status up and down with the arrows, sending every ID in the new order', async () => {
      const server = setup('owner')
      const user = userEvent.setup()
      await screen.findByRole('list', { name: 'Statuses' })

      await user.click(within(rowOf('Code review')).getByRole('button', { name: 'Move Code review down' }))

      await waitFor(() => expect(server.calls(`PUT ${BASE}/order`)).toHaveLength(1))
      expect(server.calls(`PUT ${BASE}/order`)[0]?.body).toEqual({
        ids: [TODO.id, IN_PROGRESS.id, REVIEW.id, DONE.id],
      })
      await waitFor(() => expect(rows()).toEqual(['To do', 'In Progress', 'Code review', 'Done']))

      await user.click(within(rowOf('Code review')).getByRole('button', { name: 'Move Code review up' }))

      await waitFor(() => expect(server.calls(`PUT ${BASE}/order`)).toHaveLength(2))
      expect(server.calls(`PUT ${BASE}/order`)[1]?.body).toEqual({
        ids: [TODO.id, REVIEW.id, IN_PROGRESS.id, DONE.id],
      })
    })

    it('cannot move the first status up or the last one down', async () => {
      setup('owner')
      await screen.findByRole('list', { name: 'Statuses' })

      expect(screen.getByRole('button', { name: 'Move To do up' })).toBeDisabled()
      expect(screen.getByRole('button', { name: 'Move Done down' })).toBeDisabled()
      expect(screen.getByRole('button', { name: 'Move To do down' })).toBeEnabled()
    })

    it('tells when the order could not be changed', async () => {
      setup('owner', {
        [`PUT ${BASE}/order`]: () => problem(409, { detail: 'The statuses changed in the meantime', code: 'status.stale' }),
      })
      const user = userEvent.setup()
      await screen.findByRole('list', { name: 'Statuses' })

      await user.click(screen.getByRole('button', { name: 'Move Code review down' }))

      expect(await screen.findByText('The statuses changed in the meantime')).toBeInTheDocument()
      expect(rows()).toEqual(['To do', 'Code review', 'In Progress', 'Done'])
    })
  })

  describe('deleting', () => {
    it('asks where the issues go, and deletes only after one is chosen', async () => {
      const server = setup('owner')
      const user = userEvent.setup()
      await screen.findByRole('list', { name: 'Statuses' })

      await user.click(within(rowOf('Code review')).getByRole('button', { name: 'Delete Code review' }))
      const dialog = await screen.findByRole('dialog', { name: 'Delete Code review?' })
      expect(dialog).toHaveTextContent('2 issues are in this status')
      const confirm = within(dialog).getByRole('button', { name: 'Delete' })
      expect(confirm).toBeDisabled()

      await user.click(within(dialog).getByRole('combobox', { name: 'Move issues to' }))
      // Every other status is offered, but not the one that is deleted.
      const options = await screen.findAllByRole('option')
      expect(options.map((option) => option.textContent)).toEqual(['To do', 'In Progress', 'Done'])
      await user.click(screen.getByRole('option', { name: 'In Progress' }))
      expect(confirm).toBeEnabled()
      await user.click(confirm)

      await waitFor(() => expect(server.calls(`DELETE ${BASE}/${REVIEW.id}?moveTo=${IN_PROGRESS.id}`)).toHaveLength(1))
      expect(await screen.findByText('Status "Code review" was deleted')).toBeInTheDocument()
      await waitFor(() => expect(rows()).toEqual(['To do', 'In Progress', 'Done']))
      expect(rowOf('In Progress')).toHaveTextContent('2 issues')
    })

    it('deletes a status without issues straight away, with no place to move to', async () => {
      const server = setup('owner')
      const user = userEvent.setup()
      await screen.findByRole('list', { name: 'Statuses' })

      await user.click(within(rowOf('In Progress')).getByRole('button', { name: 'Delete In Progress' }))
      const dialog = await screen.findByRole('dialog', { name: 'Delete In Progress?' })
      expect(dialog).toHaveTextContent('No issue is in this status')
      expect(within(dialog).queryByRole('combobox')).not.toBeInTheDocument()
      await user.click(within(dialog).getByRole('button', { name: 'Delete' }))

      await waitFor(() => expect(server.calls(`DELETE ${BASE}/${IN_PROGRESS.id}`)).toHaveLength(1))
      await waitFor(() => expect(rows()).toEqual(['To do', 'Code review', 'Done']))
    })

    it('can be cancelled without a request', async () => {
      const server = setup('owner')
      const user = userEvent.setup()
      await screen.findByRole('list', { name: 'Statuses' })

      await user.click(within(rowOf('In Progress')).getByRole('button', { name: 'Delete In Progress' }))
      const dialog = await screen.findByRole('dialog', { name: 'Delete In Progress?' })
      await user.click(within(dialog).getByRole('button', { name: 'Cancel' }))

      await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
      expect(server.requests.filter((request) => request.method === 'DELETE')).toEqual([])
    })

    it('cannot delete the only status of a category, and explains it', async () => {
      const server = setup('owner')
      await screen.findByRole('list', { name: 'Statuses' })

      for (const name of ['To do', 'Done']) {
        const button = within(rowOf(name)).getByRole('button', { name: `Delete ${name}` })
        expect(button).toBeDisabled()
        expect(button).toHaveAttribute('title', 'Every category needs at least one status')
      }
      expect(rowOf('To do')).toHaveTextContent('The only To do status: it cannot be deleted.')
      expect(within(rowOf('Code review')).getByRole('button', { name: 'Delete Code review' })).toBeEnabled()
      expect(server.requests.filter((request) => request.method === 'DELETE')).toEqual([])
    })

    it('tells when the server refuses the deletion', async () => {
      setup('owner', {
        [`DELETE ${BASE}/${IN_PROGRESS.id}`]: () =>
          problem(409, { detail: 'Every category needs at least one status', code: 'status.last_in_category' }),
      })
      const user = userEvent.setup()
      await screen.findByRole('list', { name: 'Statuses' })

      await user.click(within(rowOf('In Progress')).getByRole('button', { name: 'Delete In Progress' }))
      const dialog = await screen.findByRole('dialog', { name: 'Delete In Progress?' })
      await user.click(within(dialog).getByRole('button', { name: 'Delete' }))

      expect(await screen.findByText('Every category needs at least one status', { selector: 'li *' })).toBeInTheDocument()
      await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    })
  })
})
