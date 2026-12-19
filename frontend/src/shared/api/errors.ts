import { z } from 'zod'

/** The parts of an RFC 7807 problem body the app reads. `code` is the server's machine-readable reason. */
const problemSchema = z.object({
  code: z.string().optional(),
  detail: z.string().optional(),
  title: z.string().optional(),
})

type ApiErrorInit = {
  status: number
  code?: string | null
  detail?: string | null
  retryAfterSeconds?: number | null
}

/**
 * A failed API call. `status` is the HTTP status (0 when the server could not be reached), `code` the `code` of
 * the problem body ("auth.token_expired", "device.not_found"...) or null.
 */
export class ApiError extends Error {
  readonly status: number
  readonly code: string | null
  readonly detail: string | null
  /** Seconds from the Retry-After header, when the server sent one. */
  readonly retryAfterSeconds: number | null

  constructor({ status, code = null, detail = null, retryAfterSeconds = null }: ApiErrorInit) {
    super(detail ?? code ?? `Request failed with status ${status}`)
    this.name = 'ApiError'
    this.status = status
    this.code = code
    this.detail = detail
    this.retryAfterSeconds = retryAfterSeconds
  }

  /** Temporary trouble (server unavailable, network down): try again later. Never a reason to sign out. */
  get retryable(): boolean {
    return this.status === 0 || this.status === 503
  }
}

/** True when `error` is an ApiError with this status (and this code, when given). */
export function isApiError(error: unknown, status: number, code?: string): error is ApiError {
  return error instanceof ApiError && error.status === status && (code === undefined || error.code === code)
}

/** Builds the ApiError of a failed response from its problem body, whatever shape the body has. */
export async function errorFromResponse(response: Response): Promise<ApiError> {
  let body: unknown
  try {
    body = await response.json()
  } catch {
    body = null
  }
  const parsed = problemSchema.safeParse(body)
  const problem = parsed.success ? parsed.data : {}
  return new ApiError({
    status: response.status,
    code: problem.code ?? null,
    detail: problem.detail ?? problem.title ?? null,
    retryAfterSeconds: retryAfter(response.headers.get('Retry-After')),
  })
}

function retryAfter(value: string | null): number | null {
  if (value === null || value.trim() === '') return null
  const seconds = Number(value)
  return Number.isFinite(seconds) && seconds >= 0 ? seconds : null
}
