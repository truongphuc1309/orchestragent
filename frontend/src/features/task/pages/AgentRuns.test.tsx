import { act, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { routes } from '@/app/routes'
import { FakeEventSource } from '@/test/fakeEventSource'
import { ACM_PROJECT, ACME, ADA, IN_PROGRESS, issue, issueId, statusRef, task, taskId, taskMessage } from '@/test/fixtures'
import { fakeServer, json, problem, type RecordedRequest } from '@/test/fakeServer'
import { renderRoutes } from '@/test/render'
import type { Task, TaskMessage } from '../schemas'

const BASE = `/api/workspaces/${ACME.id}`
const ISSUE = issue({ id: issueId(7), number: 7, title: 'Fix the login', status: statusRef(IN_PROGRESS) })
const TASKS = `GET ${BASE}/tasks?issueId=${ISSUE.id}`
const STREAM = `${BASE}/events`

const WAITING = task({ id: taskId(3), issueId: ISSUE.id, status: 'queued', trigger: 'comment', attempt: 3 })
const FAILED = task({
  id: taskId(2),
  issueId: ISSUE.id,
  status: 'failed',
  attempt: 2,
  trigger: 'retry',
  error: 'The tool did not answer for 30 minutes.',
  failureReason: 'timeout',
  startedAt: '2026-01-08T10:00:00Z',
  finishedAt: '2026-01-08T10:30:00Z',
})
const DONE = task({
  id: taskId(1),
  issueId: ISSUE.id,
  status: 'completed',
  attempt: 1,
  startedAt: '2026-01-08T09:00:00Z',
  finishedAt: '2026-01-08T09:03:05Z',
  inputTokens: 1234,
  outputTokens: 340,
  costUsd: 0.0549,
})
const RUNNING = task({
  id: taskId(1),
  issueId: ISSUE.id,
  status: 'running',
  startedAt: new Date(Date.now() - 65_000).toISOString(),
})

type Handler = (request: RecordedRequest) => Response | Promise<Response>

function handlers(tasks: Task[], extra: Record<string, Handler> = {}) {
  return {
    'GET /api/me': () => json(200, ADA),
    'GET /api/workspaces': () => json(200, [ACME]),
    [`GET ${BASE}/members`]: () => json(200, []),
    [`GET ${BASE}/agents`]: () => json(200, []),
    [`GET ${BASE}/issues/key/ACM-7`]: () => json(200, ISSUE),
    [`GET ${BASE}/issues/${ISSUE.id}/comments`]: () => json(200, []),
    [`GET ${BASE}/issues/${ISSUE.id}/attachments`]: () => json(200, []),
    [TASKS]: () => json(200, tasks),
    [`GET /api/workspaces/${ACME.id}/projects?includeArchived=true`]: () => json(200, [ACM_PROJECT]),
    ...extra,
  }
}

function logPath(id: string, after = -1) {
  return `GET ${BASE}/tasks/${id}/messages?after=${after}`
}

async function openIssue() {
  const view = renderRoutes(routes, ['/w/acme/issues/ACM-7'])
  await screen.findByRole('heading', { name: 'Fix the login' })
  return view
}

/** The bubble of the agent activity among the comments. */
async function activity(): Promise<HTMLElement> {
  return screen.findByRole('list', { name: 'Agent activity' })
}

function historyCard(run: number): HTMLElement {
  const card = within(screen.getByRole('list', { name: 'Run history' }))
    .getByText(`Run ${run}`)
    .closest('li')
  if (card === null) {
    throw new Error(`No card for run ${run}`)
  }
  return card
}

describe('agent runs on the issue page', () => {
  beforeEach(() => {
    document.cookie = 'XSRF-TOKEN=test-token; path=/'
  })
  afterEach(() => {
    vi.unstubAllGlobals()
    document.cookie = 'XSRF-TOKEN=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/'
  })

  describe('the agent working, among the comments', () => {
    it('shows nothing for an issue no agent has worked on', async () => {
      fakeServer(handlers([]))
      await openIssue()

      await waitFor(() => expect(screen.queryByText('Loading the agent runs…')).not.toBeInTheDocument())
      expect(screen.queryByRole('list', { name: 'Agent activity' })).not.toBeInTheDocument()
      expect(screen.queryByRole('heading', { name: 'Run history' })).not.toBeInTheDocument()
    })

    it('shows the agent as running with typing dots and a button for its log', async () => {
      fakeServer(handlers([RUNNING], { [logPath(RUNNING.id)]: () => json(200, []) }))
      await openIssue()

      const bubble = await activity()
      expect(within(bubble).getByText('Builder')).toBeInTheDocument()
      expect(within(bubble).getByRole('status')).toHaveTextContent('is running')
      expect(within(bubble).getByTestId('typing-dots')).toBeInTheDocument()
      expect(within(bubble).getByRole('button', { name: 'View log of run 1' })).toBeInTheDocument()
      expect(within(bubble).getByRole('button', { name: 'Cancel run 1' })).toBeInTheDocument()
    })

    it('says when the run waits for a computer or is starting', async () => {
      const starting = task({ id: taskId(2), issueId: ISSUE.id, agentId: '0198f1c0-0000-7000-8000-000000000402', agentName: 'Reviewer', status: 'dispatched' })
      fakeServer(handlers([WAITING, starting]))
      await openIssue()

      const bubble = await activity()
      const items = within(bubble).getAllByRole('listitem')
      // Oldest first, like the comments above it.
      expect(items[0]).toHaveTextContent('Reviewer')
      expect(items[0]).toHaveTextContent('is starting')
      expect(items[1]).toHaveTextContent('Builder')
      expect(items[1]).toHaveTextContent('is waiting for a computer to pick up the work')
    })

    it('shows nothing for a run that completed or was cancelled: its answer is the next comment', async () => {
      const cancelled = task({ id: taskId(2), issueId: ISSUE.id, status: 'cancelled' })
      fakeServer(handlers([cancelled, DONE]))
      await openIssue()

      await screen.findByRole('list', { name: 'Run history' })
      expect(screen.queryByRole('list', { name: 'Agent activity' })).not.toBeInTheDocument()
    })

    it('shows a run changing state without a reload, and the bubble goes away when it ends', async () => {
      let tasks: Task[] = [task({ id: taskId(1), issueId: ISSUE.id, status: 'queued' })]
      fakeServer(handlers([], { [TASKS]: () => json(200, tasks) }))
      await openIssue()
      expect(await screen.findByText('is waiting for a computer to pick up the work')).toBeInTheDocument()

      tasks = [task({ id: taskId(1), issueId: ISSUE.id, status: 'running', startedAt: new Date().toISOString() })]
      act(() =>
        FakeEventSource.latest(STREAM)?.emit('task.updated', { issueId: ISSUE.id, taskId: taskId(1), status: 'running' }),
      )
      expect(await screen.findByText('is running')).toBeInTheDocument()

      tasks = [{ ...DONE, id: taskId(1) }]
      act(() =>
        FakeEventSource.latest(STREAM)?.emit('task.updated', { issueId: ISSUE.id, taskId: taskId(1), status: 'completed' }),
      )
      await waitFor(() => expect(screen.queryByRole('list', { name: 'Agent activity' })).not.toBeInTheDocument())
    })

    it('shows a run that appears after the issue was opened', async () => {
      let tasks: Task[] = []
      fakeServer(handlers([], { [TASKS]: () => json(200, tasks) }))
      await openIssue()
      await waitFor(() => expect(screen.queryByText('Loading the agent runs…')).not.toBeInTheDocument())

      tasks = [WAITING]
      act(() =>
        FakeEventSource.latest(STREAM)?.emit('task.updated', { issueId: ISSUE.id, taskId: WAITING.id, status: 'queued' }),
      )

      expect(await activity()).toBeInTheDocument()
    })

    it('ignores task events it does not understand', async () => {
      const server = fakeServer(handlers([DONE]))
      await openIssue()
      await screen.findByRole('list', { name: 'Run history' })
      const before = server.calls(TASKS).length

      act(() => {
        FakeEventSource.latest(STREAM)?.emit('task.updated', { unexpected: true })
        FakeEventSource.latest(STREAM)?.emit('task.message', 'not json')
      })

      await new Promise((resolve) => setTimeout(resolve, 30))
      expect(server.calls(TASKS)).toHaveLength(before)
    })

    it('shows a run that a mention started, which the schema must know', async () => {
      const mentioned = task({ id: taskId(1), issueId: ISSUE.id, status: 'running', trigger: 'mention', agentName: 'Reviewer' })
      fakeServer(handlers([mentioned]))
      await openIssue()

      expect(await within(await activity()).findByText('Reviewer')).toBeInTheDocument()
    })
  })

  describe('a run that failed', () => {
    it('shows the error with a retry, and queues the run again', async () => {
      const queued = task({ id: taskId(9), issueId: ISSUE.id, status: 'queued', attempt: 3, trigger: 'retry' })
      let tasks: Task[] = [FAILED]
      const server = fakeServer(
        handlers([], {
          [TASKS]: () => json(200, tasks),
          [`POST ${BASE}/tasks/${FAILED.id}/retry`]: () => {
            tasks = [queued, FAILED]
            return json(201, queued)
          },
        }),
      )
      await openIssue()
      const user = userEvent.setup()

      const bubble = await activity()
      expect(within(bubble).getByText('could not finish this run')).toBeInTheDocument()
      expect(within(bubble).getByRole('note')).toHaveTextContent('The tool did not answer for 30 minutes.')
      expect(within(bubble).queryByTestId('typing-dots')).not.toBeInTheDocument()
      expect(within(bubble).queryByRole('button', { name: /Cancel run/ })).not.toBeInTheDocument()
      await user.click(within(bubble).getByRole('button', { name: 'Retry run 1' }))

      await waitFor(() => expect(server.calls(`POST ${BASE}/tasks/${FAILED.id}/retry`)).toHaveLength(1))
      expect(await screen.findByText('The run is queued again')).toBeInTheDocument()
      expect(await screen.findByText('is waiting for a computer to pick up the work')).toBeInTheDocument()
      expect(screen.queryByText('could not finish this run')).not.toBeInTheDocument()
    })

    it('shows the failure of the newest run only, and not after the agent started again', async () => {
      const older = { ...FAILED, id: taskId(1), attempt: 1 }
      const newer = { ...FAILED, id: taskId(2), error: 'Second failure' }
      fakeServer(handlers([newer, older]))
      await openIssue()

      const bubble = await activity()
      expect(within(bubble).getAllByRole('listitem')).toHaveLength(1)
      expect(within(bubble).getByRole('note')).toHaveTextContent('Second failure')
      expect(within(bubble).getByRole('button', { name: 'Retry run 2' })).toBeInTheDocument()
    })

    it('shows the failure of each agent that failed', async () => {
      const other = task({
        id: taskId(2),
        issueId: ISSUE.id,
        agentId: '0198f1c0-0000-7000-8000-000000000402',
        agentName: 'Reviewer',
        status: 'failed',
        error: 'No answer from Reviewer',
      })
      fakeServer(handlers([other, FAILED]))
      await openIssue()

      const bubble = await activity()
      expect(within(bubble).getAllByRole('listitem')).toHaveLength(2)
      expect(bubble).toHaveTextContent('No answer from Reviewer')
      expect(bubble).toHaveTextContent('The tool did not answer for 30 minutes.')
    })

    it('offers no retry for a run that a mention started, because the server refuses it', async () => {
      const mentioned = { ...FAILED, trigger: 'mention' as const }
      fakeServer(handlers([mentioned]))
      await openIssue()

      const bubble = await activity()
      expect(within(bubble).getByRole('note')).toBeInTheDocument()
      expect(within(bubble).queryByRole('button', { name: /Retry run/ })).not.toBeInTheDocument()
      expect(within(bubble).getByRole('button', { name: 'View log of run 1' })).toBeInTheDocument()
    })

    it('says that the agent gave no explanation when the error is empty', async () => {
      fakeServer(handlers([{ ...FAILED, error: null }]))
      await openIssue()

      expect(await within(await activity()).findByRole('note')).toHaveTextContent('The agent reported no explanation.')
    })

    it('tells the user why a retry was refused', async () => {
      fakeServer(
        handlers([FAILED], {
          [`POST ${BASE}/tasks/${FAILED.id}/retry`]: () =>
            problem(409, { detail: 'Another run of this issue is already waiting', code: 'task.already_queued' }),
        }),
      )
      await openIssue()
      const user = userEvent.setup()

      await user.click(await screen.findByRole('button', { name: 'Retry run 1' }))

      expect(await screen.findByText('Another run of this issue is already waiting')).toBeInTheDocument()
    })
  })

  describe('cancelling', () => {
    it('cancels a run that is waiting or going on', async () => {
      const running = task({ id: taskId(1), issueId: ISSUE.id, status: 'running', startedAt: '2026-01-08T10:00:00Z' })
      let tasks: Task[] = [WAITING, running]
      const server = fakeServer(
        handlers([], {
          [TASKS]: () => json(200, tasks),
          [`POST ${BASE}/tasks/${WAITING.id}/cancel`]: () => {
            tasks = [{ ...WAITING, status: 'cancelled' }, running]
            return json(200, { ...WAITING, status: 'cancelled' })
          },
        }),
      )
      await openIssue()
      const user = userEvent.setup()
      const bubble = await activity()
      expect(within(bubble).getByRole('button', { name: 'Cancel run 2' })).toBeInTheDocument()

      await user.click(within(bubble).getByRole('button', { name: 'Cancel run 2' }))

      await waitFor(() => expect(server.calls(`POST ${BASE}/tasks/${WAITING.id}/cancel`)).toHaveLength(1))
      // The cancelled run is not an agent at work any more; the one that is running stays.
      await waitFor(() =>
        expect(screen.queryByRole('button', { name: 'Cancel run 2' })).not.toBeInTheDocument(),
      )
      expect(screen.getByRole('button', { name: 'Cancel run 1' })).toBeInTheDocument()
    })

    it('tells the user when cancelling fails', async () => {
      fakeServer(
        handlers([WAITING], {
          [`POST ${BASE}/tasks/${WAITING.id}/cancel`]: () =>
            problem(409, { detail: 'Someone else changed this at the same time. Please try again.' }),
        }),
      )
      await openIssue()
      const user = userEvent.setup()

      await user.click(await screen.findByRole('button', { name: 'Cancel run 1' }))

      expect(await screen.findByText('Someone else changed this at the same time. Please try again.')).toBeInTheDocument()
    })
  })

  describe('the log in a dialog', () => {
    it('opens from the running agent and shows text, tool calls and results', async () => {
      const lines: TaskMessage[] = [
        taskMessage(0, 'text', 'Looking at the login code'),
        taskMessage(1, 'tool_use', 'grep -rn "login" src\nsecond line'),
        taskMessage(2, 'tool_result', '3 matches in 2 files'),
        taskMessage(3, 'error', 'Permission denied'),
        taskMessage(4, 'system', 'Session resumed'),
      ]
      const server = fakeServer(handlers([RUNNING], { [logPath(RUNNING.id)]: () => json(200, lines) }))
      await openIssue()
      const user = userEvent.setup()
      await activity()
      expect(server.calls(logPath(RUNNING.id)), 'the log is not loaded before it is asked for').toHaveLength(0)

      await user.click(screen.getByRole('button', { name: 'View log of run 1' }))

      const dialog = await screen.findByRole('dialog', { name: /Log of run 1/ })
      expect(within(dialog).getByText('Builder', { exact: false })).toBeInTheDocument()
      const log = await within(dialog).findByRole('list', { name: 'Log of run 1' })
      expect(within(log).getByText('Looking at the login code')).toBeInTheDocument()
      expect(within(log).getByText('Tool: grep -rn "login" src')).toBeInTheDocument()
      expect(within(log).getByText('Result')).toBeInTheDocument()
      expect(within(log).getByText('Permission denied')).toHaveClass('text-destructive')
      expect(within(log).getByText('Session resumed')).toBeInTheDocument()
    })

    it('closes again, and stops loading the log', async () => {
      const server = fakeServer(handlers([RUNNING], { [logPath(RUNNING.id)]: () => json(200, [taskMessage(0, 'text', 'Hello')]) }))
      await openIssue()
      const user = userEvent.setup()

      await user.click(await screen.findByRole('button', { name: 'View log of run 1' }))
      expect(await screen.findByText('Hello')).toBeInTheDocument()
      await user.click(screen.getByRole('button', { name: 'Close' }))

      await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
      expect(screen.queryByText('Hello')).not.toBeInTheDocument()
      expect(server.calls(logPath(RUNNING.id))).toHaveLength(1)
    })

    it('folds the tool output away until it is opened', async () => {
      fakeServer(
        handlers([RUNNING], {
          [logPath(RUNNING.id)]: () => json(200, [taskMessage(0, 'tool_result', 'the full result text')]),
        }),
      )
      await openIssue()
      const user = userEvent.setup()
      await user.click(await screen.findByRole('button', { name: 'View log of run 1' }))

      const log = await screen.findByRole('list', { name: 'Log of run 1' })
      const details = within(log).getByText('Result').closest('details')
      expect(details).not.toHaveAttribute('open')
      await user.click(within(log).getByText('Result'))

      expect(details).toHaveAttribute('open')
      expect(within(log).getByText('the full result text')).toBeInTheDocument()
    })

    it('cuts a very long tool result when showing it', async () => {
      const long = 'x'.repeat(6000)
      fakeServer(handlers([RUNNING], { [logPath(RUNNING.id)]: () => json(200, [taskMessage(0, 'tool_result', long)]) }))
      await openIssue()
      const user = userEvent.setup()
      await user.click(await screen.findByRole('button', { name: 'View log of run 1' }))

      const log = await screen.findByRole('list', { name: 'Log of run 1' })
      expect(within(log).getByText(/\(2000 more characters\)/)).toBeInTheDocument()
    })

    it('says it is waiting for output while the run has none yet', async () => {
      fakeServer(handlers([RUNNING], { [logPath(RUNNING.id)]: () => json(200, []) }))
      await openIssue()
      const user = userEvent.setup()

      await user.click(await screen.findByRole('button', { name: 'View log of run 1' }))

      expect(await screen.findByText('Waiting for output…')).toBeInTheDocument()
    })

    it('offers a retry when the log cannot be loaded', async () => {
      let healthy = false
      fakeServer(
        handlers([RUNNING], {
          [logPath(RUNNING.id)]: () => (healthy ? json(200, [taskMessage(0, 'text', 'Back again')]) : problem(500, {})),
        }),
      )
      await openIssue()
      const user = userEvent.setup()
      await user.click(await screen.findByRole('button', { name: 'View log of run 1' }))

      const dialog = await screen.findByRole('dialog')
      expect(await within(dialog).findByText('Could not load the log.')).toBeInTheDocument()
      healthy = true
      await user.click(within(dialog).getByRole('button', { name: 'Try again' }))

      expect(await within(dialog).findByText('Back again')).toBeInTheDocument()
    })

    it('reads a very long log page by page', async () => {
      const page = (from: number, count: number) =>
        Array.from({ length: count }, (_, i) => taskMessage(from + i, 'text', `line ${from + i}`))
      const server = fakeServer(
        handlers([RUNNING], {
          [logPath(RUNNING.id)]: () => json(200, page(0, 500)),
          [logPath(RUNNING.id, 499)]: () => json(200, page(500, 20)),
        }),
      )
      await openIssue()
      const user = userEvent.setup()
      await user.click(await screen.findByRole('button', { name: 'View log of run 1' }))

      const log = await screen.findByRole('list', { name: 'Log of run 1' })
      await waitFor(() => expect(within(log).getAllByRole('listitem')).toHaveLength(520))
      expect(server.calls(logPath(RUNNING.id, 499))).toHaveLength(1)
    })

    it('adds new log lines as the server announces them, asking only for the lines it does not have', async () => {
      const running = task({ id: taskId(1), issueId: ISSUE.id, status: 'running', startedAt: '2026-01-08T10:00:00Z' })
      let lines: TaskMessage[] = [taskMessage(0, 'text', 'First thought')]
      const server = fakeServer(
        handlers([running], {
          [logPath(running.id)]: () => json(200, lines),
          [logPath(running.id, 0)]: () => json(200, [taskMessage(1, 'text', 'Second thought')]),
        }),
      )
      await openIssue()
      const user = userEvent.setup()
      await user.click(await screen.findByRole('button', { name: 'View log of run 1' }))
      expect(await screen.findByText('First thought')).toBeInTheDocument()

      lines = [taskMessage(0, 'text', 'First thought'), taskMessage(1, 'text', 'Second thought')]
      act(() =>
        FakeEventSource.latest(STREAM)?.emit('task.message', { issueId: ISSUE.id, taskId: running.id, lastSeq: 1 }),
      )

      expect(await screen.findByText('Second thought')).toBeInTheDocument()
      expect(screen.getByText('First thought')).toBeInTheDocument()
      expect(server.calls(logPath(running.id))).toHaveLength(1)
      expect(server.calls(logPath(running.id, 0))).toHaveLength(1)
    })

    it('opens the log of a failed run too', async () => {
      fakeServer(handlers([FAILED], { [logPath(FAILED.id)]: () => json(200, [taskMessage(0, 'error', 'It broke')]) }))
      await openIssue()
      const user = userEvent.setup()

      await user.click(await screen.findByRole('button', { name: 'View log of run 1' }))

      expect(await screen.findByText('It broke')).toBeInTheDocument()
    })
  })

  describe('the run history', () => {
    it('lists the runs that are over, newest first, with state, trigger, agent and computer', async () => {
      fakeServer(handlers([WAITING, FAILED, DONE]))
      await openIssue()

      const list = await screen.findByRole('list', { name: 'Run history' })
      const cards = within(list).getAllByRole('listitem')
      expect(cards).toHaveLength(2)
      expect(cards[0]).toHaveTextContent('Run 2')
      expect(cards[0]).toHaveTextContent('Failed')
      expect(cards[0]).toHaveTextContent('Retry · Builder')
      expect(cards[1]).toHaveTextContent('Run 1')
      expect(cards[1]).toHaveTextContent('Completed')
      expect(cards[1]).toHaveTextContent("Assigned · Builder on Ada's laptop")
      // The run that is going on is among the comments, not here.
      expect(screen.queryByText('Run 3')).not.toBeInTheDocument()
    })

    it('numbers the runs in time order, counting the one that is going on, and shows a retry as an attempt of its own', async () => {
      const first = task({ id: taskId(1), issueId: ISSUE.id, status: 'completed', attempt: 1, trigger: 'assigned' })
      const second = task({ id: taskId(2), issueId: ISSUE.id, status: 'failed', attempt: 1, trigger: 'changes_requested' })
      const third = task({ id: taskId(3), issueId: ISSUE.id, status: 'completed', attempt: 2, trigger: 'retry' })
      const fourth = task({ id: taskId(4), issueId: ISSUE.id, status: 'running', attempt: 1, trigger: 'comment' })
      fakeServer(handlers([fourth, third, second, first]))
      await openIssue()

      const list = await screen.findByRole('list', { name: 'Run history' })
      const cards = within(list).getAllByRole('listitem')
      expect(cards.map((card) => card.textContent?.match(/Run \d+/)?.[0])).toEqual(['Run 3', 'Run 2', 'Run 1'])
      expect(cards[0]).toHaveTextContent("Retry · Builder on Ada's laptop · attempt 2")
      expect(cards[1]).not.toHaveTextContent('attempt')
      expect(within(await activity()).getByRole('button', { name: 'View log of run 4' })).toBeInTheDocument()
    })

    it('shows how long each run took and what it cost', async () => {
      fakeServer(handlers([WAITING, FAILED, DONE]))
      await openIssue()

      await screen.findByRole('list', { name: 'Run history' })
      expect(historyCard(1)).toHaveTextContent('3m 05s')
      expect(historyCard(1)).toHaveTextContent('1.2k in / 340 out tokens')
      expect(historyCard(1)).toHaveTextContent('$0.05')
      expect(historyCard(2)).toHaveTextContent('30m 00s')
      expect(historyCard(2)).toHaveTextContent('The tool did not answer for 30 minutes.')
    })

    it('keeps the failure of the newest run of an agent out of the history: it is among the comments, with its retry', async () => {
      fakeServer(handlers([FAILED, DONE]))
      await openIssue()

      const list = await screen.findByRole('list', { name: 'Run history' })
      expect(within(list).getAllByRole('listitem')).toHaveLength(1)
      expect(within(list).getByText('Run 1')).toBeInTheDocument()
      expect(within(await activity()).getByRole('note')).toHaveTextContent('The tool did not answer for 30 minutes.')
    })

    it('keeps the log of a finished run closed until asked, then shows it in a dialog', async () => {
      const server = fakeServer(
        handlers([DONE], { [logPath(DONE.id)]: () => json(200, [taskMessage(0, 'text', 'All done')]) }),
      )
      await openIssue()
      const user = userEvent.setup()
      await screen.findByRole('list', { name: 'Run history' })
      expect(server.calls(logPath(DONE.id))).toHaveLength(0)

      await user.click(within(historyCard(1)).getByRole('button', { name: 'View log of run 1' }))

      const dialog = await screen.findByRole('dialog', { name: /Log of run 1/ })
      expect(await within(dialog).findByText('All done')).toBeInTheDocument()
      expect(server.calls(logPath(DONE.id))).toHaveLength(1)
    })

    it('says so when a finished run left no output', async () => {
      fakeServer(handlers([DONE], { [logPath(DONE.id)]: () => json(200, []) }))
      await openIssue()
      const user = userEvent.setup()

      await user.click(await screen.findByRole('button', { name: 'View log of run 1' }))

      expect(await screen.findByText('This run left no output.')).toBeInTheDocument()
    })

    it('offers a retry when the runs cannot be loaded', async () => {
      let healthy = false
      fakeServer(handlers([DONE], { [TASKS]: () => (healthy ? json(200, [DONE]) : problem(500, {})) }))
      await openIssue()
      const user = userEvent.setup()

      expect(await screen.findByText('Could not load the agent runs.')).toBeInTheDocument()
      healthy = true
      await user.click(screen.getByRole('button', { name: 'Try again' }))

      expect(await screen.findByRole('list', { name: 'Run history' })).toBeInTheDocument()
    })
  })
})
