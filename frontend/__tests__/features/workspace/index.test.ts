import { describe, expect, it, vi } from 'vitest'
import * as workspace from '@/features/workspace'
import { CreateWorkspaceDialog } from '@/features/workspace/components/CreateWorkspaceDialog'
import { InvitationView } from '@/features/workspace/components/InvitationView'
import { InviteForm } from '@/features/workspace/components/InviteForm'
import { LeaveWorkspaceCard } from '@/features/workspace/components/LeaveWorkspaceCard'
import { MembersTable } from '@/features/workspace/components/MembersTable'
import { Onboarding } from '@/features/workspace/components/Onboarding'
import { PendingInvitations } from '@/features/workspace/components/PendingInvitations'
import { WorkspaceInformation } from '@/features/workspace/components/WorkspaceInformation'
import { WorkspaceOverview } from '@/features/workspace/components/WorkspaceOverview'
import { WorkspaceSwitcher } from '@/features/workspace/components/WorkspaceSwitcher'
import { CurrentWorkspaceContext, useCurrentWorkspace } from '@/features/workspace/currentWorkspace'
import {
  issuesQueryKey,
  overviewQueryKey,
  useMarkWorkspaceOpened,
  useMembers,
  useWorkspaces,
  workspacesQueryKey,
} from '@/features/workspace/hooks'
import { cleanKeyInput, HOME_PAGE, homePath, isValidKey, letters, workspacePath } from '@/features/workspace/key'
import { canManageInvitations, roleLabel } from '@/features/workspace/permissions'

vi.mock('@/features/workspace/components/CreateWorkspaceDialog', () => ({
  CreateWorkspaceDialog: () => null,
}))
vi.mock('@/features/workspace/components/InvitationView', () => ({
  InvitationView: () => null,
}))
vi.mock('@/features/workspace/components/InviteForm', () => ({
  InviteForm: () => null,
}))
vi.mock('@/features/workspace/components/LeaveWorkspaceCard', () => ({
  LeaveWorkspaceCard: () => null,
}))
vi.mock('@/features/workspace/components/MembersTable', () => ({
  MembersTable: () => null,
}))
vi.mock('@/features/workspace/components/Onboarding', () => ({
  Onboarding: () => null,
}))
vi.mock('@/features/workspace/components/PendingInvitations', () => ({
  PendingInvitations: () => null,
}))
vi.mock('@/features/workspace/components/WorkspaceInformation', () => ({
  WorkspaceInformation: () => null,
}))
vi.mock('@/features/workspace/components/WorkspaceOverview', () => ({
  WorkspaceOverview: () => null,
}))
vi.mock('@/features/workspace/components/WorkspaceSwitcher', () => ({
  WorkspaceSwitcher: () => null,
}))
vi.mock('@/features/workspace/hooks', () => ({
  issuesQueryKey: () => [],
  overviewQueryKey: () => [],
  useMarkWorkspaceOpened: () => null,
  useMembers: () => null,
  useWorkspaces: () => null,
  workspacesQueryKey: ['workspaces'],
}))

describe('features/workspace', () => {
  it('shares what the layout and the pages need', () => {
    expect({ ...workspace }).toEqual({
      CreateWorkspaceDialog,
      CurrentWorkspaceContext,
      HOME_PAGE,
      InvitationView,
      InviteForm,
      LeaveWorkspaceCard,
      MembersTable,
      Onboarding,
      PendingInvitations,
      WorkspaceInformation,
      WorkspaceOverview,
      WorkspaceSwitcher,
      canManageInvitations,
      cleanKeyInput,
      homePath,
      isValidKey,
      issuesQueryKey,
      letters,
      overviewQueryKey,
      roleLabel,
      useCurrentWorkspace,
      useMarkWorkspaceOpened,
      useMembers,
      useWorkspaces,
      workspacePath,
      workspacesQueryKey,
    })
  })
})
