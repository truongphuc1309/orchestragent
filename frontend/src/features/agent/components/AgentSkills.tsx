import { Plus } from 'lucide-react'
import { useRef, useState, type ChangeEvent } from 'react'
import { toast } from 'sonner'
import type { Workspace } from '@/features/workspace/schemas'
import { messageOf } from '@/shared/api/errors'
import { formatDate } from '@/shared/lib/format'
import { ConfirmDialog } from '@/shared/layout/ConfirmDialog'
import { Button } from '@/shared/ui/button'
import { Skeleton } from '@/shared/ui/skeleton'
import { Textarea } from '@/shared/ui/textarea'
import { useDeleteSkill, useSaveSkill, useSkills } from '../hooks'
import type { Agent, Skill } from '../schemas'
import { MAX_SKILLS, parseSkill, readText, SKILL_TEMPLATE, skillFileProblem } from '../skills'

interface Props {
  workspace: Workspace
  agent: Agent
  /** Whether the signed-in person may add, edit and delete skills; otherwise the list is read-only. */
  canManage: boolean
}

/** The skills of an agent: SKILL.md files it can use, written here or uploaded. */
export function AgentSkills({ workspace, agent, canManage }: Props) {
  const skills = useSkills(workspace.id, agent.id)
  const remove = useDeleteSkill(workspace.id, agent.id)
  // `null` while the list shows; a new skill is `{ skill: null }`.
  const [editing, setEditing] = useState<{ skill: Skill | null } | null>(null)
  const [deleting, setDeleting] = useState<Skill | null>(null)

  if (editing !== null) {
    return (
      <SkillEditor
        key={editing.skill?.id ?? 'new'}
        workspace={workspace}
        agent={agent}
        skill={editing.skill}
        onDone={() => setEditing(null)}
      />
    )
  }

  const confirmDelete = () => {
    if (deleting === null) {
      return
    }
    const target = deleting
    remove.mutate(target.id, {
      onSuccess: () => {
        setDeleting(null)
        toast.success(`Skill ${target.name} was deleted`)
      },
      onError: (error) => {
        setDeleting(null)
        toast.error(messageOf(error, 'Could not delete the skill.'))
      },
    })
  }

  const atLimit = (skills.data?.length ?? 0) >= MAX_SKILLS

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-start gap-3">
        <p className="m-0 flex-1 text-sm text-muted-foreground">
          A skill is a SKILL.md file: a name, a description and the steps the agent follows when the skill fits the task.
          Every run of {agent.name} gets its skills.
        </p>
        {canManage && (
          <Button type="button" disabled={atLimit} onClick={() => setEditing({ skill: null })}>
            <Plus />
            Add skill
          </Button>
        )}
      </div>
      {atLimit && canManage && <p className="m-0 text-sm text-muted-foreground">An agent can have at most {MAX_SKILLS} skills.</p>}

      {skills.isPending ? (
        <div className="flex flex-col gap-2" aria-busy="true">
          <Skeleton className="h-14 w-full" />
          <Skeleton className="h-14 w-full" />
          <span className="sr-only">Loading skills…</span>
        </div>
      ) : skills.isError ? (
        <div role="alert" className="flex items-center gap-3 text-sm text-destructive">
          Could not load the skills.
          <Button type="button" variant="secondary" size="sm" onClick={() => void skills.refetch()}>
            Try again
          </Button>
        </div>
      ) : skills.data.length === 0 ? (
        <p className="m-0 rounded-md border border-dashed p-4 text-center text-muted-foreground">
          {canManage ? 'No skills yet. Add the first one.' : 'This agent has no skills.'}
        </p>
      ) : (
        <ul aria-label="Skills" className="m-0 flex flex-col gap-2 p-0">
          {skills.data.map((skill) => (
            <li key={skill.id} className="flex items-start gap-3 rounded-md border bg-card p-3">
              <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                <h3 className="m-0 font-mono text-sm font-semibold">{skill.name}</h3>
                <p className="m-0 line-clamp-2 text-sm text-muted-foreground">{skill.description}</p>
                <p className="m-0 text-xs text-muted-foreground">Updated {formatDate(skill.updatedAt)}</p>
              </div>
              {canManage && (
                <div className="flex shrink-0 gap-2">
                  <Button type="button" variant="secondary" aria-label={`Edit skill ${skill.name}`} onClick={() => setEditing({ skill })}>
                    Edit
                  </Button>
                  <Button type="button" variant="ghost" aria-label={`Delete skill ${skill.name}`} onClick={() => setDeleting(skill)}>
                    Delete
                  </Button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}

      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(open) => !open && setDeleting(null)}
        title={`Delete the skill ${deleting?.name ?? ''}?`}
        description={`${agent.name} will not have it in its next run. This cannot be undone.`}
        confirmLabel="Delete"
        destructive
        pending={remove.isPending}
        onConfirm={confirmDelete}
      />
    </div>
  )
}

/** Writes one skill: the whole SKILL.md in a text box, typed or read from a file. */
function SkillEditor({
  workspace,
  agent,
  skill,
  onDone,
}: {
  workspace: Workspace
  agent: Agent
  skill: Skill | null
  onDone: () => void
}) {
  const save = useSaveSkill(workspace.id, agent.id)
  const input = useRef<HTMLInputElement>(null)
  const [text, setText] = useState(skill?.content ?? SKILL_TEMPLATE)
  // The reasons are shown as errors only once the person tried to save (or chose a bad file).
  const [attempted, setAttempted] = useState(false)
  const [fileProblem, setFileProblem] = useState<string | null>(null)
  const parsed = parseSkill(text)

  const edit = (next: string) => {
    setText(next)
    if (save.error) {
      save.reset()
    }
  }

  const onFileChosen = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    // Cleared, so choosing the same file again is a change too.
    event.target.value = ''
    if (file === undefined) {
      return
    }
    const problem = skillFileProblem(file)
    setFileProblem(problem)
    if (problem !== null) {
      return
    }
    readText(file).then(
      (content) => {
        edit(content)
        setAttempted(true)
      },
      () => setFileProblem('Could not read the file.'),
    )
  }

  const submit = (event: { preventDefault: () => void }) => {
    event.preventDefault()
    setAttempted(true)
    if (!parsed.ok) {
      return
    }
    save.mutate(
      { skillId: skill?.id ?? null, content: text },
      {
        onSuccess: (saved) => {
          toast.success(`Skill ${saved.name} was ${skill === null ? 'added' : 'saved'}`)
          onDone()
        },
      },
    )
  }

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-3" aria-label={skill === null ? 'New skill' : `Skill ${skill.name}`}>
      <div className="flex items-center gap-2">
        <h3 className="m-0 flex-1 text-base font-semibold">{skill === null ? 'New skill' : `Edit ${skill.name}`}</h3>
        <Button type="button" variant="outline" onClick={() => input.current?.click()}>
          Upload .md file
        </Button>
        <input
          ref={input}
          type="file"
          accept=".md,text/markdown"
          aria-label="Skill file"
          tabIndex={-1}
          className="sr-only"
          onChange={onFileChosen}
        />
      </div>
      <Textarea
        aria-label="Skill content"
        aria-describedby="skill-check"
        aria-invalid={attempted && !parsed.ok}
        rows={14}
        spellCheck={false}
        className="font-mono text-sm"
        value={text}
        onChange={(event) => edit(event.target.value)}
      />
      <p
        id="skill-check"
        role={attempted && !parsed.ok ? 'alert' : undefined}
        className={attempted && !parsed.ok ? 'm-0 text-sm text-destructive' : 'm-0 text-sm text-muted-foreground'}
      >
        {parsed.ok ? `Name: ${parsed.name}. Description: ${parsed.description}` : parsed.problem}
      </p>
      {fileProblem !== null && (
        <p role="alert" className="m-0 text-sm text-destructive">
          {fileProblem}
        </p>
      )}
      {save.error && (
        <p role="alert" className="m-0 text-sm text-destructive">
          {messageOf(save.error, 'Could not save the skill. Please try again.')}
        </p>
      )}
      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" disabled={save.isPending}>
          {save.isPending ? 'Saving…' : skill === null ? 'Add skill' : 'Save skill'}
        </Button>
      </div>
    </form>
  )
}
