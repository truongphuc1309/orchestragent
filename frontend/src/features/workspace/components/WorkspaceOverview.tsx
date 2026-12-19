import { Notice } from '@/shared/components/Notice'
import { UserAvatar } from '@/shared/components/UserAvatar'
import { formatDate } from '@/shared/lib/time'
import { Button } from '@/shared/ui/button'
import { Skeleton } from '@/shared/ui/skeleton'
import { useOverview } from '../hooks'
import { failureMessage } from '../messages'
import type { Overview, Workspace } from '../schemas'

function plural(count: number, one: string, many: string): string {
  return `${count} ${count === 1 ? one : many}`
}

function tiles(overview: Overview): { label: string; value: number; detail: string }[] {
  return [
    {
      label: 'Members',
      value: overview.members,
      detail:
        overview.pendingInvitations === 0
          ? 'No invitation pending'
          : `${plural(overview.pendingInvitations, 'invitation', 'invitations')} pending`,
    },
    {
      label: 'Projects',
      value: overview.projects,
      detail:
        overview.archivedProjects > 0
          ? `${overview.archivedProjects} archived`
          : overview.projects === 0
            ? 'None yet'
            : 'None archived',
    },
    { label: 'Open issues', value: overview.openIssues, detail: overview.openIssues === 0 ? 'None yet' : 'Not done yet' },
    { label: 'Agents', value: overview.agents, detail: overview.agents === 0 ? 'None yet' : 'Ready to work' },
    { label: 'Machines', value: overview.machinesOnline, detail: `${overview.machinesOnline} online` },
  ]
}

/** The counts and the details of a workspace (Settings > Information); areas not built yet show 0. */
export function WorkspaceOverview({ workspace }: { workspace: Workspace }) {
  const overview = useOverview(workspace.id)
  const address = `${window.location.host}/w/${workspace.key.toLowerCase()}`

  return (
    <>
      <section aria-labelledby="overview-title" className="flex flex-col gap-2">
        <h2 id="overview-title" className="text-base font-semibold">
          Overview
        </h2>
        {overview.isPending ? (
          <Skeleton className="h-20" />
        ) : overview.isError ? (
          <Notice
            tone="danger"
            action={
              <Button size="sm" onClick={() => void overview.refetch()}>
                Try again
              </Button>
            }
          >
            {failureMessage(overview.error, 'Could not load the overview.')}
          </Notice>
        ) : (
          <dl className="grid grid-cols-2 gap-2 md:grid-cols-5">
            {tiles(overview.data).map((tile) => (
              <div key={tile.label} className="flex flex-col gap-0.5 rounded-md border bg-card p-3">
                <dt className="text-xs text-muted-foreground">{tile.label}</dt>
                <dd className="text-xl leading-6 font-semibold">{tile.value}</dd>
                <dd className="text-xs text-muted-foreground">{tile.detail}</dd>
              </div>
            ))}
          </dl>
        )}
      </section>
      <section aria-labelledby="details-title" className="flex flex-col gap-2">
        <h2 id="details-title" className="text-base font-semibold">
          Details
        </h2>
        <dl className="grid grid-cols-[max-content_1fr] gap-x-6 gap-y-2 rounded-md border bg-card p-4 text-sm">
          <dt className="text-muted-foreground">{(overview.data?.owners.length ?? 1) > 1 ? 'Owners' : 'Owner'}</dt>
          <dd className="flex flex-wrap gap-3">
            {(overview.data?.owners ?? []).map((owner) => (
              <span key={owner.id} className="flex items-center gap-2">
                <UserAvatar name={owner.displayName} imageUrl={owner.avatarUrl} size={20} />
                {owner.displayName}
              </span>
            ))}
          </dd>
          <dt className="text-muted-foreground">Created</dt>
          <dd>{formatDate(workspace.createdAt)}</dd>
          <dt className="text-muted-foreground">Workspace key</dt>
          <dd className="font-mono">{workspace.key}</dd>
          <dt className="text-muted-foreground">Address</dt>
          <dd>{address}</dd>
        </dl>
      </section>
    </>
  )
}
