import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { goTo, signInUrl } from '@/shared/api/location'
import { approveDeviceRequest, denyDeviceRequest, fetchDeviceRequest, fetchMe, signOut } from './api'
import type { DeviceRequest, DeviceRequestState } from './schemas'

/** The session is account data, not workspace data, so its keys do not start with a workspace. */
export const meQueryKey = ['me'] as const

export function deviceRequestQueryKey(userCode: string) {
  return ['me', 'device-requests', userCode] as const
}

/** The signed-in person. Fails with ApiError 401 when nobody is signed in. */
export function useMe() {
  return useQuery({ queryKey: meQueryKey, queryFn: fetchMe, staleTime: 5 * 60_000 })
}

/** Signs out, then loads the sign-in page (a full load drops every cached answer of the old session). */
export function useSignOut() {
  return useMutation({
    mutationFn: signOut,
    onSuccess: () => goTo(signInUrl({ notice: 'signed_out' })),
  })
}

/**
 * The connection request behind a code. Only read here: looking at a request never approves it. Wrong codes count
 * against a limit on the server, so the query is never refetched on its own.
 */
export function useDeviceRequest(userCode: string) {
  return useQuery({
    queryKey: deviceRequestQueryKey(userCode),
    queryFn: () => fetchDeviceRequest(userCode),
    staleTime: Infinity,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  })
}

function useAnswerDeviceRequest(userCode: string, send: (code: string) => Promise<void>, state: DeviceRequestState) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: () => send(userCode),
    onSuccess: () => {
      queryClient.setQueryData<DeviceRequest>(deviceRequestQueryKey(userCode), (request) =>
        request === undefined ? request : { ...request, state },
      )
    },
  })
}

export function useApproveDeviceRequest(userCode: string) {
  return useAnswerDeviceRequest(userCode, approveDeviceRequest, 'approved')
}

export function useDenyDeviceRequest(userCode: string) {
  return useAnswerDeviceRequest(userCode, denyDeviceRequest, 'denied')
}
