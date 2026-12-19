import { expect, test, type Page } from '@playwright/test'
import { signInWithFakeGoogle } from '../support/google.ts'
import { invitationLink } from '../support/mailpit.ts'
import { createWorkspace } from '../support/workspace.ts'

const choose = async (page: Page, field: string | RegExp, option: string) => {
  await page.getByRole('button', { name: field }).click()
  await page.getByRole('menuitemradio', { name: option, exact: true }).click()
}

test('Olga creates an issue for Ben, who moves it; she reads that, then deletes the status and the issue', async ({ browser }) => {
  test.setTimeout(120_000)
  const run = Date.now().toString(36)
  const benEmail = `ben-${run}@example.com`
  const olga = await (await browser.newContext()).newPage()
  const ben = await (await browser.newContext()).newPage()

  // Olga's workspace, with Ben as a member and one project.
  await olga.goto('/')
  await signInWithFakeGoogle(olga, `e2e-olga-${run}`, `olga-${run}@example.com`, 'Olga Novak')
  await expect(olga).toHaveURL(/\/onboarding$/)
  await createWorkspace(olga, 'Issue Lab', 'ILAB')
  await expect(olga.getByText('None of the issues are yours yet')).toBeVisible()
  await olga.goto('/w/ilab/settings/members')
  await olga.getByRole('textbox', { name: 'Invite by email' }).fill(benEmail)
  await olga.getByRole('button', { name: 'Send invite' }).click()
  await ben.goto(await invitationLink(benEmail))
  await signInWithFakeGoogle(ben, `e2e-ben-${run}`, benEmail, 'Ben Ortiz')
  await ben.getByRole('button', { name: 'Join Issue Lab' }).click()
  await expect(ben).toHaveURL(/\/w\/ilab\/my-issues$/)
  await olga.goto('/w/ilab/projects')
  await olga.getByRole('button', { name: 'New project' }).click()
  const project = olga.getByRole('dialog', { name: 'New project' })
  await project.getByRole('textbox', { name: 'Name' }).fill('Website')
  await project.getByRole('button', { name: 'Create project' }).click()
  await expect(olga.getByRole('table').getByRole('link', { name: 'Website' })).toBeVisible()

  // The key C opens the dialog; the issue is for Ben.
  await olga.keyboard.press('c')
  const dialog = olga.getByRole('dialog', { name: 'Create issue' })
  await expect(dialog.getByRole('button', { name: 'Project: Website' })).toBeVisible()
  await olga.keyboard.type('Add dark mode')
  await dialog.getByRole('textbox', { name: 'Description' }).fill('For **everyone**\n\n<img src=x onerror=alert(1)>')
  await choose(olga, 'Assignee: Unassigned', 'Ben Ortiz')
  await choose(olga, 'Priority: None', 'High')
  await dialog.getByRole('button', { name: 'Create', exact: true }).click()
  await olga.getByRole('link', { name: 'WEB-1' }).click()
  await expect(olga).toHaveURL(/\/w\/ilab\/issues\/WEB-1$/)
  await expect(olga.getByRole('heading', { level: 1, name: 'Add dark mode' })).toBeVisible()
  await expect(olga.locator('strong', { hasText: 'everyone' })).toBeVisible()
  await expect(olga.getByText('<img src=x onerror=alert(1)>')).toBeVisible()

  // It is on My Issues of both: she created it, he has it.
  await olga.getByRole('link', { name: 'My Issues' }).click()
  await expect(olga.getByRole('link', { name: 'Add dark mode' })).toBeVisible()
  await ben.reload()
  await expect(ben.getByRole('link', { name: 'Add dark mode' })).toBeVisible()

  // Ben moves it in the list. He did not create it, so he cannot delete it.
  await choose(ben, 'Status of WEB-1: To do', 'In Progress')
  await expect(ben.getByRole('button', { name: 'Status of WEB-1: In Progress' })).toBeVisible()
  await ben.getByRole('link', { name: 'Add dark mode' }).click()
  await expect(ben.getByText(/^Ben Ortiz moved this from To do to In Progress/)).toBeVisible()
  await expect(ben.getByRole('button', { name: 'Issue actions' })).toHaveCount(0)

  // Olga reads it, then deletes the status: its issue has to go somewhere. A second status in the category makes that possible.
  await olga.goto('/w/ilab/issues/web-1')
  await expect(olga.getByText(/^Ben Ortiz moved this from To do to In Progress/)).toBeVisible()
  await olga.goto('/w/ilab/settings/statuses')
  await olga.getByRole('button', { name: 'Add status to In progress' }).click()
  const status = olga.getByRole('dialog', { name: 'Add status' })
  await status.getByRole('textbox', { name: 'Name' }).fill('Testing')
  await status.getByRole('button', { name: 'Add status' }).click()
  await olga.getByRole('button', { name: 'Delete In Progress' }).click()
  const question = olga.getByRole('dialog', { name: 'Delete status "In Progress"?' })
  await expect(question.getByRole('button', { name: 'Delete status' })).toBeDisabled()
  await question.getByRole('combobox', { name: 'Move its 1 issue to' }).click()
  await olga.getByRole('option', { name: 'Testing' }).click()
  await question.getByRole('button', { name: 'Delete status' }).click()
  await expect(question).toHaveCount(0)
  await olga.goto('/w/ilab/issues')
  await expect(olga.getByRole('button', { name: 'Status of WEB-1: Testing' })).toBeVisible()

  // Last the issue itself: its address then says that it is gone.
  await olga.getByRole('link', { name: 'Add dark mode' }).click()
  await olga.getByRole('button', { name: 'Issue actions' }).click()
  await olga.getByRole('menuitem', { name: 'Delete WEB-1' }).click()
  await olga.getByRole('dialog', { name: 'Delete WEB-1?' }).getByRole('button', { name: 'Delete issue' }).click()
  await expect(olga).toHaveURL(/\/w\/ilab\/issues$/)
  await expect(olga.getByText('No issues yet')).toBeVisible()
  await ben.reload()
  await expect(ben.getByRole('heading', { level: 1, name: 'Issue not found' })).toBeVisible()
})
