import { expect, test } from '@playwright/test'
import { buildCli, Computer } from '../support/cli.ts'
import { BACKEND_URL } from '../support/env.ts'
import { signInWithFakeGoogle } from '../support/google.ts'
import { createWorkspace } from '../support/workspace.ts'

test.beforeAll(() => buildCli())

test('projects and statuses made in the browser and by the commands are the same ones', async ({ page }) => {
  test.setTimeout(120_000)
  const run = Date.now().toString(36)
  await page.goto('/')
  await signInWithFakeGoogle(page, `e2e-pam-${run}`, `pam-${run}@example.com`, 'Pam Reyes')
  await expect(page).toHaveURL(/\/onboarding$/)
  await createWorkspace(page, 'Project Lab', 'PLAB')

  // The browser: a project, then a status.
  await page.getByRole('link', { name: 'Projects' }).click()
  await expect(page.getByText('No projects yet')).toBeVisible()
  await page.getByRole('button', { name: 'New project' }).click()
  const form = page.getByRole('dialog', { name: 'New project' })
  await form.getByRole('textbox', { name: 'Name' }).fill('Website')
  await expect(form.getByRole('textbox', { name: 'Key' })).toHaveValue('WEB')
  await form.getByRole('button', { name: 'Create project' }).click()
  await expect(page.getByRole('table').getByRole('link', { name: 'Website' })).toBeVisible()
  const sidebar = page.getByRole('navigation', { name: 'Main' })
  await sidebar.getByRole('link', { name: /Website/ }).click()
  await expect(page).toHaveURL(/\/w\/plab\/projects\/web$/)
  await expect(page.getByRole('heading', { level: 1, name: 'Website' })).toBeVisible()

  await page.goto('/w/plab/settings/statuses')
  await page.getByRole('button', { name: 'Add status to In progress' }).click()
  const status = page.getByRole('dialog', { name: 'Add status' })
  await status.getByRole('textbox', { name: 'Name' }).fill('Testing')
  await status.getByTitle('Teal').click()
  await status.getByRole('button', { name: 'Add status' }).click()
  const inProgress = page.getByRole('region', { name: 'In progress' }).getByRole('listitem')
  await expect(inProgress).toHaveText([/^In Progress/, /^Testing/])

  // The computer, connected by the same person, sees both.
  const computer = new Computer()
  const login = computer.startLogin(BACKEND_URL)
  await page.goto(await login.link)
  await page.getByRole('button', { name: 'Approve' }).click()
  expect((await login.ended).code).toBe(0)
  const command = async (...args: string[]) => {
    const result = await computer.run(args, { ORCHESTRAGENT_WORKSPACE: 'plab' })
    expect(result, args.join(' ')).toMatchObject({ code: 0, stderr: '' })
    return result.stdout
  }
  expect(JSON.parse(await command('project', 'list', '--json'))).toMatchObject([{ key: 'WEB', name: 'Website', archived: false }])
  expect(await command('status', 'list')).toMatch(/In Progress[\s\S]*Testing[\s\S]*Done/)

  // Every command of the README, as written there.
  await command('project', 'create', '--name', 'Mobile App', '--key', 'MOB', '--description', 'The phone app')
  expect(await command('project', 'view', 'MOB')).toContain('The phone app')
  await command('project', 'edit', 'MOB', '--name', 'Phone app')
  await command('project', 'archive', 'WEB')
  await command('project', 'restore', 'WEB')
  await command('project', 'archive', 'WEB')
  await command('status', 'create', '--name', 'Code review', '--color', 'purple', '--category', 'in_progress')
  await command('status', 'edit', 'code review', '--color', 'teal')
  await command('status', 'move', 'code review', 'up')
  await command('status', 'delete', 'testing')
  const nowhere = await computer.run(['project', 'list'])
  expect(nowhere.code).toBe(2)

  // The browser shows what the commands did.
  await page.goto('/w/plab/settings/statuses')
  await expect(inProgress).toHaveText([/^In Progress/, /^Code review/])
  await page.goto('/w/plab/projects')
  await expect(page.getByRole('row')).toHaveText([/^Name/, /^Phone app\s*MOB/, /^Website\s*Archived\s*WEB/])
  await expect(sidebar.getByRole('link', { name: /Phone app/ })).toBeVisible()
  await expect(sidebar.getByRole('link', { name: /Website/ })).toHaveCount(0)
})
