import { isValidElement } from 'react'
import type { RouteObject } from 'react-router'
import { describe, expect, it, vi } from 'vitest'
import { LastWorkspaceRedirect } from '@/app/layouts/LastWorkspaceRedirect'
import { RequireAuth } from '@/app/layouts/RequireAuth'
import { WorkspaceLayout } from '@/app/layouts/WorkspaceLayout'
import { routes } from '@/app/routes'
import { DeviceApprovalPage } from '@/pages/auth/DeviceApprovalPage'
import { SignInPage } from '@/pages/auth/SignInPage'
import { ComponentsPage } from '@/pages/dev/ComponentsPage'
import { NotFoundPage } from '@/pages/error/NotFoundPage'
import { InvitationPage } from '@/pages/invitations/InvitationPage'
import { AllIssuesPage } from '@/pages/issues/AllIssuesPage'
import { IssuePage } from '@/pages/issues/IssuePage'
import { MyIssuesPage } from '@/pages/issues/MyIssuesPage'
import { MachinesPage } from '@/pages/machines/MachinesPage'
import { OnboardingPage } from '@/pages/onboarding/OnboardingPage'
import { ProjectPage } from '@/pages/projects/ProjectPage'
import { ProjectsPage } from '@/pages/projects/ProjectsPage'
import { InformationPage } from '@/pages/settings/InformationPage'
import { MembersPage } from '@/pages/settings/MembersPage'
import { ProfilePage } from '@/pages/settings/ProfilePage'
import { StatusesPage } from '@/pages/settings/StatusesPage'
import { SettingsLayout } from '@/shared/layouts/SettingsLayout'

vi.mock('@/app/layouts/RequireAuth', () => ({ RequireAuth: () => null }))
vi.mock('@/app/layouts/LastWorkspaceRedirect', () => ({ LastWorkspaceRedirect: () => null }))
vi.mock('@/app/layouts/WorkspaceLayout', () => ({ WorkspaceLayout: () => null }))
vi.mock('@/shared/layouts/SettingsLayout', () => ({ SettingsLayout: () => null }))
vi.mock('@/pages/auth/SignInPage', () => ({ SignInPage: () => null }))
vi.mock('@/pages/auth/DeviceApprovalPage', () => ({ DeviceApprovalPage: () => null }))
vi.mock('@/pages/error/NotFoundPage', () => ({ NotFoundPage: () => null }))
vi.mock('@/pages/invitations/InvitationPage', () => ({ InvitationPage: () => null }))
vi.mock('@/pages/issues/AllIssuesPage', () => ({ AllIssuesPage: () => null }))
vi.mock('@/pages/issues/IssuePage', () => ({ IssuePage: () => null }))
vi.mock('@/features/workspace', () => ({ HOME_PAGE: 'my-issues' }))
vi.mock('@/pages/issues/MyIssuesPage', () => ({ MyIssuesPage: () => null }))
vi.mock('@/pages/machines/MachinesPage', () => ({ MachinesPage: () => null }))
vi.mock('@/pages/onboarding/OnboardingPage', () => ({ OnboardingPage: () => null }))
vi.mock('@/pages/projects/ProjectPage', () => ({ ProjectPage: () => null }))
vi.mock('@/pages/projects/ProjectsPage', () => ({ ProjectsPage: () => null }))
vi.mock('@/pages/settings/StatusesPage', () => ({ StatusesPage: () => null }))
vi.mock('@/pages/settings/InformationPage', () => ({ InformationPage: () => null }))
vi.mock('@/pages/settings/MembersPage', () => ({ MembersPage: () => null }))
vi.mock('@/pages/settings/ProfilePage', () => ({ ProfilePage: () => null }))
vi.mock('@/pages/dev/ComponentsPage', () => ({ ComponentsPage: () => null }))

function elementOf(route: RouteObject | undefined) {
  return isValidElement<Record<string, unknown>>(route?.element) ? route.element : undefined
}

function child(parent: RouteObject | undefined, path: string | undefined) {
  return parent?.children?.find((route) => (path === undefined ? route.index === true : route.path === path))
}

const guard = routes.find((route) => elementOf(route)?.type === RequireAuth)
const workspace = child(guard, '/w/:key')
const settings = child(workspace, 'settings')

describe('routes', () => {
  it('shows the sign-in page to everybody', () => {
    expect(elementOf(routes.find((route) => route.path === '/sign-in'))?.type).toBe(SignInPage)
  })

  it.each([
    ['/onboarding', OnboardingPage],
    ['/invitations/:invitationId', InvitationPage],
    ['/device', DeviceApprovalPage],
    ['/w/:key', WorkspaceLayout],
  ])('puts %s behind the sign-in guard', (path, page) => {
    expect(guard?.path).toBeUndefined()
    expect(elementOf(child(guard, path))?.type).toBe(page)
    expect(routes.find((route) => route.path === path)).toBeUndefined()
  })

  it.each([
    ['/profile', 'settings/profile'],
    ['/computers', 'machines'],
  ])('sends %s to the %s page of the workspace opened last', (path, page) => {
    const element = elementOf(child(guard, path))
    expect(element?.type).toBe(LastWorkspaceRedirect)
    expect(element?.props).toEqual({ page })
  })

  it('sends / to the landing page of the workspace opened last', () => {
    const element = elementOf(child(guard, '/'))
    expect(element?.type).toBe(LastWorkspaceRedirect)
    expect(element?.props).toEqual({})
  })

  it('opens My Issues at the workspace address', () => {
    expect(elementOf(child(workspace, undefined))?.props).toMatchObject({ to: 'my-issues', replace: true })
  })

  it.each([
    ['my-issues', MyIssuesPage],
    ['issues', AllIssuesPage],
    ['issues/:issueKey', IssuePage],
    ['machines', MachinesPage],
    ['projects', ProjectsPage],
    ['projects/:projectKey', ProjectPage],
  ])('shows %s inside the workspace', (path, page) => {
    expect(elementOf(child(workspace, path))?.type).toBe(page)
  })

  it('puts the settings pages in the settings layout and opens Information first', () => {
    expect(elementOf(settings)?.type).toBe(SettingsLayout)
    expect(elementOf(child(settings, undefined))?.props).toMatchObject({ to: 'information', replace: true })
    expect(elementOf(child(settings, 'information'))?.type).toBe(InformationPage)
    expect(elementOf(child(settings, 'members'))?.type).toBe(MembersPage)
    expect(elementOf(child(settings, 'statuses'))?.type).toBe(StatusesPage)
    expect(elementOf(child(settings, 'profile'))?.type).toBe(ProfilePage)
  })

  it('ends with the not-found page for every other address', () => {
    const last = routes.at(-1)
    expect(last?.path).toBe('*')
    expect(elementOf(last)?.type).toBe(NotFoundPage)
  })

  it('loads the component gallery lazily at /dev/components in development', async () => {
    const gallery = routes.find((route) => route.path === '/dev/components')
    expect(gallery?.element).toBeUndefined()
    const lazy = gallery?.lazy
    if (typeof lazy !== 'function') throw new Error('the gallery route must be lazy')
    await expect(lazy()).resolves.toEqual({ Component: ComponentsPage })
  })

  it('has no gallery route in a production build', async () => {
    vi.stubEnv('DEV', false)
    vi.resetModules()
    const production = await import('@/app/routes')
    expect(production.routes.map((route) => route.path)).toEqual(['/sign-in', undefined, '*'])
  })
})
