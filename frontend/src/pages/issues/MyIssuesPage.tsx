import { CreateIssueButton, IssuesView } from '@/features/issue'

/** `/w/:key/my-issues`, the landing page of a workspace: what is assigned to the person or was created by them. */
export function MyIssuesPage() {
  return (
    <div className="flex flex-col gap-4 p-4 md:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl leading-7 font-semibold">My Issues</h1>
        <CreateIssueButton />
      </div>
      <IssuesView scope={{ page: 'mine' }} />
    </div>
  )
}
