import type { RouteObject } from 'react-router'
import { HomePlaceholderPage } from '@/pages/HomePlaceholderPage'
import { NotFoundPage } from '@/pages/error/NotFoundPage'

/**
 * The route tree. The component gallery exists only in development builds: `import.meta.env.DEV` is false in
 * `vite build`, so the route and its lazy chunk are left out of production.
 */
export const routes: RouteObject[] = [
  { path: '/', element: <HomePlaceholderPage /> },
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
