import { act } from '@testing-library/react'
import { vi, type Mock } from 'vitest'

/** What a component reads of a TanStack mutation; tests set `isPending` and `error` to show each state. */
export type FakeMutation = {
  mutate: Mock
  mutateAsync: Mock
  reset: Mock
  isPending: boolean
  error: Error | null
  variables: unknown
}

export function fakeMutation(): FakeMutation {
  return { mutate: vi.fn(), mutateAsync: vi.fn(), reset: vi.fn(), isPending: false, error: null, variables: undefined }
}

/** Runs the `onSuccess` the component passed with its call number `call` of `mutate`. */
export function succeed(mutation: FakeMutation, value: unknown, call = 0) {
  const [input, options] = mutation.mutate.mock.calls[call] ?? []
  act(() => options?.onSuccess?.(value, input))
}

/** Runs the `onError` the component passed with its call number `call` of `mutate`. */
export function fail(mutation: FakeMutation, error: Error, call = 0) {
  const [input, options] = mutation.mutate.mock.calls[call] ?? []
  act(() => options?.onError?.(error, input))
}
