import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from '@/shared/api/errors'
import { openEventStream, type IEventSourceLike } from '@/shared/api/eventStream'
import { refreshSession, sessionGeneration } from '@/shared/api/session'

vi.mock('@/shared/api/session', () => ({
  refreshSession: vi.fn(() => Promise.resolve()),
  sessionGeneration: vi.fn(() => 7),
}))

class FakeSource implements IEventSourceLike {
  onerror: ((event: Event) => void) | null = null
  closed = false
  listeners = new Map<string, (event: MessageEvent) => void>()
  constructor(readonly url: string) {}
  addEventListener(type: string, listener: (event: MessageEvent) => void) {
    this.listeners.set(type, listener)
  }
  close() {
    this.closed = true
  }
  emit(type: string, data: string) {
    this.listeners.get(type)?.(new MessageEvent(type, { data }))
  }
  fail() {
    this.onerror?.(new Event('error'))
  }
}

let sources: FakeSource[] = []
function createSource(url: string) {
  const source = new FakeSource(url)
  sources.push(source)
  return source
}

function latest(): FakeSource {
  const source = sources.at(-1)
  if (!source) throw new Error('no stream was opened')
  return source
}

beforeEach(() => {
  sources = []
  vi.mocked(refreshSession).mockReset().mockResolvedValue(undefined)
  vi.mocked(sessionGeneration).mockReturnValue(7)
})

describe('openEventStream', () => {
  it('opens the stream and hands every named event to its listener', () => {
    const onIssue = vi.fn()
    openEventStream('/api/workspaces/1/events', { listeners: { 'issue.updated': onIssue }, createSource })
    expect(latest().url).toBe('/api/workspaces/1/events')
    latest().emit('issue.updated', '{"id":"1"}')
    expect(onIssue).toHaveBeenCalledWith(expect.objectContaining({ data: '{"id":"1"}' }))
  })

  it('refreshes the session after an error and opens the stream again', async () => {
    const onIssue = vi.fn()
    openEventStream('/api/events', { listeners: { 'issue.updated': onIssue }, createSource })
    const first = latest()
    first.fail()
    expect(first.closed).toBe(true)
    expect(refreshSession).toHaveBeenCalledWith(7)
    await vi.waitFor(() => expect(sources).toHaveLength(2))
    latest().emit('issue.updated', 'again')
    expect(onIssue).toHaveBeenCalledWith(expect.objectContaining({ data: 'again' }))
  })

  it('stops when the session is over', async () => {
    vi.mocked(refreshSession).mockRejectedValue(new ApiError({ status: 401, code: 'auth.unauthenticated' }))
    vi.useFakeTimers()
    try {
      openEventStream('/api/events', { listeners: {}, createSource, retryDelayMs: 100 })
      latest().fail()
      await vi.advanceTimersByTimeAsync(1000)
      expect(sources).toHaveLength(1)
    } finally {
      vi.useRealTimers()
    }
  })

  it('waits and tries again when the refresh fails for a temporary reason', async () => {
    vi.mocked(refreshSession)
      .mockRejectedValueOnce(new ApiError({ status: 503, code: 'auth.unavailable' }))
      .mockResolvedValue(undefined)
    vi.useFakeTimers()
    try {
      openEventStream('/api/events', { listeners: {}, createSource, retryDelayMs: 100 })
      latest().fail()
      await vi.advanceTimersByTimeAsync(50)
      expect(sources).toHaveLength(1)
      await vi.advanceTimersByTimeAsync(60)
      expect(sources).toHaveLength(2)
    } finally {
      vi.useRealTimers()
    }
  })

  it('closes the open stream and never reconnects once closed', async () => {
    const stream = openEventStream('/api/events', { listeners: {}, createSource })
    const first = latest()
    stream.close()
    expect(first.closed).toBe(true)
    first.fail()
    await Promise.resolve()
    expect(refreshSession).not.toHaveBeenCalled()
    expect(sources).toHaveLength(1)
  })

  it('does not reconnect when closed while a refresh is running', async () => {
    let finish: () => void = () => {}
    vi.mocked(refreshSession).mockReturnValue(
      new Promise<void>((resolve) => {
        finish = resolve
      }),
    )
    const stream = openEventStream('/api/events', { listeners: {}, createSource })
    latest().fail()
    stream.close()
    finish()
    await vi.waitFor(() => expect(refreshSession).toHaveBeenCalledTimes(1))
    await Promise.resolve()
    expect(sources).toHaveLength(1)
  })

  it('uses EventSource by default', () => {
    const created: string[] = []
    class BrowserSource extends FakeSource {
      constructor(url: string) {
        super(url)
        created.push(url)
      }
    }
    vi.stubGlobal('EventSource', BrowserSource)
    try {
      const stream = openEventStream('/api/events', { listeners: {} })
      expect(created).toEqual(['/api/events'])
      stream.close()
    } finally {
      vi.unstubAllGlobals()
    }
  })
})
