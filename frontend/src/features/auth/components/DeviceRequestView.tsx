import { Loader2 } from 'lucide-react'
import type * as React from 'react'
import { ApiError, isApiError } from '@/shared/api/errors'
import { Notice } from '@/shared/components/Notice'
import { Button } from '@/shared/ui/button'
import { useApproveDeviceRequest, useDenyDeviceRequest, useDeviceRequest } from '../hooks'
import type { DeviceRequest } from '../schemas'

const UNAVAILABLE = 'Orchestragent is temporarily unavailable. Try again in a moment.'

function Title({ children }: { children: React.ReactNode }) {
  return <h1 className="text-center text-xl leading-6 font-semibold">{children}</h1>
}

function tooManyCodes(retryAfterSeconds: number | null): string {
  if (retryAfterSeconds === null) return 'Too many wrong codes. Try again later.'
  const minutes = Math.max(1, Math.ceil(retryAfterSeconds / 60))
  return `Too many wrong codes. Try again in ${minutes} ${minutes === 1 ? 'minute' : 'minutes'}.`
}

function failureText(error: unknown, otherwise: string): string {
  return error instanceof ApiError && error.retryable ? UNAVAILABLE : otherwise
}

function Expired({ onEnterAnotherCode }: { onEnterAnotherCode: () => void }) {
  return (
    <>
      <Title>No pending request for this code</Title>
      <Notice tone="warning">This code expired. Run orchestragent login again.</Notice>
      <Button className="h-10 w-full" onClick={onEnterAnotherCode}>
        Enter another code
      </Button>
    </>
  )
}

function Details({ request }: { request: DeviceRequest }) {
  const rows: [string, string][] = [
    ['Computer', request.hostname],
    ['System', request.os],
    ['CLI version', request.cliVersion],
    ['Network address', request.ipAddress],
  ]
  return (
    <dl className="grid grid-cols-[max-content_1fr] gap-x-4 gap-y-1">
      {rows.map(([term, value]) => (
        <div key={term} className="contents">
          <dt className="text-muted-foreground">{term}</dt>
          <dd className="min-w-0 font-semibold break-words">{value}</dd>
        </div>
      ))}
    </dl>
  )
}

/**
 * The approval screen of a connection request (UI-SPEC 6.16). Opening it only READS the request: nothing is
 * approved or denied until the person presses a button.
 */
export function DeviceRequestView({
  userCode,
  onEnterAnotherCode,
}: {
  userCode: string
  onEnterAnotherCode: () => void
}) {
  const request = useDeviceRequest(userCode)
  const approve = useApproveDeviceRequest(userCode)
  const deny = useDenyDeviceRequest(userCode)
  const answerError = approve.error ?? deny.error

  if (isApiError(answerError, 404)) return <Expired onEnterAnotherCode={onEnterAnotherCode} />
  if (isApiError(answerError, 409)) {
    return (
      <>
        <Title>Request already answered</Title>
        <Notice tone="info">This request was already approved or denied. Nothing changed.</Notice>
      </>
    )
  }

  if (request.isPending) {
    return (
      <div role="status" className="flex items-center justify-center gap-2 py-6 text-muted-foreground">
        <Loader2 className="size-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />
        Looking up the code...
      </div>
    )
  }

  if (request.isError) {
    if (isApiError(request.error, 404)) return <Expired onEnterAnotherCode={onEnterAnotherCode} />
    if (isApiError(request.error, 429)) {
      return (
        <>
          <Title>Connect a computer</Title>
          <Notice tone="danger">{tooManyCodes(request.error.retryAfterSeconds)}</Notice>
        </>
      )
    }
    return (
      <>
        <Title>Connect a computer</Title>
        <Notice
          tone="danger"
          action={
            <Button size="sm" onClick={() => void request.refetch()}>
              Try again
            </Button>
          }
        >
          {failureText(request.error, 'Could not load this request.')}
        </Notice>
      </>
    )
  }

  const data = request.data
  if (data.state === 'approved') {
    return (
      <>
        <Title>Computer connected</Title>
        <Notice tone="success">
          {data.hostname} is connected. You can close this tab and go back to your terminal.
        </Notice>
      </>
    )
  }
  if (data.state === 'denied') {
    return (
      <>
        <Title>Request denied</Title>
        <Notice tone="info">Request denied. Nothing was connected.</Notice>
      </>
    )
  }

  const busy = approve.isPending || deny.isPending
  return (
    <>
      <Title>Connect a computer to your account?</Title>
      <Details request={data} />
      <div className="flex flex-col items-center gap-1 rounded-md bg-muted px-3 py-3">
        <span className="text-xs text-muted-foreground">Code in your terminal</span>
        <span className="font-mono text-2xl font-semibold tracking-widest">{data.userCode}</span>
      </div>
      <Notice tone="warning">
        Only approve if you ran orchestragent login yourself just now. This computer will be able to run agents as you.
      </Notice>
      {answerError !== null && (
        <Notice tone="danger">{failureText(answerError, 'Could not send your answer. Try again.')}</Notice>
      )}
      <div className="flex gap-2">
        <Button
          variant="primary"
          className="h-10 flex-1"
          loading={approve.isPending}
          disabled={busy}
          onClick={() => approve.mutate()}
        >
          Approve
        </Button>
        <Button className="h-10 flex-1" loading={deny.isPending} disabled={busy} onClick={() => deny.mutate()}>
          Deny
        </Button>
      </div>
    </>
  )
}
