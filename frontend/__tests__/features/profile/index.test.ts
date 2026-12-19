import { describe, expect, it, vi } from 'vitest'
import * as profile from '@/features/profile'
import { AvatarCropDialog } from '@/features/profile/components/AvatarCropDialog'
import { AvatarField } from '@/features/profile/components/AvatarField'
import { DeleteAccountSection } from '@/features/profile/components/DeleteAccountSection'
import { ProfileForm } from '@/features/profile/components/ProfileForm'
import { PICTURE_TYPES, pictureError } from '@/features/profile/rules'

vi.mock('@/features/profile/components/AvatarCropDialog', () => ({ AvatarCropDialog: () => null }))
vi.mock('@/features/profile/components/AvatarField', () => ({ AvatarField: () => null }))
vi.mock('@/features/profile/components/DeleteAccountSection', () => ({ DeleteAccountSection: () => null }))
vi.mock('@/features/profile/components/ProfileForm', () => ({ ProfileForm: () => null }))

describe('features/profile', () => {
  it('shares the profile parts and, for the workspace picture, the crop dialog and the picture rules', () => {
    expect({ ...profile }).toEqual({ AvatarCropDialog, AvatarField, DeleteAccountSection, PICTURE_TYPES, ProfileForm, pictureError })
  })
})
