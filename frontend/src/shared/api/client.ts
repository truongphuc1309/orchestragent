import type { z } from 'zod'
import { errorFromResponse } from './errors'
import { send, type SendOptions } from './http'
import { refreshSession, sessionGeneration } from './session'

export type RequestOptions = SendOptions

/**
 * Sends a request; on 401 `auth.token_expired` renews the session (one shared refresh) and sends it once more.
 * Any other failure is thrown as an ApiError.
 */
async function call(path: string, options?: RequestOptions): Promise<Response> {
  const seen = sessionGeneration()
  let response = await send(path, options)
  if (response.status === 401) {
    const error = await errorFromResponse(response)
    if (error.code !== 'auth.token_expired') throw error
    await refreshSession(seen)
    response = await send(path, options)
  }
  if (!response.ok) throw await errorFromResponse(response)
  return response
}

/** A request whose answer is JSON, parsed with `schema` (a ZodError when the server sends another shape). */
export async function apiRequest<T>(path: string, schema: z.ZodType<T>, options?: RequestOptions): Promise<T> {
  const response = await call(path, options)
  return schema.parse(await response.json())
}

/** A request whose answer has no body that matters (204). */
export async function apiSend(path: string, options?: RequestOptions): Promise<void> {
  await call(path, options)
}
