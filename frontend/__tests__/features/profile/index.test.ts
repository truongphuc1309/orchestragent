import { describe, expect, it, vi } from 'vitest'
import * as profile from '@/features/profile'
import { AvatarField } from '@/features/profile/components/AvatarField'
import { DeleteAccountSection } from '@/features/profile/components/DeleteAccountSection'
import { ProfileForm } from '@/features/profile/components/ProfileForm'

vi.mock('@/features/profile/components/AvatarField', () => ({ AvatarField: () => null }))
vi.mock('@/features/profile/components/DeleteAccountSection', () => ({ DeleteAccountSection: () => null }))
vi.mock('@/features/profile/components/ProfileForm', () => ({ ProfileForm: () => null }))

describe('features/profile', () => {
  it('shares only what the page needs', () => {
    expect({ ...profile }).toEqual({ AvatarField, DeleteAccountSection, ProfileForm })
  })
})
