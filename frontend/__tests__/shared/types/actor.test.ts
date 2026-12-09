import { describe, expectTypeOf, it } from 'vitest'
import type { Actor } from '@typings/actor'

/** actor.ts holds only a type, so this test is checked by the compiler (npm run typecheck), not at run time. */
describe('Actor', () => {
  it('is a person or an agent with a name and an optional picture', () => {
    expectTypeOf<Actor['kind']>().toEqualTypeOf<'user' | 'agent'>()
    expectTypeOf<Actor['name']>().toEqualTypeOf<string>()
    expectTypeOf<Actor['avatarUrl']>().toEqualTypeOf<string | null | undefined>()
    expectTypeOf<{ kind: 'user'; name: string }>().toExtend<Actor>()
    expectTypeOf<{ kind: 'robot'; name: string }>().not.toExtend<Actor>()
  })
})
