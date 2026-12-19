import { useNavigate } from 'react-router'
import { Button } from '@/shared/ui/button'
import { Dialog, DialogBody, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/shared/ui/dialog'
import { workspacePath } from '../key'
import { CreateWorkspaceForm } from './CreateWorkspaceForm'

/** "Create workspace" from the switcher: the onboarding form in a dialog; the new workspace opens at once. */
export function CreateWorkspaceDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const navigate = useNavigate()
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Create workspace</DialogTitle>
          <DialogDescription>A workspace is where your team, projects, issues and agents live.</DialogDescription>
        </DialogHeader>
        <DialogBody>
          {open && (
            <CreateWorkspaceForm
              onCreated={(workspace) => {
                onOpenChange(false)
                void navigate(`${workspacePath(workspace.key)}/issues`)
              }}
              extra={
                <Button type="button" onClick={() => onOpenChange(false)}>
                  Cancel
                </Button>
              }
            />
          )}
        </DialogBody>
      </DialogContent>
    </Dialog>
  )
}
