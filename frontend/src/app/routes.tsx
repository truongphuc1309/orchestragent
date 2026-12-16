import type { RouteObject } from 'react-router'
import { HomePlaceholderPage } from '@/pages/HomePlaceholderPage'
import { DeviceApprovalPage } from '@/pages/auth/DeviceApprovalPage'
import { SignInPage } from '@/pages/auth/SignInPage'
import { ComputersPage } from '@/pages/computers/ComputersPage'
import { NotFoundPage } from '@/pages/error/NotFoundPage'
import { ProfilePage } from '@/pages/profile/ProfilePage'
import { RequireAuth } from './layouts/RequireAuth'

/**
 * The route tree. Pages behind `RequireAuth` need a signed-in person. `/computers` and `/profile` are temporary:
 * both pages move inside a workspace when workspaces exist. The component gallery exists only in development builds:
 * `import.meta.env.DEV` is false in `vite build`, so the route and its lazy chunk are left out of production.
 */
export const routes: RouteObject[] = [
  { path: '/sign-in', element: <SignInPage /> },
  {
    element: <RequireAuth />,
    children: [
      { path: '/', element: <HomePlaceholderPage /> },
      { path: '/device', element: <DeviceApprovalPage /> },
      { path: '/computers', element: <ComputersPage /> },
      { path: '/profile', element: <ProfilePage /> },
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
