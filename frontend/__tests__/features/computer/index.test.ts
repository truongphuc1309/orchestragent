import { describe, expect, it, vi } from 'vitest'
import * as machine from '@/features/computer'
import { ConnectComputerGuide } from '@/features/computer/components/ConnectComputerGuide'
import { ConnectedComputers } from '@/features/computer/components/ConnectedComputers'
import { ConnectMachineCard } from '@/features/computer/components/ConnectMachineCard'

vi.mock('@/features/computer/components/ConnectComputerGuide', () => ({ ConnectComputerGuide: () => null }))
vi.mock('@/features/computer/components/ConnectedComputers', () => ({ ConnectedComputers: () => null }))
vi.mock('@/features/computer/components/ConnectMachineCard', () => ({ ConnectMachineCard: () => null }))

describe('features/machine', () => {
  it('shares the list, the guide and the sidebar card', () => {
    expect({ ...machine }).toEqual({ ConnectComputerGuide, ConnectedComputers, ConnectMachineCard })
  })
})
