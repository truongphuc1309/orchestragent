import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { routes } from '@/app/routes'
import { ACME, ADA, agent, agentId, runtime, runtimeId } from '@/test/fixtures'
import { fakeServer, json, problem, type RecordedRequest } from '@/test/fakeServer'
import { stubImagesAsLoaded } from '@/test/images'
import { renderRoutes } from '@/test/render'
import type { Agent } from '../schemas'

const BASE = `/api/workspaces/${ACME.id}`
const AGENTS = `GET ${BASE}/agents`
const POST_AGENT = `POST ${BASE}/agents`
const AVATAR_URL = `${BASE}/agents/${agentId(1)}/avatar/0198f1c0-0000-7000-8000-0000000000f2`

const BUILDER = agent({ id: agentId(1), name: 'Builder', model: 'sonnet', effort: 'high', permissionMode: 'auto' })

function png(name = 'bot.png', size = 128): File {
  return new File([new Uint8Array(size)], name, { type: 'image/png' })
}

type Handler = (request: RecordedRequest) => Response | Promise<Response>

function bodyOf(request: RecordedRequest): Record<string, unknown> {
  const body = request.body
  return typeof body === 'object' && body !== null ? { ...body } : {}
}

/** The agents page with one agent; the fake server keeps the agent list and its picture like the real one. */
function setup(extra: Record<string, Handler> = {}, start: Agent[] = [BUILDER]) {
  let agents = start
  const server = fakeServer({
    'GET /api/me': () => json(200, ADA),
    'GET /api/workspaces': () => json(200, [ACME]),
    [AGENTS]: () => json(200, agents),
    [`GET ${BASE}/runtimes`]: () => json(200, [runtime({ id: runtimeId(1) })]),
    [`PUT ${BASE}/agents/${BUILDER.id}`]: (request) => json(200, { ...BUILDER, ...bodyOf(request) }),
    [`PUT ${BASE}/agents/${BUILDER.id}/avatar`]: () => {
      agents = agents.map((candidate) => (candidate.id === BUILDER.id ? { ...candidate, avatarUrl: AVATAR_URL } : candidate))
      return json(200, agents[0])
    },
    [`DELETE ${BASE}/agents/${BUILDER.id}/avatar`]: () => {
      agents = agents.map((candidate) => (candidate.id === BUILDER.id ? { ...candidate, avatarUrl: null } : candidate))
      return json(200, agents[0])
    },
    ...extra,
  })
  renderRoutes(routes, ['/w/acme/agents'])
  return server
}

async function openCreate() {
  const user = userEvent.setup()
  await screen.findByRole('heading', { name: 'Agents' })
  await user.click(screen.getByRole('button', { name: 'Create agent' }))
  const dialog = await screen.findByRole('dialog', { name: 'Create agent' })
  await waitFor(() => expect(within(dialog).getByRole('combobox', { name: 'Runtime' })).toHaveTextContent("Ada's laptop"))
  return { user, dialog }
}

async function openEdit(name = 'Builder') {
  const user = userEvent.setup()
  await user.click(await screen.findByRole('button', { name: `Edit ${name}` }))
  const dialog = await screen.findByRole('dialog', { name: 'Edit agent' })
  return { user, dialog }
}

/** Picks an option of one of the form's drop-downs. */
async function choose(user: ReturnType<typeof userEvent.setup>, dialog: HTMLElement, field: string, option: string) {
  await user.click(within(dialog).getByRole('combobox', { name: field }))
  await user.click(await screen.findByRole('option', { name: option }))
}

describe('the agent form', () => {
  beforeEach(() => {
    document.cookie = 'XSRF-TOKEN=test-token; path=/'
    stubImagesAsLoaded()
  })
  afterEach(() => {
    vi.unstubAllGlobals()
    document.cookie = 'XSRF-TOKEN=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/'
  })

  describe('model, effort and permission', () => {
    it('lists the Claude models, specific versions first and the latest aliases after them', async () => {
      setup({}, [])
      const { user, dialog } = await openCreate()

      await user.click(within(dialog).getByRole('combobox', { name: 'Model' }))

      const options = (await screen.findAllByRole('option')).map((option) => option.textContent)
      expect(options).toEqual([
        "Default (the tool's choice)",
        'Fable 5.2',
        'Opus 5.5',
        'Sonnet 5.5',
        'Haiku 5.5',
        'Fable (latest)',
        'Opus (latest)',
        'Sonnet (latest)',
        'Haiku (latest)',
      ])
      expect(screen.getByText('Specific versions')).toBeInTheDocument()
      expect(screen.getByText('Always the latest')).toBeInTheDocument()
    })

    it('lists the effort levels and the permission modes', async () => {
      setup({}, [])
      const { user, dialog } = await openCreate()

      await user.click(within(dialog).getByRole('combobox', { name: 'Effort' }))
      expect((await screen.findAllByRole('option')).map((option) => option.textContent)).toEqual([
        'Default',
        'Low',
        'Medium',
        'High',
        'Extra high',
        'Max',
      ])
      await user.keyboard('{Escape}')
      await user.click(within(dialog).getByRole('combobox', { name: 'Permission' }))
      expect((await screen.findAllByRole('option')).map((option) => option.textContent)).toEqual([
        'Default',
        'Plan',
        'Accept edits',
        'Auto',
        "Don't ask",
        'Bypass permissions',
      ])
    })

    it('sends the model, effort and permission that were chosen', async () => {
      const server = setup({ [POST_AGENT]: () => json(201, BUILDER) }, [])
      const { user, dialog } = await openCreate()

      await user.type(within(dialog).getByLabelText('Name'), 'Careful')
      await choose(user, dialog, 'Model', 'Opus 5.5')
      await choose(user, dialog, 'Effort', 'Extra high')
      await choose(user, dialog, 'Permission', 'Plan')
      await user.click(within(dialog).getByRole('button', { name: 'Create' }))

      await waitFor(() => expect(server.calls(POST_AGENT)).toHaveLength(1))
      expect(server.calls(POST_AGENT)[0]?.body).toEqual({
        name: 'Careful',
        instructions: '',
        runtimeId: runtimeId(1),
        model: 'claude-opus-5-5',
        effort: 'xhigh',
        permissionMode: 'plan',
      })
    })

    it('sends null for everything left on Default', async () => {
      const server = setup({ [POST_AGENT]: () => json(201, BUILDER) }, [])
      const { user, dialog } = await openCreate()

      expect(within(dialog).getByRole('combobox', { name: 'Model' })).toHaveTextContent("Default (the tool's choice)")
      expect(within(dialog).getByRole('combobox', { name: 'Effort' })).toHaveTextContent('Default')
      expect(within(dialog).getByRole('combobox', { name: 'Permission' })).toHaveTextContent('Default')
      await user.type(within(dialog).getByLabelText('Name'), 'Plain')
      await user.click(within(dialog).getByRole('button', { name: 'Create' }))

      await waitFor(() => expect(server.calls(POST_AGENT)).toHaveLength(1))
      expect(server.calls(POST_AGENT)[0]?.body).toMatchObject({ model: null, effort: null, permissionMode: null })
    })

    it('starts from the effort and permission of the agent and can set them back to Default', async () => {
      const server = setup()
      const { user, dialog } = await openEdit()

      expect(within(dialog).getByRole('combobox', { name: 'Effort' })).toHaveTextContent('High')
      expect(within(dialog).getByRole('combobox', { name: 'Permission' })).toHaveTextContent('Auto')
      await choose(user, dialog, 'Effort', 'Default')
      await choose(user, dialog, 'Permission', 'Default')
      await user.click(within(dialog).getByRole('button', { name: 'Save' }))

      await waitFor(() => expect(server.calls(`PUT ${BASE}/agents/${BUILDER.id}`)).toHaveLength(1))
      expect(server.calls(`PUT ${BASE}/agents/${BUILDER.id}`)[0]?.body).toMatchObject({
        model: 'sonnet',
        effort: null,
        permissionMode: null,
      })
    })

    it('keeps a model that is not in the list as a custom choice', async () => {
      const odd = agent({ id: agentId(1), name: 'Builder', model: 'claude-experimental-9' })
      const server = setup({ [`PUT ${BASE}/agents/${odd.id}`]: () => json(200, odd) }, [odd])
      const { user, dialog } = await openEdit()

      expect(within(dialog).getByRole('combobox', { name: 'Model' })).toHaveTextContent('Custom: claude-experimental-9')
      await user.click(within(dialog).getByRole('button', { name: 'Save' }))

      await waitFor(() => expect(server.calls(`PUT ${BASE}/agents/${odd.id}`)).toHaveLength(1))
      expect(server.calls(`PUT ${BASE}/agents/${odd.id}`)[0]?.body).toMatchObject({ model: 'claude-experimental-9' })
    })

    it('offers the custom model next to the listed ones, and lets the user leave it', async () => {
      const odd = agent({ id: agentId(1), name: 'Builder', model: 'claude-experimental-9' })
      const server = setup({ [`PUT ${BASE}/agents/${odd.id}`]: () => json(200, odd) }, [odd])
      const { user, dialog } = await openEdit()

      await user.click(within(dialog).getByRole('combobox', { name: 'Model' }))
      const options = (await screen.findAllByRole('option')).map((option) => option.textContent)
      expect(options).toContain('Custom: claude-experimental-9')
      await user.click(screen.getByRole('option', { name: 'Haiku (latest)' }))
      await user.click(within(dialog).getByRole('button', { name: 'Save' }))

      await waitFor(() => expect(server.calls(`PUT ${BASE}/agents/${odd.id}`)).toHaveLength(1))
      expect(server.calls(`PUT ${BASE}/agents/${odd.id}`)[0]?.body).toMatchObject({ model: 'haiku' })
    })

    it('explains the chosen effort and permission, and warns about bypassing permissions', async () => {
      setup({}, [])
      const { user, dialog } = await openCreate()
      expect(within(dialog).getByText(/Accept edits unless its owner changed it/)).toBeInTheDocument()
      expect(within(dialog).queryByRole('note')).not.toBeInTheDocument()

      await choose(user, dialog, 'Effort', 'Max')
      expect(within(dialog).getByText(/The most thinking the model can do/)).toBeInTheDocument()
      await choose(user, dialog, 'Permission', 'Plan')
      expect(within(dialog).getByText('Reads and plans only; it changes nothing.')).toBeInTheDocument()
      expect(within(dialog).queryByRole('note')).not.toBeInTheDocument()
      await choose(user, dialog, 'Permission', 'Bypass permissions')

      expect(within(dialog).getByRole('note')).toHaveTextContent("computer's owner must also allow it in the daemon settings")
      await choose(user, dialog, 'Permission', 'Auto')
      expect(within(dialog).queryByRole('note')).not.toBeInTheDocument()
    })

    it('shows the server\'s reason when it refuses a value', async () => {
      setup(
        { [POST_AGENT]: () => problem(400, { detail: 'Unknown effort: turbo', code: 'agent.invalid_effort' }) },
        [],
      )
      const { user, dialog } = await openCreate()

      await user.type(within(dialog).getByLabelText('Name'), 'Careful')
      await user.click(within(dialog).getByRole('button', { name: 'Create' }))

      expect(await within(dialog).findByText('Unknown effort: turbo')).toBeInTheDocument()
    })
  })

  describe('the picture', () => {
    it('shows the picture an agent has and lets it be replaced at once', async () => {
      const withPicture = { ...BUILDER, avatarUrl: `${BASE}/agents/${agentId(1)}/avatar/old` }
      const server = setup({}, [withPicture])
      const { user, dialog } = await openEdit()
      expect(dialog.querySelector(`img[src="${withPicture.avatarUrl}"]`)).not.toBeNull()
      expect(within(dialog).getByRole('button', { name: 'Change picture' })).toBeInTheDocument()

      const file = png()
      await user.upload(within(dialog).getByLabelText('Picture file'), file)

      expect(await screen.findByText('Picture updated')).toBeInTheDocument()
      const [request] = server.calls(`PUT ${BASE}/agents/${BUILDER.id}/avatar`)
      expect(request?.rawBody).toBeInstanceOf(FormData)
      expect(request?.rawBody instanceof FormData && request.rawBody.get('file')).toBe(file)
      expect(request?.headers.get('X-XSRF-TOKEN')).toBe('test-token')
      await waitFor(() => expect(dialog.querySelector(`img[src="${AVATAR_URL}"]`)).not.toBeNull())
      // The picture is saved already: the dialog was not closed and the agent form was not sent.
      expect(server.calls(`PUT ${BASE}/agents/${BUILDER.id}`)).toHaveLength(0)
      expect(screen.getByRole('dialog', { name: 'Edit agent' })).toBeInTheDocument()
    })

    it('uploads a first picture and removes it again', async () => {
      const server = setup()
      const { user, dialog } = await openEdit()
      expect(within(dialog).queryByRole('button', { name: 'Remove picture' })).not.toBeInTheDocument()
      await user.upload(within(dialog).getByLabelText('Picture file'), png())
      expect(await screen.findByText('Picture updated')).toBeInTheDocument()

      await user.click(await within(dialog).findByRole('button', { name: 'Remove picture' }))

      expect(await screen.findByText('Picture removed')).toBeInTheDocument()
      expect(server.calls(`DELETE ${BASE}/agents/${BUILDER.id}/avatar`)).toHaveLength(1)
      expect(await within(dialog).findByRole('button', { name: 'Upload picture' })).toBeInTheDocument()
      expect(dialog.querySelector('img')).toBeNull()
    })

    it('checks the type and size of a file before sending it', async () => {
      const server = setup()
      const user = userEvent.setup({ applyAccept: false })
      await user.click(await screen.findByRole('button', { name: 'Edit Builder' }))
      const dialog = await screen.findByRole('dialog', { name: 'Edit agent' })
      const input = within(dialog).getByLabelText('Picture file')

      await user.upload(input, new File(['<svg/>'], 'logo.svg', { type: 'image/svg+xml' }))
      expect(await within(dialog).findByRole('alert')).toHaveTextContent('Choose a PNG, JPEG or WebP image.')
      await user.upload(input, png('big.png', 2 * 1024 * 1024 + 1))
      expect(await within(dialog).findByRole('alert')).toHaveTextContent('The photo must be at most 2 MB.')

      expect(server.calls(`PUT ${BASE}/agents/${BUILDER.id}/avatar`)).toHaveLength(0)
    })

    it('shows the reason when the server refuses the picture', async () => {
      setup({
        [`PUT ${BASE}/agents/${BUILDER.id}/avatar`]: () =>
          problem(400, { detail: 'The picture must be a PNG, JPEG or WebP image', code: 'avatar.unsupported_type' }),
      })
      const { user, dialog } = await openEdit()

      await user.upload(within(dialog).getByLabelText('Picture file'), png())

      expect(await within(dialog).findByRole('alert')).toHaveTextContent('The picture must be a PNG, JPEG or WebP image')
      expect(within(dialog).getByRole('button', { name: 'Upload picture' })).toBeInTheDocument()
    })

    it('keeps a picture chosen for a new agent until the agent exists, then uploads it', async () => {
      const created = agent({ id: agentId(7), name: 'Fresh' })
      const order: string[] = []
      const server = setup(
        {
          [POST_AGENT]: () => {
            order.push('create')
            return json(201, created)
          },
          [`PUT ${BASE}/agents/${created.id}/avatar`]: () => {
            order.push('avatar')
            return json(200, { ...created, avatarUrl: AVATAR_URL })
          },
        },
        [],
      )
      const { user, dialog } = await openCreate()

      const file = png('fresh.png')
      await user.upload(within(dialog).getByLabelText('Picture file'), file)
      expect(server.calls(`PUT ${BASE}/agents/${created.id}/avatar`)).toHaveLength(0)
      await waitFor(() => expect(dialog.querySelector('img[src^="data:"]')).not.toBeNull())
      await user.type(within(dialog).getByLabelText('Name'), 'Fresh')
      await user.click(within(dialog).getByRole('button', { name: 'Create' }))

      await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
      expect(order).toEqual(['create', 'avatar'])
      const [upload] = server.calls(`PUT ${BASE}/agents/${created.id}/avatar`)
      expect(upload?.rawBody instanceof FormData && upload.rawBody.get('file')).toBe(file)
      expect(await screen.findByText('Fresh was created')).toBeInTheDocument()
    })

    it('uploads nothing for a new agent when the chosen picture was removed again', async () => {
      const created = agent({ id: agentId(7), name: 'Fresh' })
      const server = setup({ [POST_AGENT]: () => json(201, created) }, [])
      const { user, dialog } = await openCreate()

      await user.upload(within(dialog).getByLabelText('Picture file'), png())
      await user.click(await within(dialog).findByRole('button', { name: 'Remove picture' }))
      await user.type(within(dialog).getByLabelText('Name'), 'Fresh')
      await user.click(within(dialog).getByRole('button', { name: 'Create' }))

      await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
      expect(server.calls(POST_AGENT)).toHaveLength(1)
      expect(server.requests.filter((request) => request.path.endsWith('/avatar'))).toEqual([])
    })

    it('says so when the agent was created but its picture was refused', async () => {
      const created = agent({ id: agentId(7), name: 'Fresh' })
      setup(
        {
          [POST_AGENT]: () => json(201, created),
          [`PUT ${BASE}/agents/${created.id}/avatar`]: () =>
            problem(413, { detail: 'The file is too large', code: 'upload.too_large' }),
        },
        [],
      )
      const { user, dialog } = await openCreate()

      await user.upload(within(dialog).getByLabelText('Picture file'), png())
      await user.type(within(dialog).getByLabelText('Name'), 'Fresh')
      await user.click(within(dialog).getByRole('button', { name: 'Create' }))

      expect(await screen.findByText(/Fresh was created, but its picture was not uploaded: The file is too large/)).toBeInTheDocument()
      await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    })

    it('shows the picture of each agent on its card', async () => {
      const withPicture = { ...BUILDER, avatarUrl: AVATAR_URL }
      setup({}, [withPicture, agent({ id: agentId(2), name: 'Plain' })])

      const card = (await screen.findByRole('heading', { name: 'Builder' })).closest('li')
      const plain = screen.getByRole('heading', { name: 'Plain' }).closest('li')

      expect(card?.querySelector(`img[src="${AVATAR_URL}"]`)).not.toBeNull()
      expect(plain?.querySelector('img')).toBeNull()
      expect(plain?.querySelector('svg')).not.toBeNull()
    })
  })

  describe('the tabs', () => {
    it('keeps the Skills tab off while the agent is not created yet', async () => {
      setup({}, [])
      const { dialog } = await openCreate()

      expect(within(dialog).getByRole('tab', { name: 'Skills' })).toBeDisabled()
      expect(within(dialog).getByRole('tab', { name: 'Settings' })).toHaveAttribute('aria-selected', 'true')
      expect(within(dialog).getByText('Save the agent first, then add skills to it.')).toBeInTheDocument()
    })

    it('keeps what was typed when the user looks at the skills and comes back', async () => {
      setup({ [`GET ${BASE}/agents/${BUILDER.id}/skills`]: () => json(200, []) })
      const { user, dialog } = await openEdit()

      await user.clear(within(dialog).getByLabelText('Name'))
      await user.type(within(dialog).getByLabelText('Name'), 'Renamed')
      await choose(user, dialog, 'Effort', 'Low')
      await user.click(within(dialog).getByRole('tab', { name: 'Skills' }))
      expect(await within(dialog).findByText('No skills yet. Add the first one.')).toBeInTheDocument()
      await user.click(within(dialog).getByRole('tab', { name: 'Settings' }))

      expect(within(dialog).getByLabelText('Name')).toHaveValue('Renamed')
      expect(within(dialog).getByRole('combobox', { name: 'Effort' })).toHaveTextContent('Low')
    })
  })
})
