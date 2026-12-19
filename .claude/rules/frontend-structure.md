---
paths:
  - "frontend/**"
  - "e2e/**"
---

# Frontend structure (React + Vite + TypeScript, npm)

## Layout

```
frontend/
  package.json  package-lock.json  vite.config.ts  tsconfig*.json  eslint.config.js  components.json  index.html
  public/                 favicon.svg and other static files served as is
  src/
    main.tsx              entry: mounts <App/>
    index.css             design tokens (CSS variables); the ONLY place for raw colours
    app/                  assembles the app; knows every layer, nobody imports it
      App.tsx             mounts the providers (theme, tooltip, TanStack Query, session), router, toaster
      routes.tsx          the route tree: path → page in pages/ (lazy where it helps); the only place routes are declared
      queryClient.ts      TanStack Query settings
      layouts/            route layouts that join features: WorkspaceLayout (shell + switcher + inbox badge), RequireAuth
    pages/                one component per route, folders follow the URL (pages/issues/IssueDetailPage.tsx,
                          pages/settings/MembersPage.tsx, pages/error/NotFoundPage.tsx, pages/dev/ComponentsPage.tsx)
    features/<feature>/   one folder per product area (list below)
    shared/
      api/                HTTP client (session cookie, CSRF header, ProblemDetail parsing), SSE client
      ui/                 shadcn/ui primitives (generated); the only place where `as` and `any` are tolerated
      components/         app components used by several features (Markdown, MarkdownEditor, UserAvatar...)
      layouts/            presentational shell parts that know no feature: AppShell, Sidebar, NavItem, TopBar, Logo
      theme/              theme context, ThemeProvider, useTheme (pages and features use it, so it is not in app/)
      constants/          constant lists and the types derived from them, knowing no feature (TONES, PRIORITIES,
                          AVATAR_SIZES); import them through the alias `@constants/...`
      types/              TypeScript types shared by several features that know no feature (Actor); alias
                          `@typings/...` (not `@types`, which is the npm scope of type packages)
      lib/                pure helpers without React (formatting, text edits, date); no hooks, no JSX
      hooks/              React hooks that know no feature (created with the first one; shadcn's `hooks` alias points here)
  __tests__/              unit and component tests; the tree mirrors src/ (below)
```

Features (names from the PRD glossary): `auth` (sign in), `workspace` (onboarding, members, invitations,
switcher), `project`, `issue` (board, list, detail, comments, attachments), `status`, `agent` (agents, skills),
`computer` (runtimes and the connected machines of the signed-in person, disconnect; the user-facing word is *machine*), `run` (run activity, log, history),
`inbox`, `usage`, `profile`. `auth` also holds the device approval page (`/device`). There is no `token` feature: API
tokens made by hand do not exist (OpenSpec change `google-sign-in`).

Inside a feature:

```
features/<feature>/
  index.ts          what pages, app and other features may import from this one
  schemas.ts        zod schemas and the types inferred from them
  api.ts            request functions: call shared/api, parse every response with a schema
  hooks.ts          TanStack Query hooks; query keys start with ['workspaces', workspaceId, ...]
  <rule>.ts         pure rules of the feature (permissions.ts, skills.ts...), tested without a DOM
  components/       components of this feature
```

## Layers

```
app/       assembles: providers, router, route layouts        → may import pages, features, shared
pages/     one screen: reads the URL, puts features together   → may import features (index.ts only), shared
features/  business: schemas, API, hooks, components           → may import shared, other features (index.ts only)
shared/    knows no feature                                    → imports none of the layers above
```

- A page is thin: it reads route params, sets the title, lays out feature components and the page-level loading and
  error states. It does not call the API itself (it uses feature hooks) and holds no business rule. Combining
  several features on one screen (issue detail = `issue` + `run`) happens in the page, not inside a feature.
- Something with two parts is split by who needs it: a context and its hook go to `shared/` (or to a feature's
  `index.ts` when it is business, such as the session in `auth`); mounting the provider is `app/`'s job. A
  layout that only draws goes to `shared/layouts/`; one that joins features goes to `app/layouts/`.

## Import rules (checked by ESLint, `eslint.config.js`)

- `shared/**` never imports `app/`, `pages/` or `features/`.
- `features/**` never imports `app/` or `pages/`; another feature only through its `index.ts`.
- `pages/**` never imports `app/` nor another page (no `@/pages/...`, no `../`); features only through `index.ts`.
- Nothing imports `app/`. `__tests__/` may import anything under `src/`.
- Use the `@/` alias (→ `src/`) for imports that leave the current feature or page folder; relative imports inside it.
  Tests import what they test through `@/`. Constants of `shared/constants/` are imported as `@constants/<file>`
  (alias in `vite.config.ts` and both `tsconfig` files); constants of one feature stay in that feature. Types of
  `shared/types/` are imported as `@typings/<file>`; types inferred from a feature's zod schemas stay in its `schemas.ts`.

## Files and tests

- Components and pages `PascalCase.tsx`, other modules `camelCase.ts`, one exported component per file.
- Every `interface` starts with `I` (`IEventSourceLike`; ESLint checks it); `type` aliases do not.
- **Tests live in `frontend/__tests__/`, never in `src/`.** The tree mirrors `src/`: the test of
  `src/shared/ui/button.tsx` is `__tests__/shared/ui/button.test.tsx`, of `src/features/issue/permissions.ts` is
  `__tests__/features/issue/permissions.test.ts`. Moving or renaming a source file moves its test too.
- `__tests__/` also holds three folders with no `src/` twin: `setup.ts` (Vitest setup), `support/` (MSW server and
  default handlers, sample data, render helpers) and `rules/` (tests that check the whole code base: design tokens,
  scroll containers). Vitest runs only `__tests__/**/*.test.{ts,tsx}`; `tsconfig.app.json` includes `__tests__`, so
  `typecheck` covers the tests.
- **Unit tests only, one source file at a time** (decided by the user, 2026-12-09). Every file in `src/` has its test
  twin; a test checks the behaviour of its own file and nothing else. Other `src/` modules the file uses are mocked
  with `vi.mock` when they bring state, effects or wiring (hooks, providers, routes, pages inside `routes`, `App` inside
  `main`) or when the file only passes props to a component that has its own test (ActorAvatar → UserAvatar /
  AgentAvatar); assert on the props the mock received. Libraries stay real (Radix, sonner, lucide, react-router with a
  `MemoryRouter` for links), as do `cn` and constants. The gallery page keeps its sample components real (showing them
  is its job) and mocks only `useTheme`. A file that holds only types gets a compile-time test with `expectTypeOf`.
  No test renders the route tree or the app with its real providers: flows across files belong to `e2e/`.
- `vi.mock` factories are hoisted: values they share with the test come from `vi.hoisted`, and a factory must not
  build JSX elements eagerly (a component function returning JSX is fine). `vi.stubEnv('DEV', false)` tests the
  production branch; `unstubEnvs` in `vite.config.ts` undoes it after each test.
- Later, tests that need the server go through `__tests__/support/` and the MSW fake server, which fails any request
  a test does not handle.
- No raw colours outside `index.css` (a test checks it); every response parsed with zod; no `as` and no `any`
  outside `shared/ui` (tests included).

## E2E (`e2e/`)

```
e2e/
  package.json  playwright.config.ts
  tests/            *.spec.ts: user stories through the real app (backend jar, Vite, daemon with the mock provider)
  support/          start/stop helpers, database reset, sign-in helper
```

E2E uses its own ports and its own database, never the developer's. Logs go to `e2e/test-results/` (ignored).
