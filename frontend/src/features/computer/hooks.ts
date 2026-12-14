import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { disconnectMachine, fetchMachines } from './api'

/** The person's own computers: account data, so the key starts with `me`, not a workspace. */
export const machinesQueryKey = ['me', 'machines'] as const

export function useMachines() {
  return useQuery({ queryKey: machinesQueryKey, queryFn: fetchMachines })
}

export function useDisconnectMachine() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: disconnectMachine,
    onSettled: () => queryClient.invalidateQueries({ queryKey: machinesQueryKey }),
  })
}
