import { expect } from '@playwright/test'
import { MAILPIT_URL } from './env.ts'

type Summary = { ID: string; Subject: string }

/**
 * The link of the newest invitation email sent to `address`, waiting for it: emails leave through the event outbox,
 * a moment after the request answered. Addresses are unique per run, so older runs' emails never match.
 */
export async function invitationLink(address: string): Promise<string> {
  let id = ''
  await expect
    .poll(
      async () => {
        const search = await fetch(`${MAILPIT_URL}/api/v1/search?query=${encodeURIComponent(`to:"${address}"`)}`)
        const body: { messages: Summary[] } = await search.json()
        id = body.messages[0]?.ID ?? ''
        return id
      },
      { message: `an email to ${address}`, timeout: 20_000 },
    )
    .not.toBe('')
  const message: { Text: string } = await (await fetch(`${MAILPIT_URL}/api/v1/message/${id}`)).json()
  const link = /https?:\/\/\S+\/invitations\/[0-9a-f-]+/.exec(message.Text)?.[0]
  if (!link) throw new Error(`no invitation link in the email to ${address}`)
  return link
}
