import { HttpResponse } from 'msw'
import { setupServer } from 'msw/node'

/**
 * The fake server of the unit tests. It starts with NO handler: each test declares the requests it expects with
 * `server.use(...)`. Any other request fails the test (see `setup.ts`), so a component cannot call the API behind
 * a test's back.
 */
export const server = setupServer()

/** Requests that reached the fake server without a handler during the current test. */
export const unhandledRequests: string[] = []

export function listen() {
  server.listen({
    onUnhandledFrame: async ({ frame, defaults }) => {
      unhandledRequests.push(await frame.getUnhandledMessage())
      defaults.error()
    },
  })
}

/** Full address of a path of the app's own server, as the client sends it (jsdom's origin). */
export function apiUrl(path: string): string {
  return new URL(path, window.location.origin).toString()
}

/** An RFC 7807 problem answer with the server's `code`. */
export function problem(status: number, code: string, headers?: Record<string, string>) {
  return HttpResponse.json(
    { type: 'about:blank', title: 'Error', status, detail: `Problem ${code}`, instance: '/api', code },
    { status, headers: { 'Content-Type': 'application/problem+json', ...headers } },
  )
}

/** An empty 204 answer. */
export function noContent() {
  return new HttpResponse(null, { status: 204 })
}
