import { expect, test } from '@playwright/test'
import { signInWithFakeGoogle } from '../support/google.ts'

test('a person signs in with Google, signs out and signs in again, landing on the page they asked for', async ({ page }) => {
  await page.goto('/computers')
  await expect(page).toHaveURL(/\/sign-in\?returnTo=%2Fcomputers/)

  await signInWithFakeGoogle(page, 'e2e-ada', 'ada@example.com', 'Ada Lovelace')
  // The page asked for is reached; without a workspace yet, it sends the person on to onboarding.
  await expect(page).toHaveURL(/\/onboarding$/)
  await expect(page.getByRole('heading', { level: 1, name: 'Create your workspace' })).toBeVisible()

  await page.getByRole('button', { name: 'Sign out' }).click()
  await expect(page).toHaveURL(/\/sign-in\?notice=signed_out/)
  await expect(page.getByText('You signed out.')).toBeVisible()
  expect(await page.evaluate(() => fetch('/api/me').then((r) => r.status))).toBe(401)

  await signInWithFakeGoogle(page, 'e2e-ada', 'ada@example.com', 'Ada Lovelace')
  await expect(page).toHaveURL(/\/onboarding$/)
  expect(await page.evaluate(() => fetch('/api/me').then((r) => r.json()))).toMatchObject({ email: 'ada@example.com' })
})
