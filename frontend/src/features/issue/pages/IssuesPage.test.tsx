import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { z } from 'zod'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { routes } from '@/app/routes'
import {
  ACM_PROJECT,
  ACME,
  ADA,
  agent,
  agentId,
  DEFAULT_STATUSES,
  DONE,
  IN_PROGRESS,
  issue,
  issueId,
  member,
  MIA,
  project,
  projectId,
  status,
  statusId,
  statusRef,
  TODO,
} from '@/test/fixtures'
import type { Agent } from '@/features/agent/schemas'
import { fakeServer, json, problem } from '@/test/fakeServer'
import { stubImagesAsLoaded } from '@/test/images'
import { renderRoutes } from '@/test/render'
import { NO_FILTERS, useIssueViewStore } from '../filters'
import { prioritySchema, type Actor, type Issue } from '../schemas'

const MEMBERS = [member({ userId: ADA.id, name: 'ada', role: 'owner' }), member({ userId: MIA.userId, name: 'Mia' })]

const PLAN = issue({ id: issueId(1), number: 1, title: 'Write the plan', status: statusRef(TODO), position: 1024, priority: 'high' })
const LOGIN = issue({
  id: issueId(2),
  number: 2,
  title: 'Fix the login',
  status: statusRef(TODO),
  position: 512,
  assignee: { type: 'member', id: MIA.userId, name: 'Mia', avatarUrl: null },
})

const ISSUES: Issue[] = [
  PLAN,
  LOGIN,
  issue({ id: issueId(3), number: 3, title: 'Ship it', status: statusRef(DONE), position: 1024, priority: 'urgent' }),
  issue({ id: issueId(4), number: 4, title: 'Dropped idea', status: statusRef(DONE), position: 2048 }),
]

const ISSUES_PATH = `/api/workspaces/${ACME.id}/issues`
const LIST = `GET ${ISSUES_PATH}?limit=500`
const AGENTS = `GET /api/workspaces/${ACME.id}/agents`
/** No agents unless a test puts some here. */
let AGENTS_LIST: Agent[] = []

const ACTIVE_PROJECTS = `GET /api/workspaces/${ACME.id}/projects`

function baseHandlers(items: Issue[] = ISSUES, total = items.length) {
  return {
    'GET /api/me': () => json(200, ADA),
    'GET /api/workspaces': () => json(200, [ACME]),
    [`GET /api/workspaces/${ACME.id}/members`]: () => json(200, MEMBERS),
    [AGENTS]: () => json(200, AGENTS_LIST),
    [LIST]: () => json(200, { items, total }),
    [`GET /api/workspaces/${ACME.id}/projects?includeArchived=true`]: () => json(200, [ACM_PROJECT]),
    [ACTIVE_PROJECTS]: () => json(200, [ACM_PROJECT]),
  }
}

/** The card (list item) that holds the link with this title. */
function cardOf(title: string): HTMLElement {
  const card = screen.getByRole('link', { name: title }).closest('li')
  if (card === null) {
    throw new Error(`No card for ${title}`)
  }
  return card
}

function cardsIn(columnName: string): string[] {
  const column = screen.getByRole('region', { name: columnName })
  return within(column)
    .queryAllByRole('link')
    .map((link) => link.textContent ?? '')
}

describe('issues page', () => {
  beforeEach(() => {
    document.cookie = 'XSRF-TOKEN=test-token; path=/'
    useIssueViewStore.setState({ view: 'board', filtersByWorkspace: {}, lastProjectByWorkspace: {} })
    AGENTS_LIST = []
  })
  afterEach(() => {
    vi.unstubAllGlobals()
    document.cookie = 'XSRF-TOKEN=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/'
  })

  describe('board', () => {
    it('shows a column for each default status with each issue in its column, ordered by position', async () => {
      fakeServer(baseHandlers())
      renderRoutes(routes, ['/w/acme/issues'])

      await screen.findByText('Write the plan')
      for (const name of ['To do', 'In Progress', 'Done']) {
        expect(screen.getByRole('region', { name })).toBeInTheDocument()
      }
      expect(cardsIn('To do')).toEqual(['Fix the login', 'Write the plan'])
      expect(cardsIn('Done')).toEqual(['Ship it', 'Dropped idea'])
      expect(cardsIn('In Progress')).toEqual([])
      expect(screen.getByRole('region', { name: 'To do' })).toHaveTextContent('2')
      // The old fixed columns are gone.
      for (const name of ['Backlog', 'In review', 'Blocked', 'Cancelled']) {
        expect(screen.queryByRole('region', { name })).not.toBeInTheDocument()
      }
    })

    it('shows the columns the workspace made up, in its order, with their colours', async () => {
      const BLOCKED = status({ id: statusId(20), name: 'Blocked', color: 'red', category: 'in_progress' })
      const stuck = issue({ id: issueId(8), number: 8, title: 'Waiting for legal', status: statusRef(BLOCKED), position: 1024 })
      fakeServer({
        ...baseHandlers([stuck, ...ISSUES]),
        [`GET /api/workspaces/${ACME.id}/statuses`]: () => json(200, [TODO, BLOCKED, IN_PROGRESS, DONE]),
      })
      renderRoutes(routes, ['/w/acme/issues'])

      await screen.findByText('Waiting for legal')

      const names = ['To do', 'Blocked', 'In Progress', 'Done']
      const shown = screen
        .getAllByRole('region')
        .map((region) => region.getAttribute('aria-label') ?? '')
        .filter((name) => names.includes(name))
      expect(shown).toEqual(names)
      expect(cardsIn('Blocked')).toEqual(['Waiting for legal'])
      // The lozenge of the column heading wears the colour the workspace chose.
      expect(within(screen.getByRole('region', { name: 'Blocked' })).getByText('Blocked')).toHaveClass(
        'bg-lozenge-danger',
        'text-lozenge-danger-foreground',
      )
    })

    it('marks a card that waits for a person: an agent finished, or its run failed', async () => {
      const waiting = issue({
        id: issueId(8),
        number: 8,
        title: 'Agent is done',
        status: statusRef(IN_PROGRESS),
        attention: 'review',
      })
      const failed = issue({
        id: issueId(9),
        number: 9,
        title: 'Agent gave up',
        status: statusRef(IN_PROGRESS),
        attention: 'failed',
      })
      fakeServer(baseHandlers([waiting, failed, ...ISSUES]))
      renderRoutes(routes, ['/w/acme/issues'])

      await screen.findByText('Agent is done')

      expect(within(cardOf('Agent is done')).getByText('Awaiting review')).toBeInTheDocument()
      expect(within(cardOf('Agent gave up')).getByText('Agent failed')).toBeInTheDocument()
      expect(within(cardOf('Write the plan')).queryByText('Awaiting review')).not.toBeInTheDocument()
    })

    it('waits for the statuses and says when they cannot be loaded', async () => {
      let healthy = false
      fakeServer({
        ...baseHandlers(),
        [`GET /api/workspaces/${ACME.id}/statuses`]: () => (healthy ? json(200, DEFAULT_STATUSES) : problem(500, {})),
      })
      renderRoutes(routes, ['/w/acme/issues'])
      const user = userEvent.setup()

      expect(await screen.findByText('Could not load the statuses.')).toBeInTheDocument()
      healthy = true
      await user.click(screen.getByRole('button', { name: 'Try again' }))

      expect(await screen.findByText('Write the plan')).toBeInTheDocument()
    })

    it('shows the key, priority and assignee on a card and links to the issue', async () => {
      fakeServer(baseHandlers())
      renderRoutes(routes, ['/w/acme/issues'])

      const link = await screen.findByRole('link', { name: 'Fix the login' })
      const card = cardOf('Fix the login')
      expect(link).toHaveAttribute('href', '/w/acme/issues/ACM-2')
      expect(card).toHaveTextContent('ACM-2')
      // The assignee and priority are fields now (they can be changed), not plain text and an icon.
      expect(within(card).getByRole('combobox', { name: 'Assignee' })).toHaveTextContent('Mia')
      expect(within(cardOf('Write the plan')).getByRole('combobox', { name: 'Priority' })).toHaveAttribute('title', 'High')
    })

    it('names the project on each card of My Issues', async () => {
      const API = project({ id: projectId(2), key: 'API', name: 'Backend' })
      const API_ISSUE = issue({ id: issueId(5), number: 1, title: 'Add an endpoint', projectId: API.id, key: 'API-1' })
      fakeServer({
        ...baseHandlers([API_ISSUE, ...ISSUES]),
        [`GET /api/workspaces/${ACME.id}/projects?includeArchived=true`]: () => json(200, [API, ACM_PROJECT]),
      })
      renderRoutes(routes, ['/w/acme/issues'])

      await screen.findByRole('link', { name: 'Add an endpoint' })
      await waitFor(() => expect(cardOf('Add an endpoint')).toHaveTextContent('Backend'))
      expect(cardOf('Write the plan')).toHaveTextContent('Acme app')
    })

    it('shows a message when the issues cannot be loaded and retries', async () => {
      let healthy = false
      fakeServer({
        ...baseHandlers(),
        [LIST]: () => (healthy ? json(200, { items: ISSUES, total: 4 }) : problem(500, {})),
      })
      renderRoutes(routes, ['/w/acme/issues'])
      const user = userEvent.setup()

      expect(await screen.findByRole('alert')).toHaveTextContent('Could not load the issues')
      healthy = true
      await user.click(screen.getByRole('button', { name: 'Try again' }))

      expect(await screen.findByText('Write the plan')).toBeInTheDocument()
    })

    it('says when the list was cut short', async () => {
      fakeServer(baseHandlers(ISSUES, 1203))
      renderRoutes(routes, ['/w/acme/issues'])

      // Not by role: dnd-kit's live region on the board is a "status" too.
      expect(await screen.findByText(/Showing the newest 4 of 1203 issues/)).toHaveAttribute('role', 'status')
    })
  })

  describe('list view', () => {
    it('switches to a table with every issue, and remembers the choice', async () => {
      fakeServer(baseHandlers())
      renderRoutes(routes, ['/w/acme/issues'])
      const user = userEvent.setup()
      await screen.findByText('Write the plan')

      await user.click(screen.getByRole('tab', { name: 'List' }))

      const table = await screen.findByRole('table')
      expect(within(table).getAllByRole('row')).toHaveLength(5)
      expect(within(table).getByText('Dropped idea')).toBeInTheDocument()
      expect(within(table).getByText('ACM-4')).toBeInTheDocument()
      expect(within(table).getByText('Mia')).toBeInTheDocument()
      expect(within(table).getAllByText('Unassigned')).toHaveLength(3)
      expect(useIssueViewStore.getState().view).toBe('list')
      expect(within(table).getByRole('link', { name: 'Fix the login' })).toHaveAttribute('href', '/w/acme/issues/ACM-2')
    })

    it('opens in the remembered view', async () => {
      useIssueViewStore.setState({ view: 'list' })
      fakeServer(baseHandlers())
      renderRoutes(routes, ['/w/acme/issues'])

      expect(await screen.findByRole('table')).toBeInTheDocument()
    })

    it('invites the user to create the first issue when there are none', async () => {
      useIssueViewStore.setState({ view: 'list' })
      fakeServer(baseHandlers([], 0))
      renderRoutes(routes, ['/w/acme/issues'])

      expect(await screen.findByText('No issues yet. Create the first one.')).toBeInTheDocument()
    })
  })

  describe('editing in place', () => {
    const MIA_ACTOR: Actor = { type: 'member', id: MIA.userId, name: 'Mia', avatarUrl: null }
    const changesSchema = z.object({
      title: z.string().optional(),
      statusId: z.string().optional(),
      priority: prioritySchema.optional(),
    })
    const assignSchema = z.object({ assignee: z.object({ id: z.string() }).nullable() })
    const PATCH = (id: string) => `PATCH ${ISSUES_PATH}/${id}`
    const ASSIGN = (id: string) => `PUT ${ISSUES_PATH}/${id}/assignee`

    /** The issue fields a PATCH body changes: a status ID becomes the status it names. */
    const applied = ({ statusId: id, ...rest }: z.infer<typeof changesSchema>): Partial<Issue> => {
      const named = DEFAULT_STATUSES.find((candidate) => candidate.id === id)
      return named === undefined ? rest : { ...rest, status: statusRef(named) }
    }

    /** A server that applies the change it is sent, like the real one, so the refetched list shows it. */
    function editableServer(extra: Record<string, () => Response> = {}) {
      let items = ISSUES
      const change = (id: string, changes: Partial<Issue>) => {
        items = items.map((item) => (item.id === id ? { ...item, ...changes } : item))
        return json(200, items.find((item) => item.id === id))
      }
      return fakeServer({
        ...baseHandlers(),
        [LIST]: () => json(200, { items, total: items.length }),
        [PATCH(PLAN.id)]: (request) => change(PLAN.id, applied(changesSchema.parse(request.body))),
        [PATCH(LOGIN.id)]: (request) => change(LOGIN.id, applied(changesSchema.parse(request.body))),
        [ASSIGN(PLAN.id)]: (request) =>
          change(PLAN.id, { assignee: assignSchema.parse(request.body).assignee === null ? null : MIA_ACTOR }),
        [ASSIGN(LOGIN.id)]: () => change(LOGIN.id, { assignee: null }),
        ...extra,
      })
    }

    it('changes the priority of a card', async () => {
      const server = editableServer()
      renderRoutes(routes, ['/w/acme/issues'])
      const user = userEvent.setup()
      await screen.findByText('Write the plan')

      await user.click(within(cardOf('Write the plan')).getByRole('combobox', { name: 'Priority' }))
      await user.click(await screen.findByRole('option', { name: 'Urgent' }))

      await waitFor(() => expect(server.calls(PATCH(PLAN.id))).toHaveLength(1))
      expect(server.calls(PATCH(PLAN.id))[0]?.body).toEqual({ priority: 'urgent' })
      await waitFor(() =>
        expect(within(cardOf('Write the plan')).getByRole('combobox', { name: 'Priority' })).toHaveAttribute('title', 'Urgent'),
      )
    })

    it('assigns a card to a member and unassigns it again', async () => {
      const server = editableServer()
      renderRoutes(routes, ['/w/acme/issues'])
      const user = userEvent.setup()
      await screen.findByText('Write the plan')

      await user.click(within(cardOf('Write the plan')).getByRole('combobox', { name: 'Assignee' }))
      await user.click(await screen.findByRole('option', { name: 'Mia' }))

      await waitFor(() => expect(server.calls(ASSIGN(PLAN.id))).toHaveLength(1))
      expect(server.calls(ASSIGN(PLAN.id))[0]?.body).toEqual({ assignee: { type: 'member', id: MIA.userId } })
      await waitFor(() =>
        expect(within(cardOf('Write the plan')).getByRole('combobox', { name: 'Assignee' })).toHaveTextContent('Mia'),
      )

      await user.click(within(cardOf('Fix the login')).getByRole('combobox', { name: 'Assignee' }))
      await user.click(await screen.findByRole('option', { name: 'Unassigned' }))

      await waitFor(() => expect(server.calls(ASSIGN(LOGIN.id))).toHaveLength(1))
      expect(server.calls(ASSIGN(LOGIN.id))[0]?.body).toEqual({ assignee: null })
    })

    it('renames a card with the pencil: Enter saves, Escape and an unchanged title send nothing', async () => {
      const server = editableServer()
      renderRoutes(routes, ['/w/acme/issues'])
      const user = userEvent.setup()
      await screen.findByText('Write the plan')

      await user.click(within(cardOf('Write the plan')).getByRole('button', { name: 'Edit title' }))
      await user.type(screen.getByRole('textbox', { name: 'Title' }), '{Escape}')
      expect(screen.queryByRole('textbox', { name: 'Title' })).not.toBeInTheDocument()

      await user.click(within(cardOf('Write the plan')).getByRole('button', { name: 'Edit title' }))
      await user.type(screen.getByRole('textbox', { name: 'Title' }), '{Enter}')
      expect(server.calls(PATCH(PLAN.id))).toHaveLength(0)

      await user.click(within(cardOf('Write the plan')).getByRole('button', { name: 'Edit title' }))
      const field = screen.getByRole('textbox', { name: 'Title' })
      await user.clear(field)
      await user.type(field, '  Write the better plan  {Enter}')

      await waitFor(() => expect(server.calls(PATCH(PLAN.id))).toHaveLength(1))
      expect(server.calls(PATCH(PLAN.id))[0]?.body).toEqual({ title: 'Write the better plan' })
      expect(await screen.findByRole('link', { name: 'Write the better plan' })).toBeInTheDocument()
    })

    it('does not save an empty title and says why', async () => {
      const server = editableServer()
      renderRoutes(routes, ['/w/acme/issues'])
      const user = userEvent.setup()
      await screen.findByText('Write the plan')

      await user.click(within(cardOf('Write the plan')).getByRole('button', { name: 'Edit title' }))
      await user.clear(screen.getByRole('textbox', { name: 'Title' }))
      expect(screen.getByRole('alert')).toHaveTextContent('Enter a title')
      await user.keyboard('{Enter}')

      expect(server.calls(PATCH(PLAN.id))).toHaveLength(0)
      expect(await screen.findByRole('link', { name: 'Write the plan' })).toBeInTheDocument()
    })

    it('keeps the old value and shows the error when the server refuses', async () => {
      editableServer({
        [PATCH(PLAN.id)]: () => problem(403, { detail: 'You cannot change this issue', code: 'issue.forbidden' }),
      })
      renderRoutes(routes, ['/w/acme/issues'])
      const user = userEvent.setup()
      await screen.findByText('Write the plan')

      await user.click(within(cardOf('Write the plan')).getByRole('combobox', { name: 'Priority' }))
      await user.click(await screen.findByRole('option', { name: 'Low' }))

      expect(await screen.findByText('You cannot change this issue')).toBeInTheDocument()
      expect(within(cardOf('Write the plan')).getByRole('combobox', { name: 'Priority' })).toHaveAttribute('title', 'High')
    })

    it('changes status, priority, assignee and title in a row of the list', async () => {
      useIssueViewStore.setState({ view: 'list' })
      const server = editableServer()
      renderRoutes(routes, ['/w/acme/issues'])
      const user = userEvent.setup()
      const table = await screen.findByRole('table')
      const row = () => {
        const found = within(table).getByRole('link', { name: 'Write the plan' }).closest('tr')
        if (found === null) {
          throw new Error('No row')
        }
        return within(found)
      }

      await user.click(row().getByRole('combobox', { name: 'Status' }))
      await user.click(await screen.findByRole('option', { name: 'Done' }))
      await waitFor(() => expect(server.calls(PATCH(PLAN.id))).toHaveLength(1))
      expect(server.calls(PATCH(PLAN.id))[0]?.body).toEqual({ statusId: DONE.id })
      await waitFor(() => expect(row().getByRole('combobox', { name: 'Status' })).toHaveTextContent('Done'))

      await user.click(row().getByRole('combobox', { name: 'Priority' }))
      await user.click(await screen.findByRole('option', { name: 'Low' }))
      await waitFor(() => expect(server.calls(PATCH(PLAN.id))).toHaveLength(2))
      expect(server.calls(PATCH(PLAN.id))[1]?.body).toEqual({ priority: 'low' })

      await user.click(row().getByRole('combobox', { name: 'Assignee' }))
      await user.click(await screen.findByRole('option', { name: 'Mia' }))
      await waitFor(() => expect(server.calls(ASSIGN(PLAN.id))).toHaveLength(1))
      expect(server.calls(ASSIGN(PLAN.id))[0]?.body).toEqual({ assignee: { type: 'member', id: MIA.userId } })

      await user.click(row().getByRole('button', { name: 'Edit title' }))
      await user.clear(screen.getByRole('textbox', { name: 'Title' }))
      await user.type(screen.getByRole('textbox', { name: 'Title' }), 'Plan v2{Enter}')
      await waitFor(() => expect(server.calls(PATCH(PLAN.id))).toHaveLength(3))
      expect(server.calls(PATCH(PLAN.id))[2]?.body).toEqual({ title: 'Plan v2' })
    })
  })

  describe('filters', () => {
    it('asks the server for the chosen statuses and remembers them for this workspace', async () => {
      const server = fakeServer({
        ...baseHandlers(),
        [`GET ${ISSUES_PATH}?status=${TODO.id}&limit=500`]: () => json(200, { items: [ISSUES[0], ISSUES[1]], total: 2 }),
      })
      renderRoutes(routes, ['/w/acme/issues'])
      const user = userEvent.setup()
      await screen.findByText('Ship it')

      await user.click(screen.getByRole('button', { name: 'Status' }))
      await user.click(await screen.findByRole('menuitemcheckbox', { name: 'To do' }))
      await user.keyboard('{Escape}')

      await waitFor(() => expect(screen.queryByText('Ship it')).not.toBeInTheDocument())
      expect(server.calls(`GET ${ISSUES_PATH}?status=${TODO.id}&limit=500`)).toHaveLength(1)
      expect(useIssueViewStore.getState().filtersByWorkspace[ACME.id]?.statuses).toEqual([TODO.id])
      expect(screen.getByRole('button', { name: 'Status: 1 selected' })).toBeInTheDocument()
    })

    it('offers every status of the workspace in the status filter, custom ones included', async () => {
      const BLOCKED = status({ id: statusId(20), name: 'Blocked', color: 'red', category: 'in_progress' })
      const path = `GET ${ISSUES_PATH}?status=${BLOCKED.id}&limit=500`
      const server = fakeServer({
        ...baseHandlers(),
        [`GET /api/workspaces/${ACME.id}/statuses`]: () => json(200, [TODO, BLOCKED, IN_PROGRESS, DONE]),
        [path]: () => json(200, { items: [], total: 0 }),
      })
      renderRoutes(routes, ['/w/acme/issues'])
      const user = userEvent.setup()
      await screen.findByText('Write the plan')

      await user.click(screen.getByRole('button', { name: 'Status' }))
      const options = await screen.findAllByRole('menuitemcheckbox')
      expect(options.map((option) => option.textContent)).toEqual(['To do', 'Blocked', 'In Progress', 'Done'])
      await user.click(screen.getByRole('menuitemcheckbox', { name: 'Blocked' }))

      await waitFor(() => expect(server.calls(path)).toHaveLength(1))
    })

    it('drops a saved status filter whose status does not exist any more, before asking for the issues', async () => {
      const gone = statusId(99)
      useIssueViewStore.setState({
        filtersByWorkspace: { [ACME.id]: { ...NO_FILTERS, statuses: [gone, TODO.id] } },
      })
      const server = fakeServer({
        ...baseHandlers(),
        [`GET ${ISSUES_PATH}?status=${TODO.id}&limit=500`]: () => json(200, { items: [ISSUES[0]], total: 1 }),
      })
      renderRoutes(routes, ['/w/acme/issues'])

      await screen.findByText('Write the plan')

      expect(screen.getByRole('button', { name: 'Status: 1 selected' })).toBeInTheDocument()
      expect(server.requests.some((request) => request.path.includes(gone))).toBe(false)
      expect(server.calls(`GET ${ISSUES_PATH}?status=${TODO.id}&limit=500`)).toHaveLength(1)
    })

    it('combines status, priority and assignee in one request', async () => {
      useIssueViewStore.setState({
        filtersByWorkspace: {
          [ACME.id]: {
            projects: [],
            statuses: [TODO.id, DONE.id],
            priorities: ['high'],
            assignees: [MIA.userId],
            unassigned: true,
          },
        },
      })
      const path = `GET ${ISSUES_PATH}?status=${TODO.id}&status=${DONE.id}&priority=high&assignee=${MIA.userId}&unassigned=true&limit=500`
      const server = fakeServer({ ...baseHandlers(), [path]: () => json(200, { items: [], total: 0 }) })
      renderRoutes(routes, ['/w/acme/issues'])

      await waitFor(() => expect(server.calls(path)).toHaveLength(1))
    })

    it('clears the filters', async () => {
      useIssueViewStore.setState({ filtersByWorkspace: { [ACME.id]: { ...NO_FILTERS, priorities: ['high'] } } })
      fakeServer({
        ...baseHandlers(),
        [`GET ${ISSUES_PATH}?priority=high&limit=500`]: () => json(200, { items: [ISSUES[0]], total: 1 }),
      })
      renderRoutes(routes, ['/w/acme/issues'])
      const user = userEvent.setup()
      await screen.findByText('Write the plan')
      expect(screen.queryByText('Ship it')).not.toBeInTheDocument()

      await user.click(screen.getByRole('button', { name: 'Clear filters' }))

      expect(await screen.findByText('Ship it')).toBeInTheDocument()
      expect(screen.queryByRole('button', { name: 'Clear filters' })).not.toBeInTheDocument()
    })

    it('says when nothing matches the filters', async () => {
      useIssueViewStore.setState({
        view: 'list',
        filtersByWorkspace: { [ACME.id]: { ...NO_FILTERS, statuses: [IN_PROGRESS.id] } },
      })
      fakeServer({
        ...baseHandlers(),
        [`GET ${ISSUES_PATH}?status=${IN_PROGRESS.id}&limit=500`]: () => json(200, { items: [], total: 0 }),
      })
      renderRoutes(routes, ['/w/acme/issues'])

      expect(await screen.findByText('No issues match these filters.')).toBeInTheDocument()
    })

    it('offers the agents of the workspace in the assignee filter and filters by their ID', async () => {
      AGENTS_LIST = [agent({ id: agentId(1), name: 'Builder' })]
      const filtered = `GET ${ISSUES_PATH}?assignee=${agentId(1)}&limit=500`
      const server = fakeServer({
        ...baseHandlers(),
        [filtered]: () => json(200, { items: [], total: 0 }),
      })
      renderRoutes(routes, ['/w/acme/issues'])
      const user = userEvent.setup()
      await screen.findByText('Write the plan')

      await user.click(screen.getByRole('button', { name: 'Assignee' }))
      await user.click(await screen.findByRole('menuitemcheckbox', { name: 'Builder' }))

      await waitFor(() => expect(server.calls(filtered)).toHaveLength(1))
      expect(useIssueViewStore.getState().filtersByWorkspace[ACME.id]?.assignees).toEqual([agentId(1)])
    })

    it('does not carry filters over to another workspace', async () => {
      useIssueViewStore.setState({ filtersByWorkspace: { 'some-other-workspace': { ...NO_FILTERS, statuses: [DONE.id] } } })
      fakeServer(baseHandlers())
      renderRoutes(routes, ['/w/acme/issues'])

      await screen.findByText('Ship it')
      expect(screen.queryByRole('button', { name: 'Clear filters' })).not.toBeInTheDocument()
    })
  })

  describe('projects', () => {
    const API = project({ id: projectId(2), key: 'API', name: 'Backend' })
    const OLD = project({ id: projectId(3), key: 'OLD', name: 'Old site', archived: true })
    const API_ISSUE = issue({ id: issueId(5), number: 1, title: 'Add an endpoint', projectId: API.id, key: 'API-1' })

    it('filters by project, archived ones included, and remembers the choice', async () => {
      const path = `GET ${ISSUES_PATH}?project=${API.id}&limit=500`
      const server = fakeServer({
        ...baseHandlers(),
        [`GET /api/workspaces/${ACME.id}/projects?includeArchived=true`]: () => json(200, [API, ACM_PROJECT, OLD]),
        [path]: () => json(200, { items: [API_ISSUE], total: 1 }),
      })
      renderRoutes(routes, ['/w/acme/issues'])
      const user = userEvent.setup()
      await screen.findByText('Write the plan')

      await user.click(screen.getByRole('button', { name: 'Project' }))
      expect(await screen.findByRole('menuitemcheckbox', { name: /Old site.*archived/ })).toBeInTheDocument()
      await user.click(screen.getByRole('menuitemcheckbox', { name: /Backend/ }))
      await user.keyboard('{Escape}')

      expect(await screen.findByText('Add an endpoint')).toBeInTheDocument()
      expect(server.calls(path)).toHaveLength(1)
      expect(useIssueViewStore.getState().filtersByWorkspace[ACME.id]?.projects).toEqual([API.id])
      expect(screen.getByRole('button', { name: 'Project: 1 selected' })).toBeInTheDocument()
    })

    it('shows the issues of every project together, with the project of each in the list', async () => {
      useIssueViewStore.setState({ view: 'list' })
      fakeServer({
        ...baseHandlers([API_ISSUE, ...ISSUES]),
        [`GET /api/workspaces/${ACME.id}/projects?includeArchived=true`]: () => json(200, [API, ACM_PROJECT]),
      })
      renderRoutes(routes, ['/w/acme/issues'])

      const table = await screen.findByRole('table')
      const endpoint = within(table).getByRole('link', { name: 'Add an endpoint' })
      expect(endpoint).toHaveAttribute('href', '/w/acme/issues/API-1')
      const row = endpoint.closest('tr')
      expect(row).not.toBeNull()
      expect(within(row ?? table).getByText('API-1')).toBeInTheDocument()
      expect(within(row ?? table).getByText('Backend')).toBeInTheDocument()
      const plan = within(table).getByRole('link', { name: 'Write the plan' }).closest('tr')
      expect(within(plan ?? table).getByText('Acme app')).toBeInTheDocument()
    })

    it('asks for a project first when the workspace has none', async () => {
      fakeServer({
        ...baseHandlers([]),
        [`GET /api/workspaces/${ACME.id}/projects?includeArchived=true`]: () => json(200, []),
        [ACTIVE_PROJECTS]: () => json(200, []),
      })
      renderRoutes(routes, ['/w/acme/issues'])
      const user = userEvent.setup()

      const link = await screen.findByRole('link', { name: 'Create a project first' })
      expect(link).toHaveAttribute('href', '/w/acme/projects')
      expect(screen.queryByRole('region', { name: 'To do' })).not.toBeInTheDocument()

      await user.click(screen.getByRole('button', { name: 'Create issue' }))
      const dialog = await screen.findByRole('dialog', { name: 'Create issue' })
      expect(await within(dialog).findByRole('link', { name: 'Create a project' })).toHaveAttribute('href', '/w/acme/projects')
      expect(within(dialog).getByRole('button', { name: 'Create' })).toBeDisabled()
    })

    it('starts the create dialog in the project used last, and lets the person pick another', async () => {
      useIssueViewStore.setState({ lastProjectByWorkspace: { [ACME.id]: API.id } })
      const created = issue({ id: issueId(9), number: 10, title: 'Elsewhere' })
      const server = fakeServer({
        ...baseHandlers(),
        [ACTIVE_PROJECTS]: () => json(200, [API, ACM_PROJECT]),
        [`POST ${ISSUES_PATH}`]: () => json(201, created),
      })
      renderRoutes(routes, ['/w/acme/issues'])
      const user = userEvent.setup()
      await screen.findByText('Write the plan')

      await user.click(screen.getByRole('button', { name: 'Create issue' }))
      const dialog = await screen.findByRole('dialog', { name: 'Create issue' })
      const picker = within(dialog).getByRole('combobox', { name: 'Project' })
      await waitFor(() => expect(picker).toHaveTextContent('Backend'))
      await user.click(picker)
      await user.click(await screen.findByRole('option', { name: /Acme app/ }))
      await user.type(within(dialog).getByLabelText('Title'), 'Elsewhere')
      await user.click(within(dialog).getByRole('button', { name: 'Create' }))

      await waitFor(() => expect(server.calls(`POST ${ISSUES_PATH}`)).toHaveLength(1))
      expect(server.calls(`POST ${ISSUES_PATH}`)[0]?.body).toMatchObject({ projectId: ACM_PROJECT.id })
      expect(await screen.findByText('ACM-10 was created')).toBeInTheDocument()
      expect(useIssueViewStore.getState().lastProjectByWorkspace[ACME.id]).toBe(ACM_PROJECT.id)
    })
  })

  describe('creating an issue', () => {
    it('checks the title and creates the issue with the chosen details', async () => {
      const created = issue({
        id: issueId(9),
        number: 9,
        title: 'New work',
        priority: 'high',
        assignee: { type: 'member', id: MIA.userId, name: 'Mia', avatarUrl: null },
      })
      let items = ISSUES
      const server = fakeServer({
        ...baseHandlers(),
        [LIST]: () => json(200, { items, total: items.length }),
        [`POST ${ISSUES_PATH}`]: () => {
          items = [...ISSUES, created]
          return json(201, created)
        },
      })
      renderRoutes(routes, ['/w/acme/issues'])
      const user = userEvent.setup()
      await screen.findByText('Write the plan')

      await user.click(screen.getByRole('button', { name: 'Create issue' }))
      const dialog = await screen.findByRole('dialog', { name: 'Create issue' })
      await user.click(within(dialog).getByRole('button', { name: 'Create' }))
      expect(await within(dialog).findByText('Enter a title')).toBeInTheDocument()
      expect(server.calls(`POST ${ISSUES_PATH}`)).toHaveLength(0)

      await user.type(within(dialog).getByLabelText('Title'), '  New work  ')
      await user.type(within(dialog).getByLabelText('Description'), 'Some details')
      await user.click(within(dialog).getByRole('combobox', { name: 'Priority' }))
      await user.click(await screen.findByRole('option', { name: 'High' }))
      await user.click(within(dialog).getByRole('combobox', { name: 'Assignee' }))
      await user.click(await screen.findByRole('option', { name: 'Mia' }))
      await user.click(within(dialog).getByRole('button', { name: 'Create' }))

      await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
      expect(server.calls(`POST ${ISSUES_PATH}`)[0]?.body).toEqual({
        projectId: ACM_PROJECT.id,
        title: 'New work',
        description: 'Some details',
        statusId: TODO.id,
        priority: 'high',
        assignee: { type: 'member', id: MIA.userId },
      })
      expect(await screen.findByText('ACM-9 was created')).toBeInTheDocument()
      expect(await screen.findByRole('link', { name: 'New work' })).toBeInTheDocument()
    })

    it('starts in the column whose plus button was used and sends no assignee when none is chosen', async () => {
      const created = issue({ id: issueId(9), number: 9, title: 'Started', status: statusRef(IN_PROGRESS) })
      const server = fakeServer({ ...baseHandlers(), [`POST ${ISSUES_PATH}`]: () => json(201, created) })
      renderRoutes(routes, ['/w/acme/issues'])
      const user = userEvent.setup()
      await screen.findByText('Write the plan')

      await user.click(screen.getByRole('button', { name: 'Create issue in In Progress' }))
      const dialog = await screen.findByRole('dialog', { name: 'Create issue' })
      expect(within(dialog).getByRole('combobox', { name: 'Status' })).toHaveTextContent('In Progress')
      await user.type(within(dialog).getByLabelText('Title'), 'Started')
      await user.click(within(dialog).getByRole('button', { name: 'Create' }))

      await waitFor(() => expect(server.calls(`POST ${ISSUES_PATH}`)).toHaveLength(1))
      const body = server.calls(`POST ${ISSUES_PATH}`)[0]?.body
      expect(body).toMatchObject({ title: 'Started', statusId: IN_PROGRESS.id, priority: 'none' })
      expect(body).not.toHaveProperty('assignee')
    })

    it('shows the picture of an agent on the issue it works on and in the assignee picker', async () => {
      stubImagesAsLoaded()
      const url = `/api/workspaces/${ACME.id}/agents/${agentId(1)}/avatar/0198f1c0-0000-7000-8000-0000000000f2`
      AGENTS_LIST = [agent({ id: agentId(1), name: 'Builder', avatarUrl: url }), agent({ id: agentId(2), name: 'Plain' })]
      const owned = issue({
        id: issueId(9),
        number: 9,
        title: 'For the bot',
        assignee: { type: 'agent', id: agentId(1), name: 'Builder', avatarUrl: url },
      })
      fakeServer(baseHandlers([owned]))
      renderRoutes(routes, ['/w/acme/issues'])
      const user = userEvent.setup()
      await screen.findByText('For the bot')

      // The card shows the picture of the agent next to its name.
      expect(cardOf('For the bot').querySelector(`img[src="${url}"]`)).not.toBeNull()

      await user.click(screen.getByRole('button', { name: 'Create issue' }))
      const dialog = await screen.findByRole('dialog', { name: 'Create issue' })
      await user.click(within(dialog).getByRole('combobox', { name: 'Assignee' }))
      const builder = await screen.findByRole('option', { name: 'Builder' })
      const plain = screen.getByRole('option', { name: 'Plain' })

      expect(builder.querySelector(`img[src="${url}"]`)).not.toBeNull()
      expect(plain.querySelector('img')).toBeNull()
      expect(plain.querySelector('svg')).not.toBeNull()
    })

    it('assigns a new issue to an agent', async () => {
      AGENTS_LIST = [agent({ id: agentId(1), name: 'Builder' })]
      const created = issue({
        id: issueId(9),
        number: 9,
        title: 'For the bot',
        assignee: { type: 'agent', id: agentId(1), name: 'Builder', avatarUrl: null },
      })
      const server = fakeServer({ ...baseHandlers(), [`POST ${ISSUES_PATH}`]: () => json(201, created) })
      renderRoutes(routes, ['/w/acme/issues'])
      const user = userEvent.setup()
      await screen.findByText('Write the plan')

      await user.click(screen.getByRole('button', { name: 'Create issue' }))
      const dialog = await screen.findByRole('dialog', { name: 'Create issue' })
      await user.type(within(dialog).getByLabelText('Title'), 'For the bot')
      await user.click(within(dialog).getByRole('combobox', { name: 'Assignee' }))
      await user.click(await screen.findByRole('option', { name: 'Builder' }))
      await user.click(within(dialog).getByRole('button', { name: 'Create' }))

      await waitFor(() => expect(server.calls(`POST ${ISSUES_PATH}`)).toHaveLength(1))
      expect(server.calls(`POST ${ISSUES_PATH}`)[0]?.body).toMatchObject({
        title: 'For the bot',
        assignee: { type: 'agent', id: agentId(1) },
      })
    })

    it('shows the server error and keeps the dialog open', async () => {
      fakeServer({
        ...baseHandlers(),
        [`POST ${ISSUES_PATH}`]: () => problem(400, { detail: 'Title must be a single line of text', code: 'issue.invalid_title' }),
      })
      renderRoutes(routes, ['/w/acme/issues'])
      const user = userEvent.setup()
      await screen.findByText('Write the plan')

      await user.click(screen.getByRole('button', { name: 'Create issue' }))
      const dialog = await screen.findByRole('dialog', { name: 'Create issue' })
      await user.type(within(dialog).getByLabelText('Title'), 'Bad')
      await user.click(within(dialog).getByRole('button', { name: 'Create' }))

      expect(await within(dialog).findByText('Title must be a single line of text')).toBeInTheDocument()
      expect(screen.getByRole('dialog')).toBeInTheDocument()
    })

    it('opens empty every time', async () => {
      fakeServer(baseHandlers())
      renderRoutes(routes, ['/w/acme/issues'])
      const user = userEvent.setup()
      await screen.findByText('Write the plan')

      await user.click(screen.getByRole('button', { name: 'Create issue' }))
      await user.type(await screen.findByLabelText('Title'), 'Half written')
      await user.click(screen.getByRole('button', { name: 'Cancel' }))
      await user.click(screen.getByRole('button', { name: 'Create issue' }))

      expect(await screen.findByLabelText('Title')).toHaveValue('')
    })
  })
})
