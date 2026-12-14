import { describe, expect, it } from 'vitest'
import { machineSchema, machinesSchema } from '@/features/computer/schemas'
import { OTHER_MACHINE, SAMPLE_MACHINE } from '../../support/samples'

describe('machineSchema', () => {
  it('reads a connected computer', () => {
    expect(machineSchema.parse(SAMPLE_MACHINE)).toEqual(SAMPLE_MACHINE)
  })

  it.each([
    ['an ID that is not a UUID', { ...SAMPLE_MACHINE, id: 'abc' }],
    ['a machine ID that is not a UUID', { ...SAMPLE_MACHINE, machineId: 'laptop' }],
    ['a date that is not a date-time', { ...SAMPLE_MACHINE, lastSeenAt: 'yesterday' }],
    ['a missing hostname', { ...SAMPLE_MACHINE, hostname: undefined }],
  ])('refuses %s', (_name, value) => {
    expect(machineSchema.safeParse(value).success).toBe(false)
  })
})

describe('machinesSchema', () => {
  it('reads a list, empty or not', () => {
    expect(machinesSchema.parse([])).toEqual([])
    expect(machinesSchema.parse([SAMPLE_MACHINE, OTHER_MACHINE])).toHaveLength(2)
  })
})
