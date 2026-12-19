import { describe, expect, it, vi } from 'vitest'
import * as status from '@/features/status'
import { StatusLozenge } from '@/features/status/components/StatusLozenge'
import { StatusSettings } from '@/features/status/components/StatusSettings'
import { useStatuses } from '@/features/status/hooks'
import { canManageStatuses } from '@/features/status/permissions'

vi.mock('@/features/status/components/StatusSettings', () => ({ StatusSettings: () => null }))
vi.mock('@/features/status/hooks', () => ({ useStatuses: () => null }))

describe('features/status', () => {
  it('shares what the pages need', () => {
    expect({ ...status }).toEqual({ StatusLozenge, StatusSettings, canManageStatuses, useStatuses })
  })
})
