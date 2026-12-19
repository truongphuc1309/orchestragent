import { describe, expect, it, vi } from 'vitest'
import * as issue from '@/features/issue'
import { CreateIssueButton } from '@/features/issue/components/CreateIssueButton'
import { CreateIssueDialog } from '@/features/issue/components/CreateIssueDialog'
import { IssueDetail } from '@/features/issue/components/IssueDetail'
import { IssuesView } from '@/features/issue/components/IssuesView'
import { CreateIssueContext, useCreateIssueKey } from '@/features/issue/createIssue'
import { useIssue, useIssueChoices } from '@/features/issue/hooks'

vi.mock('@/features/issue/components/CreateIssueButton', () => ({ CreateIssueButton: () => null }))
vi.mock('@/features/issue/components/CreateIssueDialog', () => ({ CreateIssueDialog: () => null }))
vi.mock('@/features/issue/components/IssueDetail', () => ({ IssueDetail: () => null }))
vi.mock('@/features/issue/components/IssuesView', () => ({ IssuesView: () => null }))
vi.mock('@/features/issue/hooks', () => ({ useIssue: () => null, useIssueChoices: () => null }))

describe('features/issue', () => {
  it('shares what the layout and the pages need', () => {
    expect({ ...issue }).toEqual({
      CreateIssueButton,
      CreateIssueContext,
      CreateIssueDialog,
      IssueDetail,
      IssuesView,
      useCreateIssueKey,
      useIssue,
      useIssueChoices,
    })
  })
})
