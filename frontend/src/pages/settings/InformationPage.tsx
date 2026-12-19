import { useCurrentWorkspace, WorkspaceInformation, WorkspaceOverview } from '@/features/workspace'

/** Settings > Information: picture, name and key of the workspace, its overview and details. */
export function InformationPage() {
  const workspace = useCurrentWorkspace()
  return (
    <>
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl leading-7 font-semibold">Information</h1>
        <p className="text-muted-foreground">General information about this workspace.</p>
      </div>
      <WorkspaceInformation key={workspace.id} workspace={workspace} />
      <WorkspaceOverview workspace={workspace} />
    </>
  )
}
