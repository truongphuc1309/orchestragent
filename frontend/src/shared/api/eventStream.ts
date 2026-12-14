import { ApiError } from './errors'
import { refreshSession, sessionGeneration } from './session'

/** The part of `EventSource` the stream uses (tests give a fake). */
export interface IEventSourceLike {
  addEventListener(type: string, listener: (event: MessageEvent) => void): void
  close(): void
  onerror: ((event: Event) => void) | null
}

export type EventStreamOptions = {
  /** One listener per event name (`issue.updated`, `heartbeat`...). */
  listeners: Record<string, (event: MessageEvent) => void>
  createSource?: (url: string) => IEventSourceLike
  /** Wait before reconnecting after a refresh that failed for a temporary reason. */
  retryDelayMs?: number
}

export type EventStream = { close(): void }

function browserSource(url: string): IEventSourceLike {
  return new EventSource(url)
}

/**
 * A server-sent event stream that survives the end of an access token (design D4, D10): the server closes the stream
 * when the token it was opened with expires. On any error the stream closes, renews the session through the shared
 * refresh and opens again. A temporary failure of the refresh waits `retryDelayMs` and tries again; an ended
 * session stops the stream (the refresh has already sent the page to sign-in).
 */
export function openEventStream(
  path: string,
  { listeners, createSource = browserSource, retryDelayMs = 3000 }: EventStreamOptions,
): EventStream {
  let source: IEventSourceLike | null = null
  let closed = false
  let timer: ReturnType<typeof setTimeout> | undefined

  const connect = () => {
    if (closed) return
    const seen = sessionGeneration()
    const current = createSource(path)
    source = current
    for (const [type, listener] of Object.entries(listeners)) current.addEventListener(type, listener)
    current.onerror = () => {
      current.close()
      if (closed || source !== current) return
      source = null
      refreshSession(seen).then(connect, (error: unknown) => {
        if (error instanceof ApiError && error.status === 401) return
        timer = setTimeout(connect, retryDelayMs)
      })
    }
  }

  connect()
  return {
    close() {
      closed = true
      clearTimeout(timer)
      source?.close()
      source = null
    },
  }
}
