import { Plus } from 'lucide-react'
import { Button } from '@/shared/ui/button'
import { useOpenCreateIssue } from '../createIssue'

/** "Create issue" on a page: opens the same dialog as the top bar and the key C. */
export function CreateIssueButton() {
  const open = useOpenCreateIssue()
  return (
    <Button onClick={open}>
      <Plus aria-hidden="true" />
      Create issue
    </Button>
  )
}
