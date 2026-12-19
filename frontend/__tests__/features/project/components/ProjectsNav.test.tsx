import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { PROJECTS_FOLDED_KEY, ProjectsNav } from '@/features/project/components/ProjectsNav'
import type { Project } from '@/features/project/schemas'
import { ARCHIVED_PROJECT, SAMPLE_PROJECT } from '../../../support/samples'

type NavProps = { to: string; label: string; collapsed?: boolean; end?: boolean }

const state = vi.hoisted(() => {
  const holder: { projects: Project[] | undefined; nav: NavProps | null } = { projects: undefined, nav: null }
  return holder
})

vi.mock('@/features/project/hooks', () => ({ useProjects: () => ({ data: state.projects }) }))
vi.mock('@/shared/layouts/NavItem', () => ({
  NavItem: (props: NavProps) => {
    state.nav = props
    return <a href={props.to}>{props.label}</a>
  },
}))
vi.mock('@/shared/layouts/NavSubItem', () => ({
  NavSubItem: ({ to, label, code }: { to: string; label: string; code: string }) => (
    <a href={to}>
      {label} {code}
    </a>
  ),
}))

const API: Project = { ...SAMPLE_PROJECT, id: '0193b9a2-7c1e-7d40-8a5e-2f1d3c4b7a03', key: 'API', name: 'Public API' }

beforeEach(() => {
  state.projects = [API, SAMPLE_PROJECT, ARCHIVED_PROJECT]
  state.nav = null
})

function renderNav({ path = '/w/acme/issues', collapsed = false } = {}) {
  render(
    <MemoryRouter initialEntries={[path]}>
      <ProjectsNav workspaceId="ws" base="/w/acme" collapsed={collapsed} />
    </MemoryRouter>,
  )
}

const list = () => screen.queryByRole('group', { name: 'Active projects' })

describe('ProjectsNav', () => {
  it('lists the active projects with their keys below the entry', () => {
    renderNav()
    const links = within(screen.getByRole('group', { name: 'Active projects' })).getAllByRole('link')
    expect(links.map((link) => [link.textContent, link.getAttribute('href')])).toEqual([
      ['Public API API', '/w/acme/projects/api'],
      ['Website WEB', '/w/acme/projects/web'],
    ])
    expect(state.nav).toMatchObject({ to: '/w/acme/projects', label: 'Projects', collapsed: false })
  })

  it('folds the list and remembers it', async () => {
    renderNav()
    const toggle = screen.getByRole('button', { name: 'Hide the projects' })
    expect(toggle).toHaveAttribute('aria-expanded', 'true')
    await userEvent.click(toggle)
    expect(list()).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Show the projects' })).toHaveAttribute('aria-expanded', 'false')
    expect(localStorage.getItem(PROJECTS_FOLDED_KEY)).toBe('true')
  })

  it.each([
    ['the projects are not there', undefined],
    ['all are archived', [ARCHIVED_PROJECT]],
  ])('shows only the entry when %s', (_why, projects) => {
    state.projects = projects
    renderNav()
    expect(screen.getByRole('link', { name: 'Projects' })).toBeInTheDocument()
    expect(list()).not.toBeInTheDocument()
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })

  it('shows only the entry in the collapsed sidebar', () => {
    renderNav({ collapsed: true })
    expect(list()).not.toBeInTheDocument()
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
    expect(state.nav?.collapsed).toBe(true)
  })

  it.each([
    ['a listed project', '/w/acme/projects/web', false, true],
    ['an archived project', '/w/acme/projects/leg', false, false],
    ['a project of a folded list', '/w/acme/projects/web', true, false],
    ['the projects page', '/w/acme/projects', false, false],
  ])('leaves the mark to the project only on the page of %s', (_where, path, folded, end) => {
    localStorage.setItem(PROJECTS_FOLDED_KEY, String(folded))
    renderNav({ path })
    expect(state.nav?.end).toBe(end)
  })
})
