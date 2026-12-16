import { useMutation, useQueryClient } from '@tanstack/react-query'
import { meQueryKey, type Me } from '@/features/auth'
import { removeAvatar, updateProfile, uploadAvatar } from './api'

/**
 * A change of the signed-in person's profile. The answer replaces the one cached copy of the person, so the account
 * menu follows without a reload. Changes run one after the other (`scope`): each answer holds the whole profile, and an
 * older one arriving last would bring back what the newer one changed.
 */
function useProfileMutation<T>(send: (input: T) => Promise<Me>) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: send,
    scope: { id: 'profile' },
    onSuccess: async (me) => {
      await queryClient.cancelQueries({ queryKey: meQueryKey, exact: true })
      queryClient.setQueryData(meQueryKey, me)
    },
  })
}

export function useUpdateProfile() {
  return useProfileMutation(updateProfile)
}

export function useUploadAvatar() {
  return useProfileMutation(uploadAvatar)
}

export function useRemoveAvatar() {
  return useProfileMutation<void>(removeAvatar)
}
