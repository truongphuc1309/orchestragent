import { expect, type Page } from '@playwright/test'

/** Creates a workspace in onboarding, skips the invite step and opens it. */
export async function createWorkspace(page: Page, name: string, key: string): Promise<void> {
  await page.goto('/onboarding')
  await expect(page.getByRole('heading', { level: 1, name: 'Create your workspace' })).toBeVisible()
  await page.getByRole('textbox', { name: 'Workspace name' }).fill(name)
  await page.getByRole('textbox', { name: 'Workspace key' }).fill(key)
  await page.getByRole('button', { name: 'Create workspace' }).click()
  await page.getByRole('button', { name: 'Skip for now' }).click()
  await page.getByRole('link', { name: 'Go to workspace' }).click()
  await expect(page).toHaveURL(new RegExp(`/w/${key.toLowerCase()}/my-issues$`))
}
