/** Who did something: a person or an agent. Pages map their API shapes to this. */
export type Actor = {
  kind: 'user' | 'agent'
  name: string
  avatarUrl?: string | null
}
