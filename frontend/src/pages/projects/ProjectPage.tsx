import { SearchX } from 'lucide-react'
import { Link, useParams } from 'react-router'
import { CreateIssueButton, IssuesView } from '@/features/issue'
import { useProjects } from '@/features/project'
import { useCurrentWorkspace, workspacePath } from '@/features/workspace'
import { failureMessage } from '@/shared/api/failureMessage'
import { EmptyState } from '@/shared/components/EmptyState'
import { Notice } from '@/shared/components/Notice'
import { Button } from '@/shared/ui/button'
import { Skeleton } from '@/shared/ui/skeleton'

/** `/w/:key/projects/:projectKey`: one project, found by its key in any case, and its issues. */
export function ProjectPage() {
  const { projectKey = '' } = useParams()
  const workspace = useCurrentWorkspace()
  const projects = useProjects(workspace.id)

  if (projects.isPending) {
    return (
      <div role="status" aria-label="Loading the project" className="flex flex-col gap-4 p-4 md:p-6">
        <Skeleton className="h-7 w-56" />
        <Skeleton className="h-4 w-80 max-w-full" />
      </div>
    )
  }
  if (projects.isError) {
    return (
      <div className="p-4 md:p-6">
        <Notice
          tone="danger"
          action={
            <Button size="sm" onClick={() => void projects.refetch()}>
              Try again
            </Button>
          }
        >
          {failureMessage(projects.error, 'Could not load this project.')}
        </Notice>
      </div>
    )
  }
  const project = projects.data.find(({ key }) => key === projectKey.toUpperCase())
  if (project === undefined) {
    return (
      <div className="flex flex-col gap-6 p-4 md:p-6">
        <h1 className="text-2xl leading-7 font-semibold">Project not found</h1>
        <EmptyState
          icon={SearchX}
          title={
            <>
              There is no project <span className="font-mono break-all">{projectKey.toUpperCase()}</span> in {workspace.name}.
            </>
          }
          action={
            <Button asChild>
              <Link to={`${workspacePath(workspace.key)}/projects`}>All projects</Link>
            </Button>
          }
        />
      </div>
    )
  }
  return (
    <div className="flex flex-col gap-6 p-4 md:p-6">
      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="flex min-w-0 flex-wrap items-baseline gap-x-3 gap-y-1">
            <h1 className="min-w-0 text-2xl leading-7 font-semibold break-words">{project.name}</h1>
            <span className="font-mono text-muted-foreground">{project.key}</span>
          </div>
          {!project.archived && <CreateIssueButton />}
        </div>
        {project.description !== '' && (
          <p className="max-w-[720px] break-words whitespace-pre-wrap text-muted-foreground">{project.description}</p>
        )}
      </div>
      {project.archived && (
        <Notice tone="warning">This project is archived. It can be read, and changed again after an owner or admin restores it.</Notice>
      )}
      <IssuesView scope={{ page: 'project', projectKey: project.key }} readOnly={project.archived} />
    </div>
  )
}
