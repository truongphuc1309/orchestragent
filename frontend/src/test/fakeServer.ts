import { vi } from 'vitest'
import { DEFAULT_STATUSES } from './fixtures'

export interface RecordedRequest {
  method: string
  path: string
  headers: Headers
  /** The parsed JSON body; undefined for any other body. */
  body: unknown
  /** The body exactly as sent (for example the `FormData` of an upload). */
  rawBody: BodyInit | null | undefined
  credentials: RequestCredentials | undefined
}

type Handler = (request: RecordedRequest) => Response | Promise<Response>

export function json(status: number, body: unknown, contentType = 'application/json'): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': contentType } })
}

export function problem(status: number, body: Record<string, unknown>): Response {
  return json(status, { status, ...body }, 'application/problem+json')
}

export function noContent(): Response {
  return new Response(null, { status: 204 })
}

/**
 * The requests the workspace pages make in the background: the unread count of the inbox badge, the active
 * projects listed under "Projects", and the statuses (every issue page needs them for its columns, pickers and
 * filters). Unless a test handles them itself, they are answered with zero, no projects and the three statuses
 * every workspace starts with (To do, In Progress, Done), so page tests do not all have to list them. Nothing
 * else has a default (the project list with archived projects, which issue pages ask for, is not one of them).
 */
const UNREAD_COUNT = /^\/api\/workspaces\/[^/]+\/inbox\/unread-count$/
const ACTIVE_PROJECTS = /^\/api\/workspaces\/[^/]+\/projects$/
const STATUSES = /^\/api\/workspaces\/[^/]+\/statuses$/

function ambientHandler(method: string, path: string): Handler | undefined {
  if (method !== 'GET') {
    return undefined
  }
  if (UNREAD_COUNT.test(path)) {
    return () => json(200, { unreadCount: 0 })
  }
  if (STATUSES.test(path)) {
    return () => json(200, DEFAULT_STATUSES)
  }
  return ACTIVE_PROJECTS.test(path) ? () => json(200, []) : undefined
}

/**
 * Replaces `fetch` with a table of handlers keyed by "METHOD /path". A request nobody handles fails the
 * test loudly, so tests can never silently talk to a real server (the navigation's background requests are the
 * only exception, see {@link ambientHandler}).
 */
export function fakeServer(handlers: Record<string, Handler>) {
  const requests: RecordedRequest[] = []
  const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const path = typeof input === 'string' ? input : input instanceof URL ? input.pathname : input.url
    const method = (init?.method ?? 'GET').toUpperCase()
    const rawBody = typeof init?.body === 'string' ? init.body : undefined
    const request: RecordedRequest = {
      method,
      path,
      headers: new Headers(init?.headers),
      body: rawBody === undefined ? undefined : JSON.parse(rawBody),
      rawBody: init?.body,
      credentials: init?.credentials,
    }
    requests.push(request)
    const handler = handlers[`${method} ${path}`] ?? ambientHandler(method, path)
    if (handler === undefined) {
      throw new Error(`Unhandled request in test: ${method} ${path}`)
    }
    return handler(request)
  })
  vi.stubGlobal('fetch', fetchMock)
  return {
    requests,
    calls: (key: string) => requests.filter((request) => `${request.method} ${request.path}` === key),
  }
}
