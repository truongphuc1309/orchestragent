import { Check, ChevronDown, Plus } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router'
import { cn } from '@/shared/lib/utils'
import { Button } from '@/shared/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/shared/ui/dropdown-menu'
import { workspacePath } from '../key'
import type { Workspace } from '../schemas'
import { CreateWorkspaceDialog } from './CreateWorkspaceDialog'
import { WorkspaceAvatar } from './WorkspaceAvatar'

/**
 * The top of the sidebar: the open workspace, and a menu of every workspace of the person (the open one ticked) with
 * "Create workspace". Choosing one opens its My Issues. Collapsed, only the picture shows.
 */
export function WorkspaceSwitcher({
  workspaces,
  current,
  collapsed = false,
}: {
  workspaces: Workspace[]
  current: Workspace
  collapsed?: boolean
}) {
  const navigate = useNavigate()
  const [creating, setCreating] = useState(false)
  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="subtle"
            aria-label={`Workspace: ${current.name}`}
            className={cn('h-9 w-full justify-start gap-2 px-1.5', collapsed && 'size-9 justify-center px-0')}
          >
            <WorkspaceAvatar name={current.name} imageUrl={current.avatarUrl} size={24} />
            {!collapsed && (
              <>
                <span className="min-w-0 flex-1 truncate text-left">{current.name}</span>
                <ChevronDown aria-hidden="true" className="size-3.5 text-muted-foreground" />
              </>
            )}
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent className="w-[232px]">
          <DropdownMenuLabel>Workspaces</DropdownMenuLabel>
          {workspaces.map((workspace) => {
            const open = workspace.id === current.id
            return (
              <DropdownMenuItem
                key={workspace.id}
                aria-current={open ? 'true' : undefined}
                onSelect={() => void navigate(`${workspacePath(workspace.key)}/issues`)}
              >
                <WorkspaceAvatar name={workspace.name} imageUrl={workspace.avatarUrl} size={20} muted={!open} />
                <span className="min-w-0 flex-1 truncate">{workspace.name}</span>
                {open && <Check aria-label="Open now" className="text-selected-foreground" />}
              </DropdownMenuItem>
            )
          })}
          <DropdownMenuSeparator />
          <DropdownMenuItem onSelect={() => setCreating(true)}>
            <Plus aria-hidden="true" />
            Create workspace
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <CreateWorkspaceDialog open={creating} onOpenChange={setCreating} />
    </>
  )
}
