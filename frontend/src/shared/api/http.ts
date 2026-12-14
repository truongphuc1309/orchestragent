import { ApiError } from './errors'

export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'

export type SendOptions = {
  method?: HttpMethod
  /** Sent as JSON. Leave it out for requests without a body. */
  body?: unknown
}

const WRITES: ReadonlySet<HttpMethod> = new Set(['POST', 'PUT', 'PATCH', 'DELETE'])

/** The value of a cookie that JavaScript may read (the CSRF token), or null. */
export function readCookie(name: string): string | null {
  for (const part of document.cookie.split(';')) {
    const [key, ...value] = part.trim().split('=')
    if (key === name) return decodeURIComponent(value.join('='))
  }
  return null
}

/**
 * One request to the app's own server, as is: the session cookies go with it (same origin), writes carry the CSRF
 * header copied from the `XSRF-TOKEN` cookie (double-submit). No retry and no refresh here: see `client.ts`.
 * A network failure becomes an ApiError with status 0.
 */
export async function send(path: string, { method = 'GET', body }: SendOptions = {}): Promise<Response> {
  const headers = new Headers({ Accept: 'application/json, application/problem+json' })
  if (body !== undefined) headers.set('Content-Type', 'application/json')
  if (WRITES.has(method)) {
    const token = readCookie('XSRF-TOKEN')
    if (token !== null) headers.set('X-XSRF-TOKEN', token)
  }
  try {
    return await fetch(new URL(path, window.location.origin), {
      method,
      headers,
      credentials: 'same-origin',
      body: body === undefined ? undefined : JSON.stringify(body),
    })
  } catch {
    throw new ApiError({ status: 0, code: 'network.unreachable', detail: 'The server could not be reached.' })
  }
}
