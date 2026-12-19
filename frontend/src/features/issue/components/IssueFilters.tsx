import { ChevronDown } from 'lucide-react'
import { StatusLozenge } from '@/features/status'
import { PriorityIcon } from '@/shared/components/PriorityIcon'
import { PRIORITIES, priorityLabel } from '@constants/priority'
import { Button } from '@/shared/ui/button'
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from '@/shared/ui/dropdown-menu'
import { isFiltered, NO_FILTERS, UNASSIGNED, type IssueFilterValues } from '../filters'
import type { IssueChoices } from '../hooks'
import type { FieldOption } from './FieldMenu'
import { PersonLabel } from './PersonLabel'

const toggled = <T,>(values: readonly T[], value: T) =>
  values.includes(value) ? values.filter((one) => one !== value) : [...values, value]

/** One filter: a menu that stays open while several values are ticked. */
function Filter({
  label,
  options,
  chosen,
  onToggle,
}: {
  label: string
  options: readonly FieldOption[]
  chosen: readonly string[]
  onToggle: (value: string) => void
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="subtle"
          aria-label={chosen.length === 0 ? `Filter by ${label.toLowerCase()}` : `Filter by ${label.toLowerCase()}, ${chosen.length} chosen`}
          data-active={chosen.length > 0 || undefined}
          className="min-w-30 justify-between border border-input bg-background font-normal data-active:border-primary data-active:bg-selected data-active:text-selected-foreground"
        >
          <span>
            {label}
            {chosen.length > 0 && ` (${chosen.length})`}
          </span>
          <ChevronDown aria-hidden="true" className="size-3.5" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent className="max-w-80">
        {options.map((option) => (
          <DropdownMenuCheckboxItem
            key={option.value}
            checked={chosen.includes(option.value)}
            textValue={option.text}
            onCheckedChange={() => onToggle(option.value)}
            onSelect={(event) => event.preventDefault()}
          >
            {option.content}
          </DropdownMenuCheckboxItem>
        ))}
        {options.length === 0 && <p className="px-3 py-1.5 text-sm text-muted-foreground">Nothing to choose yet</p>}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

/** The filters of a list. Several values of one widen it, several filters narrow it. */
export function IssueFilters({
  filters,
  choices,
  showProject,
  onChange,
}: {
  filters: IssueFilterValues
  choices: IssueChoices
  /** Not on the page of a project. */
  showProject: boolean
  onChange: (filters: IssueFilterValues) => void
}) {
  return (
    <div role="group" aria-label="Filters" className="flex flex-wrap items-center gap-2">
      {showProject && (
        <Filter
          label="Project"
          options={choices.projects.map((project) => ({
            value: project.key,
            text: project.name,
            content: (
              <>
                <span className="min-w-0 flex-1 truncate">{project.name}</span>
                <span className="font-mono text-xs text-muted-foreground">{project.key}</span>
              </>
            ),
          }))}
          chosen={filters.projects}
          onToggle={(key) => onChange({ ...filters, projects: toggled(filters.projects, key) })}
        />
      )}
      <Filter
        label="Status"
        options={choices.statuses.map((status) => ({
          value: status.id,
          text: status.name,
          content: <StatusLozenge status={status} />,
        }))}
        chosen={filters.statuses}
        onToggle={(id) => onChange({ ...filters, statuses: toggled(filters.statuses, id) })}
      />
      <Filter
        label="Assignee"
        options={[
          { value: UNASSIGNED, text: 'Unassigned', content: <span className="text-muted-foreground">Unassigned</span> },
          ...choices.members.map((member) => ({
            value: member.userId,
            text: member.displayName,
            content: <PersonLabel person={{ name: member.displayName, avatarUrl: member.avatarUrl }} />,
          })),
        ]}
        chosen={filters.assignees}
        onToggle={(id) => onChange({ ...filters, assignees: toggled(filters.assignees, id) })}
      />
      <Filter
        label="Priority"
        options={PRIORITIES.map((priority) => ({
          value: priority,
          text: priorityLabel(priority),
          content: <PriorityIcon priority={priority} showLabel />,
        }))}
        chosen={filters.priorities}
        onToggle={(value) => {
          const priority = PRIORITIES.find((one) => one === value)
          if (priority !== undefined) onChange({ ...filters, priorities: toggled(filters.priorities, priority) })
        }}
      />
      {isFiltered(filters) && (
        <Button variant="link" onClick={() => onChange(NO_FILTERS)}>
          Clear filters
        </Button>
      )}
    </div>
  )
}
