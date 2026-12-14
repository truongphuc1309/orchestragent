import { describe, expect, it, vi } from 'vitest'
import * as computer from '@/features/computer'
import { ConnectComputerGuide } from '@/features/computer/components/ConnectComputerGuide'
import { ConnectedComputers } from '@/features/computer/components/ConnectedComputers'

vi.mock('@/features/computer/components/ConnectComputerGuide', () => ({ ConnectComputerGuide: () => null }))
vi.mock('@/features/computer/components/ConnectedComputers', () => ({ ConnectedComputers: () => null }))

describe('features/computer', () => {
  it('shares the list and the guide', () => {
    expect({ ...computer }).toEqual({ ConnectComputerGuide, ConnectedComputers })
  })
})
