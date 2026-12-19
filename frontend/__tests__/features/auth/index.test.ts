import { describe, expect, it, vi } from 'vitest'
import * as auth from '@/features/auth'
import { AccountMenu } from '@/features/auth/components/AccountMenu'
import { DeviceApproval } from '@/features/auth/components/DeviceApproval'
import { GoogleSignIn } from '@/features/auth/components/GoogleSignIn'
import { SignedInBar } from '@/features/auth/components/SignedInBar'
import { meQueryKey, useMe, useSignOut } from '@/features/auth/hooks'
import { meSchema } from '@/features/auth/schemas'

vi.mock('@/features/auth/components/AccountMenu', () => ({ AccountMenu: () => null }))
vi.mock('@/features/auth/components/DeviceApproval', () => ({ DeviceApproval: () => null }))
vi.mock('@/features/auth/components/GoogleSignIn', () => ({ GoogleSignIn: () => null }))
vi.mock('@/features/auth/components/SignedInBar', () => ({ SignedInBar: () => null }))
vi.mock('@/features/auth/hooks', () => ({ meQueryKey: ['me'], useMe: () => null, useSignOut: () => null }))

describe('features/auth', () => {
  it('shares only what pages and app need', () => {
    expect({ ...auth }).toEqual({
      AccountMenu,
      DeviceApproval,
      GoogleSignIn,
      SignedInBar,
      meQueryKey,
      meSchema,
      useMe,
      useSignOut,
    })
  })
})
