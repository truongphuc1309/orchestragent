import type { Member } from '@/features/workspace/schemas'
import { StatusDot } from '@/features/status/components/StatusDot'
import { StatusLozenge } from '@/features/status/components/StatusLozenge'
import type { StatusRef } from '@/features/status/schemas'
import type { Agent } from '@/features/agent/schemas'
import { cn } from '@/shared/lib/utils'
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from '@/shared/ui/select'
import { decodeAssignee, encodeAssignee, UNASSIGNED } from '../assignee'
import {
  PRIORITIES,
  PRIORITY_LABEL,
  prioritySchema,
  type Actor,
  type AssigneeRef,
  type Priority,
} from '../schemas'
import { AgentAvatar } from '@/shared/components/AgentAvatar'
import { ActorAvatar } from './ActorAvatar'
import { PriorityIcon } from './PriorityIcon'

interface FieldProps<T> {
  value: T
  onChange: (value: T) => void
  label: string
  disabled?: boolean
  className?: string
  /** For cards and table rows: a small trigger without a border until the pointer is over it. */
  compact?: boolean
}

/** Classes of the trigger of a compact field. */
const COMPACT_TRIGGER = 'border-transparent px-1.5 hover:bg-accent dark:bg-transparent'

/**
 * Picks the status of an issue among the statuses of the workspace. {@code value} is the current status, or
 * undefined while it is not known yet (a form waiting for the statuses); the menu lists {@code statuses} in board
 * order, each with its colour.
 */
export function StatusSelect({
  value,
  statuses,
  onChange,
  label,
  disabled,
  className,
  compact,
}: Omit<FieldProps<string>, 'value'> & { value: StatusRef | undefined; statuses: readonly StatusRef[] }) {
  return (
    <Select value={value?.id ?? ''} disabled={disabled} onValueChange={onChange}>
      <SelectTrigger
        aria-label={label}
        size={compact ? 'sm' : 'default'}
        className={cn(compact && COMPACT_TRIGGER, className)}
      >
        <SelectValue placeholder="Status">{value && <StatusLozenge status={value} />}</SelectValue>
      </SelectTrigger>
      <SelectContent>
        {statuses.map((status) => (
          <SelectItem key={status.id} value={status.id}>
            <StatusDot color={status.color} />
            {status.name}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}

/** A compact priority field shows only the icon (the menu has the words); the name stays in the tooltip. */
export function PrioritySelect({ value, onChange, label, disabled, className, compact }: FieldProps<Priority>) {
  return (
    <Select
      value={value}
      disabled={disabled}
      onValueChange={(next) => {
        const parsed = prioritySchema.safeParse(next)
        if (parsed.success) {
          onChange(parsed.data)
        }
      }}
    >
      <SelectTrigger
        aria-label={label}
        title={compact ? PRIORITY_LABEL[value] : undefined}
        size={compact ? 'sm' : 'default'}
        className={cn(compact && COMPACT_TRIGGER, className)}
      >
        <SelectValue>
          <PriorityIcon priority={value} decorative />
          {!compact && PRIORITY_LABEL[value]}
        </SelectValue>
      </SelectTrigger>
      <SelectContent>
        {PRIORITIES.map((priority) => (
          <SelectItem key={priority} value={priority}>
            <PriorityIcon priority={priority} decorative />
            {PRIORITY_LABEL[priority]}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}

/**
 * Picks who an issue goes to: nobody, a member or an agent. Agents are marked with the purple spark so they
 * are told apart from people at a glance. {@code value} is null for unassigned.
 */
export function AssigneeSelect({
  value,
  onChange,
  label,
  members,
  agents,
  disabled,
  className,
  compact,
  currentName,
  currentActor,
}: FieldProps<AssigneeRef | null> & {
  members: readonly Member[]
  /** Active agents; archived ones cannot be given work, so they are not offered. */
  agents: readonly Agent[]
  /** Name of the current assignee as the issue reports it; shown while the lists are still loading. */
  currentName?: string
  /** The current assignee as the issue reports it; a compact field shows its avatar. */
  currentActor?: Actor | null
}) {
  const shown = (() => {
    if (value === null) {
      return 'Unassigned'
    }
    const known =
      value.type === 'agent'
        ? agents.find((agent) => agent.id === value.id)?.name
        : members.find((member) => member.userId === value.id)?.name
    return known ?? currentName ?? (value.type === 'agent' ? 'Unknown agent' : 'Unknown user')
  })()

  return (
    <Select
      value={encodeAssignee(value)}
      disabled={disabled}
      onValueChange={(next) => onChange(decodeAssignee(next))}
    >
      <SelectTrigger
        aria-label={label}
        size={compact ? 'sm' : 'default'}
        className={cn(compact && `${COMPACT_TRIGGER} min-w-0 max-w-40`, className)}
      >
        <SelectValue>
          {compact && currentActor ? (
            <ActorAvatar actor={currentActor} />
          ) : (
            value?.type === 'agent' && (
              <AgentAvatar size="sm" avatarUrl={agents.find((agent) => agent.id === value.id)?.avatarUrl ?? null} />
            )
          )}
          <span className={cn('truncate', value === null && compact && 'text-muted-foreground')}>{shown}</span>
        </SelectValue>
      </SelectTrigger>
      <SelectContent>
        <SelectItem value={UNASSIGNED}>Unassigned</SelectItem>
        <SelectGroup>
          <SelectLabel>Members</SelectLabel>
          {members.map((member) => (
            <SelectItem key={member.userId} value={encodeAssignee({ type: 'member', id: member.userId })}>
              {member.name}
            </SelectItem>
          ))}
        </SelectGroup>
        {agents.length > 0 && (
          <SelectGroup>
            <SelectLabel>Agents</SelectLabel>
            {agents.map((agent) => (
              <SelectItem key={agent.id} value={encodeAssignee({ type: 'agent', id: agent.id })}>
                <AgentAvatar size="sm" avatarUrl={agent.avatarUrl} />
                {agent.name}
              </SelectItem>
            ))}
          </SelectGroup>
        )}
      </SelectContent>
    </Select>
  )
}
