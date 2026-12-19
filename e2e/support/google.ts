import type { Page } from '@playwright/test'

/** Signs in on the fake Google login form (any subject; the claims are what Google would say about the account). */
export async function signInWithFakeGoogle(page: Page, subject: string, email: string, name: string): Promise<void> {
  await page.getByRole('link', { name: /sign in with google/i }).click()
  await page.waitForURL(/localhost:8090/)
  await page.fill('input[name=username]', subject)
  await page.fill('textarea[name=claims]', JSON.stringify({ email, email_verified: true, name }))
  await page.click('input[type=submit]')
}
