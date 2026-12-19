import { describe, expect, it, vi } from 'vitest'
import * as project from '@/features/project'
import { ProjectFormDialog } from '@/features/project/components/ProjectFormDialog'
import { ProjectsNav } from '@/features/project/components/ProjectsNav'
import { ProjectsTable } from '@/features/project/components/ProjectsTable'
import { useProjects } from '@/features/project/hooks'
import { canManageProjects } from '@/features/project/permissions'

vi.mock('@/features/project/components/ProjectFormDialog', () => ({ ProjectFormDialog: () => null }))
vi.mock('@/features/project/components/ProjectsNav', () => ({ ProjectsNav: () => null }))
vi.mock('@/features/project/components/ProjectsTable', () => ({ ProjectsTable: () => null }))
vi.mock('@/features/project/hooks', () => ({ useProjects: () => null }))

describe('features/project', () => {
  it('shares what the layout and the pages need', () => {
    expect({ ...project }).toEqual({ ProjectFormDialog, ProjectsNav, ProjectsTable, canManageProjects, useProjects })
  })
})
