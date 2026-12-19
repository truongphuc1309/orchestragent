import { Navigate, type RouteObject } from 'react-router'
import { DeviceApprovalPage } from '@/pages/auth/DeviceApprovalPage'
import { SignInPage } from '@/pages/auth/SignInPage'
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
import { HOME_PAGE } from '@/features/workspace'
import { SettingsLayout } from '@/shared/layouts/SettingsLayout'
import { LastWorkspaceRedirect } from './layouts/LastWorkspaceRedirect'
import { RequireAuth } from './layouts/RequireAuth'
import { WorkspaceLayout } from './layouts/WorkspaceLayout'

/**
 * The route tree (design D11). Pages behind `RequireAuth` need a signed-in person. The root, `/profile` and
 * `/computers` lead to the workspace opened last (or onboarding). The component gallery exists only in development
 * builds: `import.meta.env.DEV` is false in `vite build`, so the route and its lazy chunk are left out of production.
 */
export const routes: RouteObject[] = [
  { path: '/sign-in', element: <SignInPage /> },
  {
    element: <RequireAuth />,
    children: [
      { path: '/', element: <LastWorkspaceRedirect /> },
      { path: '/profile', element: <LastWorkspaceRedirect page="settings/profile" /> },
      { path: '/computers', element: <LastWorkspaceRedirect page="machines" /> },
      { path: '/onboarding', element: <OnboardingPage /> },
      { path: '/invitations/:invitationId', element: <InvitationPage /> },
      { path: '/device', element: <DeviceApprovalPage /> },
      {
        path: '/w/:key',
        element: <WorkspaceLayout />,
        children: [
          { index: true, element: <Navigate replace to={HOME_PAGE} /> },
          { path: HOME_PAGE, element: <MyIssuesPage /> },
          { path: 'issues', element: <AllIssuesPage /> },
          { path: 'issues/:issueKey', element: <IssuePage /> },
          { path: 'projects', element: <ProjectsPage /> },
          { path: 'projects/:projectKey', element: <ProjectPage /> },
          { path: 'machines', element: <MachinesPage /> },
          {
            path: 'settings',
            element: <SettingsLayout />,
            children: [
              { index: true, element: <Navigate replace to="information" /> },
              { path: 'information', element: <InformationPage /> },
              { path: 'members', element: <MembersPage /> },
              { path: 'statuses', element: <StatusesPage /> },
              { path: 'profile', element: <ProfilePage /> },
            ],
          },
        ],
      },
    ],
  },
  ...(import.meta.env.DEV
    ? [
        {
          path: '/dev/components',
          lazy: async () => {
            const { ComponentsPage } = await import('@/pages/dev/ComponentsPage')
            return { Component: ComponentsPage }
          },
        },
      ]
    : []),
  { path: '*', element: <NotFoundPage /> },
]
