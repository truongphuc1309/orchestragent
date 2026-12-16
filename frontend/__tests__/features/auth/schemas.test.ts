import { describe, expect, it } from 'vitest'
import { deviceRequestSchema, meSchema } from '@/features/auth/schemas'
import { SAMPLE_DEVICE_REQUEST, SAMPLE_ME } from '../../support/samples'

describe('meSchema', () => {
  it('reads the signed-in person', () => {
    expect(meSchema.parse(SAMPLE_ME)).toEqual(SAMPLE_ME)
  })

  it('reads a person without a picture', () => {
    expect(meSchema.parse({ ...SAMPLE_ME, avatarUrl: null }).avatarUrl).toBeNull()
  })

  it.each([
    ['an ID that is not a UUID', { ...SAMPLE_ME, id: '42' }],
    ['a missing email', { ...SAMPLE_ME, email: undefined }],
    ['a missing about text', { ...SAMPLE_ME, bio: undefined }],
    ['a picture on another server', { ...SAMPLE_ME, avatarUrl: 'https://lh3.googleusercontent.com/a/1' }],
    ['a picture address that runs a script', { ...SAMPLE_ME, avatarUrl: 'javascript:alert(1)' }],
  ])('refuses %s', (_name, value) => {
    expect(meSchema.safeParse(value).success).toBe(false)
  })
})

describe('deviceRequestSchema', () => {
  it('reads a connection request', () => {
    expect(deviceRequestSchema.parse(SAMPLE_DEVICE_REQUEST)).toEqual(SAMPLE_DEVICE_REQUEST)
  })

  it.each(['pending', 'approved', 'denied'])('accepts the state %s', (state) => {
    expect(deviceRequestSchema.safeParse({ ...SAMPLE_DEVICE_REQUEST, state }).success).toBe(true)
  })

  it('accepts an expiry with an offset and fractions of a second', () => {
    const value = { ...SAMPLE_DEVICE_REQUEST, expiresAt: '2026-12-13T10:10:00.123456+07:00' }
    expect(deviceRequestSchema.safeParse(value).success).toBe(true)
  })

  it.each([
    ['an unknown state', { ...SAMPLE_DEVICE_REQUEST, state: 'expired' }],
    ['an expiry that is not a date-time', { ...SAMPLE_DEVICE_REQUEST, expiresAt: 'tomorrow' }],
    ['a missing network address', { ...SAMPLE_DEVICE_REQUEST, ipAddress: undefined }],
  ])('refuses %s', (_name, value) => {
    expect(deviceRequestSchema.safeParse(value).success).toBe(false)
  })
})
