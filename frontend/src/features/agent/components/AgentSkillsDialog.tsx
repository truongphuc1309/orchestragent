import type { Workspace } from '@/features/workspace/schemas'
import { Button } from '@/shared/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/shared/ui/dialog'
import type { Agent } from '../schemas'
import { AgentSkills } from './AgentSkills'

interface Props {
  workspace: Workspace
  /** The agent whose skills to show, or null while closed. */
  agent: Agent | null
  onClose: () => void
}

/** The skills of an agent for people who may not change it: a read-only list. */
export function AgentSkillsDialog({ workspace, agent, onClose }: Props) {
  return (
    <Dialog open={agent !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Skills of {agent?.name ?? 'the agent'}</DialogTitle>
          <DialogDescription>What the agent can do besides its instructions.</DialogDescription>
        </DialogHeader>
        {agent !== null && <AgentSkills workspace={workspace} agent={agent} canManage={false} />}
        <DialogFooter>
          <Button type="button" variant="ghost" onClick={onClose}>
            Close
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
