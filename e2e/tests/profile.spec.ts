import { expect, test } from '@playwright/test'
import { signInWithFakeGoogle } from '../support/google.ts'
import { coloursOf, redAndBluePng } from '../support/pictures.ts'
import { createWorkspace } from '../support/workspace.ts'

test('a person edits their profile and picture, and both are still there after signing in again', async ({ page }) => {
  const account = page.getByRole('button', { name: 'Account menu' })
  const avatarUrl = () => page.evaluate(() => fetch('/api/me').then((r) => r.json()).then((me) => me.avatarUrl))

  await page.goto('/profile')
  await signInWithFakeGoogle(page, 'e2e-countess', 'countess@example.com', 'Lovelace')
  // The profile lives in a workspace's settings: a first-time person creates one first.
  await createWorkspace(page, 'Engines', 'ENG')
  await page.goto('/profile')
  await expect(page).toHaveURL(/\/w\/eng\/settings\/profile$/)
  await expect(page.getByRole('textbox', { name: 'Email' })).toHaveValue('countess@example.com')
  await expect(account).toContainText('LO')
  await expect(page.getByRole('button', { name: 'Remove' })).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Delete Account' })).toBeDisabled()

  // A picture, positioned: pulled to the right, the frame holds only the red left half. The typed name waits.
  await page.getByRole('textbox', { name: 'Name' }).fill('Ada King')
  await page.getByLabel('Choose a picture').setInputFiles({
    name: 'flag.png',
    mimeType: 'image/png',
    buffer: await redAndBluePng(page),
  })
  const dialog = page.getByRole('dialog', { name: 'Edit avatar' })
  const stage = dialog.getByRole('group', { name: 'Picture position' })
  await expect(dialog.getByRole('button', { name: 'Save' })).toBeEnabled()
  const box = await stage.boundingBox()
  if (!box) throw new Error('the picture is not visible')
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
  await page.mouse.down()
  await page.mouse.move(box.x + box.width / 2 + 400, box.y + box.height / 2, { steps: 5 })
  await page.mouse.up()
  await dialog.getByRole('button', { name: 'Save' }).click()
  await expect(page.getByText('Avatar updated')).toBeVisible()
  await expect(dialog).toHaveCount(0)
  const first = await avatarUrl()
  expect(await coloursOf(page, first, [[0.02, 0.5], [0.5, 0.5], [0.98, 0.5]])).toEqual({
    size: [512, 512],
    colours: ['red', 'red', 'red'],
  })
  await expect(account.locator('img')).toHaveAttribute('src', first)
  await expect(page.getByRole('textbox', { name: 'Name' })).toHaveValue('Ada King')

  await page.getByRole('textbox', { name: 'About you' }).fill('First programmer.\nLikes engines.')
  await page.getByRole('button', { name: 'Save changes' }).click()
  await expect(page.getByText('Profile saved')).toBeVisible()
  await account.click()
  await expect(page.getByRole('menu')).toContainText('Ada King')
  await page.keyboard.press('Escape')
  // The menu gives the focus back to its button as it closes; wait for that before the next dialog takes it.
  await expect(account).toBeFocused()

  // Another picture with the keyboard only: turned once, the red left half is on top.
  await page.getByLabel('Choose a picture').setInputFiles({
    name: 'flag.png',
    mimeType: 'image/png',
    buffer: await redAndBluePng(page),
  })
  await dialog.getByRole('button', { name: 'Rotate' }).press('Enter')
  await dialog.getByRole('button', { name: 'Save' }).press('Enter')
  await expect(dialog).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Change', exact: true })).toBeFocused()
  const second = await avatarUrl()
  expect(await coloursOf(page, second, [[0.5, 0.1], [0.5, 0.9]])).toEqual({ size: [512, 512], colours: ['red', 'blue'] })
  expect(await page.evaluate((url) => fetch(url, { cache: 'no-store' }).then((r) => r.status), first)).toBe(404)

  await account.click()
  await page.getByRole('menuitem', { name: 'Sign out' }).click()
  await expect(page).toHaveURL(/\/sign-in/)
  expect(await page.evaluate((url) => fetch(url, { cache: 'no-store' }).then((r) => r.status), second)).toBe(401)
  await signInWithFakeGoogle(page, 'e2e-countess', 'countess@example.com', 'Lovelace')

  await account.click()
  await page.getByRole('menuitem', { name: 'Profile' }).click()
  await expect(page.getByRole('textbox', { name: 'Name' })).toHaveValue('Ada King')
  await expect(page.getByRole('textbox', { name: 'About you' })).toHaveValue('First programmer.\nLikes engines.')
  await expect(account.locator('img')).toHaveAttribute('src', second)

  await page.getByRole('button', { name: 'Remove' }).click()
  await expect(account).toContainText('AK')
  await expect(page.getByRole('button', { name: 'Remove' })).toHaveCount(0)
  expect(await avatarUrl()).toBeNull()
})
