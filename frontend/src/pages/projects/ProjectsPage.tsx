import { Folder, Plus } from 'lucide-react'
import { useState } from 'react'
import { canManageProjects, ProjectFormDialog, ProjectsTable, useProjects } from '@/features/project'
import { useCurrentWorkspace } from '@/features/workspace'
import { failureMessage } from '@/shared/api/failureMessage'
import { EmptyState } from '@/shared/components/EmptyState'
import { Notice } from '@/shared/components/Notice'
import { Button } from '@/shared/ui/button'
import { Skeleton } from '@/shared/ui/skeleton'

/** `/w/:key/projects`: every project of the workspace; owners and admins create them (UI-SPEC 6.5). */
export function ProjectsPage() {
  const workspace = useCurrentWorkspace()
  const projects = useProjects(workspace.id)
  const [creating, setCreating] = useState(false)
  const manages = canManageProjects(workspace.role)

  let content
  if (projects.isPending) {
    content = (
      <div role="status" aria-label="Loading the projects" className="flex flex-col gap-2">
        <Skeleton className="h-10" />
        <Skeleton className="h-10" />
        <Skeleton className="h-10" />
      </div>
    )
  } else if (projects.isError) {
    content = (
      <Notice
        tone="danger"
        action={
          <Button size="sm" onClick={() => void projects.refetch()}>
            Try again
          </Button>
        }
      >
        {failureMessage(projects.error, 'Could not load the projects.')}
      </Notice>
    )
  } else if (projects.data.length === 0) {
    content = (
      <EmptyState
        icon={Folder}
        title="No projects yet"
        description={
          manages
            ? 'Every issue belongs to a project. Create the first one with "New project".'
            : 'Every issue belongs to a project. An owner or admin of the workspace creates them.'
        }      />
    )
  } else {
    content = <ProjectsTable workspace={workspace} projects={projects.data} />
  }

  return (
    <div className="flex flex-col gap-6 p-4 md:p-6">
      <div className="flex min-h-8 items-center justify-between gap-4">
        <h1 className="text-2xl leading-7 font-semibold">Projects</h1>
        {manages && projects.isSuccess && (
          <Button variant="primary" onClick={() => setCreating(true)}>
            <Plus aria-hidden="true" /> New project
          </Button>
        )}
      </div>
      {content}
      {creating && <ProjectFormDialog open workspaceId={workspace.id} onClose={() => setCreating(false)} />}
    </div>
  )
}
