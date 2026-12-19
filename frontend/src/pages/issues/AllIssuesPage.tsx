import { CreateIssueButton, IssuesView } from '@/features/issue'

/** `/w/:key/issues`: every issue of the active projects of the workspace. */
export function AllIssuesPage() {
  return (
    <div className="flex flex-col gap-4 p-4 md:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl leading-7 font-semibold">All issues</h1>
        <CreateIssueButton />
      </div>
      <IssuesView scope={{ page: 'all' }} />
    </div>
  )
}
