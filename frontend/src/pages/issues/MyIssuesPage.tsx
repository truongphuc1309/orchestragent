import { CircleUserRound } from 'lucide-react'
import { EmptyState } from '@/shared/components/EmptyState'

/** `/w/:key/issues`: the landing page of a workspace. Empty until issues exist (PLAN Step 5). */
export function MyIssuesPage() {
  return (
    <div className="flex flex-col gap-6 p-4 md:p-6">
      <h1 className="text-2xl leading-7 font-semibold">My Issues</h1>
      <EmptyState
        icon={CircleUserRound}
        title="No issues yet"
        description="Issues assigned to you will show here. Projects and issues are coming soon."
      />
    </div>
  )
}
