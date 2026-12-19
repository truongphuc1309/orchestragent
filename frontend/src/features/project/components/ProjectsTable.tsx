import { Archive, ArchiveRestore, Ellipsis, Pencil } from 'lucide-react'
import { useRef, useState } from 'react'
import { Link } from 'react-router'
import { toast } from 'sonner'
import { workspacePath, type Workspace } from '@/features/workspace'
import { failureMessage } from '@/shared/api/failureMessage'
import { Lozenge } from '@/shared/components/Lozenge'
import { formatDate } from '@/shared/lib/time'
import { cn } from '@/shared/lib/utils'
import { Button } from '@/shared/ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/shared/ui/dropdown-menu'
import { useArchiveProject, useRestoreProject } from '../hooks'
import { canManageProjects } from '../permissions'
import { projectPath } from '../rules'
import type { Project } from '../schemas'
import { ProjectFormDialog } from './ProjectFormDialog'

/** The projects in the server's order; owners and admins edit, archive and restore from the menu of a row. */
export function ProjectsTable({ workspace, projects }: { workspace: Workspace; projects: Project[] }) {
  const archive = useArchiveProject(workspace.id)
  const restore = useRestoreProject(workspace.id)
  const [editing, setEditing] = useState<Project | null>(null)
  const menuButtons = useRef(new Map<string, HTMLElement>())
  const manages = canManageProjects(workspace.role)

  function setArchived(project: Project, archived: boolean) {
    const change = archived ? archive : restore
    change.mutate(project.key, {
      onSuccess: () => toast.success(`${project.name} was ${archived ? 'archived' : 'restored'}.`),
      onError: (error) =>
        toast.error(failureMessage(error, `Could not ${archived ? 'archive' : 'restore'} this project. Try again.`)),
    })
  }

  return (
    <>
      <div className="rounded-md border bg-card">
        <table className="w-full table-fixed text-left text-sm">
          <thead>
            <tr className="border-b text-xs text-muted-foreground">
              <th scope="col" className="px-3 py-2 font-semibold">Name</th>
              <th scope="col" className="w-28 px-3 py-2 font-semibold md:w-32">Key</th>
              <th scope="col" className="hidden w-24 px-3 py-2 font-semibold md:table-cell">Issues</th>
              <th scope="col" className="hidden w-36 px-3 py-2 font-semibold md:table-cell">Created</th>
              {manages && (
                <th scope="col" className="w-12 px-3 py-2"><span className="sr-only">Actions</span></th>
              )}
            </tr>
          </thead>
          <tbody>
            {projects.map((project) => (
              <tr key={project.id} className={cn('border-b last:border-b-0', project.archived && 'text-muted-foreground')}>
                <td className="px-3 py-2">
                  <span className="flex min-w-0 items-center gap-2">
                    <Link
                      to={projectPath(workspacePath(workspace.key), project.key)}
                      className="truncate rounded-sm font-semibold outline-none hover:underline focus-visible:outline-2 focus-visible:outline-ring"
                    >
                      {project.name}
                    </Link>
                    {project.archived && <Lozenge className="shrink-0">Archived</Lozenge>}
                  </span>
                </td>
                <td className="px-3 py-2 font-mono">{project.key}</td>
                <td className="hidden px-3 py-2 md:table-cell">{project.issueCount}</td>
                <td className="hidden px-3 py-2 text-muted-foreground md:table-cell">{formatDate(project.createdAt)}</td>
                {manages && (
                  <td className="px-3 py-2 text-right">
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button
                          ref={(button) => {
                            if (button === null) return
                            menuButtons.current.set(project.id, button)
                            return () => {
                              menuButtons.current.delete(project.id)
                            }
                          }}
                          variant="subtle"
                          size="icon-sm"
                          aria-label={`Project menu of ${project.name}`}
                        >
                          <Ellipsis aria-hidden="true" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="w-44">
                        {project.archived ? (
                          <DropdownMenuItem onSelect={() => setArchived(project, false)}>
                            <ArchiveRestore aria-hidden="true" /> Restore
                          </DropdownMenuItem>
                        ) : (
                          <>
                            <DropdownMenuItem onSelect={() => setEditing(project)}>
                              <Pencil aria-hidden="true" /> Edit project
                            </DropdownMenuItem>
                            <DropdownMenuItem onSelect={() => setArchived(project, true)}>
                              <Archive aria-hidden="true" /> Archive
                            </DropdownMenuItem>
                          </>
                        )}
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {editing !== null && (
        <ProjectFormDialog
          open
          workspaceId={workspace.id}
          project={editing}
          onClose={() => setEditing(null)}
          returnFocusTo={() => menuButtons.current.get(editing.id)}
        />
      )}
    </>
  )
}
