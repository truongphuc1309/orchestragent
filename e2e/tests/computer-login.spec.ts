import { hostname } from 'node:os'
import { expect, test } from '@playwright/test'
import { Computer, buildCli } from '../support/cli.ts'
import { BACKEND_URL } from '../support/env.ts'
import { signInWithFakeGoogle } from '../support/google.ts'
import { createWorkspace } from '../support/workspace.ts'

test.beforeAll(() => buildCli())

test('orchestragent login is approved in the browser, whoami works, and disconnecting signs the computer out', async ({ page }) => {
  test.setTimeout(120_000)
  const computer = new Computer()

  const login = computer.startLogin(BACKEND_URL)
  const link = await login.link
  await page.goto(link)
  await signInWithFakeGoogle(page, 'e2e-grace', 'grace@example.com', 'Grace Hopper')

  await expect(page.getByRole('heading', { name: 'Connect a machine to your account?' })).toBeVisible()
  const code = new URL(link).searchParams.get('code') ?? ''
  await expect(page.getByText(code)).toBeVisible()
  await page.getByRole('button', { name: 'Approve' }).click()
  await expect(page.getByRole('heading', { name: 'Machine connected' })).toBeVisible()

  const ended = await login.ended
  expect(ended.code, ended.output).toBe(0)
  expect(ended.output).toContain('Signed in as grace@example.com')

  const who = await computer.run(['whoami'])
  expect(who.code, who.stderr).toBe(0)
  expect(who.stdout).toContain('Signed in as Grace Hopper <grace@example.com>')

  // Logging in again on the same computer replaces it: it is listed once.
  const again = computer.startLogin(BACKEND_URL)
  await page.goto(await again.link)
  await page.getByRole('button', { name: 'Approve' }).click()
  await expect(page.getByRole('heading', { name: 'Machine connected' })).toBeVisible()
  expect((await again.ended).code).toBe(0)

  // The Machines page is in a workspace: Grace creates one, and /computers leads there.
  await createWorkspace(page, 'Navy', 'NAVY')

  // An agent in the terminal finds the workspace and looks at it.
  const list = await computer.run(['workspace', 'list', '--json'])
  expect(list.code, list.stderr).toBe(0)
  expect(JSON.parse(list.stdout)).toEqual([expect.objectContaining({ key: 'NAVY', name: 'Navy', role: 'owner' })])
  const view = await computer.run(['workspace', 'view', 'navy', '--json'])
  expect(view.code, view.stderr).toBe(0)
  expect(JSON.parse(view.stdout)).toMatchObject({
    key: 'NAVY',
    overview: { members: 1, pendingInvitations: 0 },
    owners: [{ displayName: 'Grace Hopper' }],
  })
  const members = await computer.run(['workspace', 'members', 'navy', '--json'])
  expect(members.code, members.stderr).toBe(0)
  expect(JSON.parse(members.stdout)).toEqual([
    expect.objectContaining({ displayName: 'Grace Hopper', email: 'grace@example.com', role: 'owner' }),
  ])

  await page.goto('/computers')
  await expect(page).toHaveURL(/\/w\/navy\/machines$/)
  // The CLI names the computer by its host name.
  const rows = page.getByRole('row', { name: new RegExp(hostname()) })
  await expect(rows).toHaveCount(1)
  await rows.getByRole('button', { name: `Actions for ${hostname()}` }).click()
  await page.getByRole('menuitem', { name: 'Disconnect' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Disconnect' }).click()
  await expect(page.getByText('No machine is connected yet')).toBeVisible()

  const after = await computer.run(['whoami'])
  expect(after.code).not.toBe(0)
  expect(after.stderr).toContain('Not signed in: run orchestragent login')
})

test('orchestragent logout disconnects the computer and removes it from the list', async ({ page }) => {
  const computer = new Computer()
  const login = computer.startLogin(BACKEND_URL)
  await page.goto(await login.link)
  await signInWithFakeGoogle(page, 'e2e-linus', 'linus@example.com', 'Linus')
  await page.getByRole('button', { name: 'Approve' }).click()
  expect((await login.ended).code).toBe(0)

  const out = await computer.run(['logout'])
  expect(out.code, out.stderr).toBe(0)
  expect(out.stdout).toContain('this computer is disconnected')

  await createWorkspace(page, 'Kernel', 'KRN')
  await page.goto('/computers')
  await expect(page.getByText('No machine is connected yet')).toBeVisible()
  const who = await computer.run(['whoami'])
  expect(who.stderr).toContain('Not signed in: run orchestragent login')
})

test('a denied request ends orchestragent login with a message', async ({ page }) => {
  const computer = new Computer()
  const login = computer.startLogin(BACKEND_URL)
  await page.goto(await login.link)
  await signInWithFakeGoogle(page, 'e2e-ken', 'ken@example.com', 'Ken')
  await page.getByRole('button', { name: 'Deny' }).click()
  const ended = await login.ended
  expect(ended.code).not.toBe(0)
  expect(ended.output).toContain('The connection request was denied in the browser.')
})
