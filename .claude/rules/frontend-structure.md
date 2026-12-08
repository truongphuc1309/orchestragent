---
paths:
  - "frontend/**"
  - "e2e/**"
---

# Frontend structure (React + Vite + TypeScript, npm)

## Layout

```
frontend/
  package.json  package-lock.json  vite.config.ts  tsconfig*.json  eslint.config.js  index.html
  public/                 favicon.svg and other static files served as is
  src/
    main.tsx              entry: mounts <App/>
    index.css             design tokens (CSS variables); the ONLY place for raw colours
    app/                  App, router and route tree, providers (TanStack Query, theme), 404 and error pages
    features/<feature>/   one folder per product area (list below)
    shared/
      api/                HTTP client (session cookie, CSRF header, ProblemDetail parsing), SSE client
      ui/                 shadcn/ui primitives (generated); the only place where `as` and `any` are tolerated
      components/         app components used by several features (Markdown, MarkdownEditor, UserAvatar...)
      layout/             app shell: sidebar, top bar, workspace switcher, logo
      lib/                pure helpers without React (formatting, text edits, date)
    test/                 setup.ts, MSW server and default handlers, sample data, render helpers
```

Features (names from the PRD glossary): `auth` (sign in), `workspace` (onboarding, members, invitations,
switcher), `project`, `issue` (board, list, detail, comments, attachments), `status`, `agent` (agents, skills),
`computer` (runtimes), `run` (run activity, log, history), `inbox`, `usage`, `profile`, `token` (API tokens).

Inside a feature:

```
features/<feature>/
  index.ts          what other features may import from this one
  schemas.ts        zod schemas and the types inferred from them
  api.ts            request functions: call shared/api, parse every response with a schema
  hooks.ts          TanStack Query hooks; query keys start with ['workspaces', workspaceId, ...]
  <rule>.ts         pure rules of the feature (permissions.ts, skills.ts...), tested without a DOM
  components/       components of this feature
  pages/            one component per route
```

## Import rules

- `shared/**` never imports `features/**` or `app/**`. `features/**` never imports `app/**`.
- A feature imports another feature **only through its `index.ts`**. Something a second feature needs is exported
  there; it moves to `shared/` only when it holds no knowledge of any feature.
- Use the `@/` alias (→ `src/`) for imports that leave the current feature; relative imports inside a feature.
- Lint enforces these rules once the project has its ESLint config (M0).

## Files and tests

- Components and pages `PascalCase.tsx`, other modules `camelCase.ts`, one exported component per file.
- Tests next to the file: `Foo.test.tsx`, `rules.test.ts`. Tests render through `test/` helpers and the MSW fake
  server, which fails any request a test does not handle.
- No raw colours outside `index.css` (a test checks it); every response parsed with zod; no `as` and no `any`
  outside `shared/ui`.

## E2E (`e2e/`)

```
e2e/
  package.json  playwright.config.ts
  tests/            *.spec.ts: user stories through the real app (backend jar, Vite, daemon with the mock provider)
  support/          start/stop helpers, database reset, sign-in helper
```

E2E uses its own ports and its own database, never the developer's. Logs go to `e2e/test-results/` (ignored).
