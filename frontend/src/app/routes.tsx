import { Navigate, type RouteObject } from 'react-router'
import { AuthGuard } from '@/features/auth/components/AuthGuard'
import { LoginPage } from '@/features/auth/pages/LoginPage'
import { AgentsPage } from '@/features/agent/pages/AgentsPage'
import { RuntimesPage } from '@/features/agent/pages/RuntimesPage'
import { InboxPage } from '@/features/inbox/pages/InboxPage'
import { IssueDetailPage } from '@/features/issue/pages/IssueDetailPage'
import { IssuesPage } from '@/features/issue/pages/IssuesPage'
import { ProfilePage } from '@/features/profile/pages/ProfilePage'
import { ProjectIssuesPage } from '@/features/project/pages/ProjectIssuesPage'
import { ProjectsPage } from '@/features/project/pages/ProjectsPage'
import { StatusesPage } from '@/features/status/pages/StatusesPage'
import { TokensPage } from '@/features/tokens/pages/TokensPage'
import { UsagePage } from '@/features/usage/pages/UsagePage'
import { AcceptInvitationPage } from '@/features/workspace/pages/AcceptInvitationPage'
import { MembersPage } from '@/features/workspace/pages/MembersPage'
import { OnboardingPage } from '@/features/workspace/pages/OnboardingPage'
import { RootRedirectPage } from '@/features/workspace/pages/RootRedirectPage'
import { WorkspaceLayout } from '@/features/workspace/pages/WorkspaceLayout'
import { NotFoundPage } from './NotFoundPage'
import { RouteErrorPage } from './RouteErrorPage'

/** Kept separate from the router instance so tests can mount it in a memory router. */
export const routes: RouteObject[] = [
  { path: '/login', element: <LoginPage />, errorElement: <RouteErrorPage /> },
  {
    element: <AuthGuard />,
    errorElement: <RouteErrorPage />,
    children: [
      { path: '/', element: <RootRedirectPage /> },
      { path: '/onboarding', element: <OnboardingPage /> },
      { path: '/invitations/:invitationId', element: <AcceptInvitationPage /> },
      {
        path: '/w/:slug',
        element: <WorkspaceLayout />,
        children: [
          { index: true, element: <Navigate to="issues" replace /> },
          { path: 'inbox', element: <InboxPage /> },
          { path: 'issues', element: <IssuesPage /> },
          { path: 'issues/:issueKey', element: <IssueDetailPage /> },
          { path: 'projects', element: <ProjectsPage /> },
          { path: 'projects/:projectKey', element: <ProjectIssuesPage /> },
          { path: 'agents', element: <AgentsPage /> },
          { path: 'runtimes', element: <RuntimesPage /> },
          { path: 'usage', element: <UsagePage /> },
          { path: 'settings', element: <Navigate to="members" replace /> },
          { path: 'settings/members', element: <MembersPage /> },
          { path: 'settings/statuses', element: <StatusesPage /> },
          { path: 'settings/tokens', element: <TokensPage /> },
          { path: 'settings/profile', element: <ProfilePage /> },
        ],
      },
    ],
  },
  { path: '*', element: <NotFoundPage /> },
]
