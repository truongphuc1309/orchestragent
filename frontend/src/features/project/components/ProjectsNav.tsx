import { ChevronDown, ChevronRight, Folder } from 'lucide-react'
import { useId } from 'react'
import { useLocation } from 'react-router'
import { useStoredFlag } from '@/shared/hooks/useStoredFlag'
import { NavItem } from '@/shared/layouts/NavItem'
import { NavSubItem } from '@/shared/layouts/NavSubItem'
import { Button } from '@/shared/ui/button'
import { useProjects } from '../hooks'
import { projectPath } from '../rules'

export const PROJECTS_FOLDED_KEY = 'oa.sidebar.projects-folded'

/**
 * "Projects" in the sidebar with the active projects below it. The list can be folded (kept in this browser); it is left
 * out when the sidebar is collapsed and while the projects are not there (loading, failed): the entry still works.
 */
export function ProjectsNav({ workspaceId, base, collapsed }: { workspaceId: string; base: string; collapsed: boolean }) {
  const { data } = useProjects(workspaceId)
  const { pathname } = useLocation()
  const [folded, toggleFolded] = useStoredFlag(PROJECTS_FOLDED_KEY)
  const listId = useId()
  const active = collapsed ? [] : (data ?? []).filter((project) => !project.archived)
  const listed = folded ? [] : active
  // One mark at a time: the project's own entry when it is listed, else "Projects".
  const marksProject = listed.some((project) => pathname.toLowerCase() === projectPath(base, project.key))
  const FoldIcon = folded ? ChevronRight : ChevronDown

  return (
    <>
      <div className="relative shrink-0">
        <NavItem to={`${base}/projects`} icon={Folder} label="Projects" collapsed={collapsed} end={marksProject} />
        {active.length > 0 && (
          <Button
            variant="subtle"
            size="icon-sm"
            className="absolute top-1 right-1"
            aria-label={folded ? 'Show the projects' : 'Hide the projects'}
            aria-expanded={!folded}
            aria-controls={folded ? undefined : listId}
            onClick={toggleFolded}
          >
            <FoldIcon aria-hidden="true" />
          </Button>
        )}
      </div>
      {listed.length > 0 && (
        <div id={listId} role="group" aria-label="Active projects" className="flex shrink-0 flex-col gap-0.5">
          {listed.map((project) => (
            <NavSubItem key={project.id} to={projectPath(base, project.key)} label={project.name} code={project.key} />
          ))}
        </div>
      )}
    </>
  )
}
