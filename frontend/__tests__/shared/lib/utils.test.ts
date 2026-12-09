import { describe, expect, it } from 'vitest'
import { cn } from '@/shared/lib/utils'

describe('cn', () => {
  it('joins class names and drops empty values', () => {
    expect(cn('flex', undefined, null, false, '', 'gap-2')).toBe('flex gap-2')
  })

  it('takes classes from objects and arrays', () => {
    expect(cn({ hidden: false, block: true }, ['p-1', ['m-1']])).toBe('block p-1 m-1')
  })

  it('lets a later Tailwind class win over an earlier one of the same kind', () => {
    expect(cn('px-1 text-sm', 'px-3')).toBe('text-sm px-3')
    expect(cn('bg-secondary', 'bg-primary')).toBe('bg-primary')
  })

  it('knows the custom text size token, so it does not drop the text colour next to it', () => {
    expect(cn('text-2xs text-muted-foreground')).toBe('text-2xs text-muted-foreground')
  })
})
