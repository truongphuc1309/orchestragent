import { expect, test } from '@playwright/test'
import { signInWithFakeGoogle } from '../support/google.ts'
import { invitationLink } from '../support/mailpit.ts'

test('Ana creates Acme and invites Lena, who joins from the email, becomes an admin and leaves', async ({ browser }) => {
  test.setTimeout(120_000)
  const run = Date.now().toString(36)
  const anaEmail = `ana-${run}@example.com`
  const lenaEmail = `lena-${run}@example.com`
  const ana = await (await browser.newContext()).newPage()
  const lena = await (await browser.newContext()).newPage()

  // Ana has no workspace: onboarding creates one and invites Lena.
  await ana.goto('/')
  await signInWithFakeGoogle(ana, `e2e-ana-${run}`, anaEmail, 'Ana Silva')
  await expect(ana).toHaveURL(/\/onboarding$/)
  await expect(ana.getByRole('banner')).toContainText(`Signed in as ${anaEmail}`)
  await ana.getByRole('textbox', { name: 'Workspace name' }).fill('Acme')
  await expect(ana.getByRole('textbox', { name: 'Workspace key' })).toHaveValue('ACME')
  await ana.getByRole('button', { name: 'Create workspace' }).click()
  await expect(ana.getByRole('heading', { level: 1, name: 'Invite your team' })).toBeVisible()
  await ana.getByRole('textbox', { name: 'Email 1' }).fill(lenaEmail)
  await ana.getByRole('button', { name: 'Send invitation' }).click()
  await expect(ana.getByRole('heading', { level: 1, name: 'Workspace Acme is ready' })).toBeVisible()
  await expect(ana.getByText(/^1 invitation sent\./)).toBeVisible()
  await ana.getByRole('link', { name: 'Go to workspace' }).click()
  await expect(ana).toHaveURL(/\/w\/acme\/my-issues$/)
  await expect(ana.getByRole('heading', { level: 1, name: 'My Issues' })).toBeVisible()

  // Lena opens the link of the email, signs in with that address and joins as a member.
  const link = await invitationLink(lenaEmail)
  await lena.goto(link)
  await signInWithFakeGoogle(lena, `e2e-lena-${run}`, lenaEmail, 'Lena Kowalski')
  await expect(lena.getByRole('heading', { level: 1, name: 'Join Acme' })).toBeVisible()
  await expect(lena.getByText('Ana Silva invited you to join as Member')).toBeVisible()
  await lena.getByRole('button', { name: 'Join Acme' }).click()
  await expect(lena).toHaveURL(/\/w\/acme\/my-issues$/)

  // Ana makes Lena an admin.
  await ana.goto('/w/acme/settings/members')
  await ana.getByRole('button', { name: 'Change role of Lena Kowalski' }).click()
  await ana.getByRole('menuitem', { name: /^Admin/ }).click()
  await expect(ana.getByText('Lena Kowalski is now an admin.')).toBeVisible()
  await expect(ana.getByRole('button', { name: 'Change role of Lena Kowalski' })).toContainText('Admin')

  // Lena leaves; with no workspace left, she lands on onboarding.
  await lena.goto('/w/acme/settings/members')
  await lena.getByRole('button', { name: 'Leave workspace' }).click()
  await lena.getByRole('dialog', { name: 'Leave Acme?' }).getByRole('button', { name: 'Leave workspace' }).click()
  await expect(lena).toHaveURL(/\/onboarding$/)

  // Ana is the last owner: she cannot leave.
  await ana.reload()
  await ana.getByRole('button', { name: 'Leave workspace' }).click()
  const dialog = ana.getByRole('dialog', { name: 'Leave Acme?' })
  await expect(dialog.getByText('You are the only owner of Acme. Make another member an owner first, then leave.')).toBeVisible()
  await expect(dialog.getByRole('button', { name: 'Leave workspace' })).toBeDisabled()

  // Lena is now an outsider: the address looks like one that does not exist.
  await lena.goto('/w/acme')
  await expect(lena.getByRole('heading', { level: 1, name: 'Workspace not found' })).toBeVisible()
})
