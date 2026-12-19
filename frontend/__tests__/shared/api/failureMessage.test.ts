import { describe, expect, it } from 'vitest'
import { ApiError } from '@/shared/api/errors'
import { failureMessage } from '@/shared/api/failureMessage'

describe('failureMessage', () => {
  it.each([0, 503])('says temporary trouble is temporary (%d)', (status) => {
    expect(failureMessage(new ApiError({ status }), 'x')).toBe('Orchestragent is temporarily unavailable. Try again in a moment.')
  })

  it("uses the server's reason for a refused request", () => {
    expect(failureMessage(new ApiError({ status: 409, code: 'status.last_in_category', detail: 'Last one.' }), 'x')).toBe('Last one.')
  })

  it.each([
    ['a server error', new ApiError({ status: 500, code: 'internal', detail: 'Boom' })],
    ['a refusal without a code', new ApiError({ status: 400, detail: 'Bad' })],
    ['something else', new Error('parse')],
  ])('uses the fallback for %s', (_what, error) => {
    expect(failureMessage(error, 'Fallback')).toBe('Fallback')
  })
})
