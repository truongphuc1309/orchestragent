import { zodResolver } from '@hookform/resolvers/zod'
import { useEffect, useState } from 'react'
import { Controller, useForm, useWatch } from 'react-hook-form'
import { Link } from 'react-router'
import { toast } from 'sonner'
import { useMe } from '@/features/auth/hooks'
import type { Workspace } from '@/features/workspace/schemas'
import { messageOf } from '@/shared/api/errors'
import { Button } from '@/shared/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/shared/ui/dialog'
import { Input } from '@/shared/ui/input'
import { Label } from '@/shared/ui/label'
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from '@/shared/ui/select'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/shared/ui/tabs'
import { Textarea } from '@/shared/ui/textarea'
import { useCreateAgent, useRemoveAgentAvatar, useRuntimes, useUpdateAgent, useUploadAgentAvatar } from '../hooks'
import {
  BYPASS_WARNING,
  DEFAULT_EFFORT_HINT,
  DEFAULT_MODEL_LABEL,
  DEFAULT_PERMISSION_HINT,
  EFFORT_OPTIONS,
  isKnownModel,
  MODEL_GROUPS,
  PERMISSION_OPTIONS,
} from '../options'
import { agentFormSchema, DEFAULT_CHOICE, type Agent, type AgentForm, type Runtime } from '../schemas'
import { AgentAvatarPicker } from './AgentAvatarPicker'
import { AgentSkills } from './AgentSkills'

interface Props {
  workspace: Workspace
  /** The agent to edit, or null to create a new one. */
  agent: Agent | null
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function AgentFormDialog({ workspace, agent, open, onOpenChange }: Props) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{agent ? 'Edit agent' : 'Create agent'}</DialogTitle>
          <DialogDescription>
            An agent is a teammate that works on issues assigned to it, on one of your computers.
          </DialogDescription>
        </DialogHeader>
        {/* The content unmounts when the dialog closes, so every opening starts from the agent as it is now. */}
        <AgentFormView workspace={workspace} agent={agent} onClose={() => onOpenChange(false)} />
      </DialogContent>
    </Dialog>
  )
}

function runtimeLabel(runtime: Pick<Runtime, 'deviceName' | 'provider' | 'status'>): string {
  return `${runtime.deviceName} · ${runtime.provider}${runtime.status === 'offline' ? ' (offline)' : ''}`
}

function AgentFormView({ workspace, agent, onClose }: { workspace: Workspace; agent: Agent | null; onClose: () => void }) {
  const me = useMe()
  const runtimes = useRuntimes(workspace.id)
  const create = useCreateAgent(workspace.id)
  const update = useUpdateAgent(workspace.id)
  const uploadAvatar = useUploadAgentAvatar(workspace.id)
  const removeAvatar = useRemoveAgentAvatar(workspace.id)
  const mutation = agent ? update : create

  // The picture of an agent that exists changes at once (like the profile photo); one chosen while creating waits
  // until the agent exists.
  const [avatarUrl, setAvatarUrl] = useState<string | null>(agent?.avatarUrl ?? null)
  const [pendingFile, setPendingFile] = useState<File | null>(null)
  const [avatarProblem, setAvatarProblem] = useState<string | null>(null)

  // A person can only point an agent at their own computers. When an admin edits somebody else's agent, its
  // current runtime stays selectable so that saving without touching it keeps it.
  const own = (runtimes.data ?? []).filter((runtime) => runtime.ownerId === me.data?.id)
  const options = [...own.map((runtime) => ({ id: runtime.id, label: runtimeLabel(runtime) }))]
  if (agent?.runtime && !options.some((option) => option.id === agent.runtime?.id)) {
    options.unshift({ id: agent.runtime.id, label: runtimeLabel(agent.runtime) })
  }
  const firstOnline = own.find((runtime) => runtime.status === 'online') ?? own[0]

  const form = useForm<AgentForm>({
    resolver: zodResolver(agentFormSchema),
    defaultValues: {
      name: agent?.name ?? '',
      instructions: agent?.instructions ?? '',
      runtimeId: agent?.runtime?.id ?? firstOnline?.id ?? '',
      model: agent?.model ?? DEFAULT_CHOICE,
      effort: agent?.effort ?? DEFAULT_CHOICE,
      permissionMode: agent?.permissionMode ?? DEFAULT_CHOICE,
    },
  })
  const nameError = form.formState.errors.name
  const instructionsError = form.formState.errors.instructions
  const runtimeError = form.formState.errors.runtimeId
  const noRuntime = runtimes.isSuccess && options.length === 0
  const effort = useWatch({ control: form.control, name: 'effort' })
  const permissionMode = useWatch({ control: form.control, name: 'permissionMode' })

  const submit = form.handleSubmit((values) => {
    const done = (saved: Agent) => {
      toast.success(`${saved.name} was ${agent ? 'saved' : 'created'}`)
      onClose()
    }
    if (agent) {
      update.mutate({ agentId: agent.id, form: values }, { onSuccess: done })
    } else {
      create.mutate(values, {
        onSuccess: async (saved) => {
          if (pendingFile !== null) {
            try {
              await uploadAvatar.mutateAsync({ agentId: saved.id, file: pendingFile })
            } catch (error) {
              toast.error(`${saved.name} was created, but its picture was not uploaded: ${messageOf(error, 'try again from Edit.')}`)
              onClose()
              return
            }
          }
          done(saved)
        },
      })
    }
  })

  // The runtime list may arrive after the form opened: choose a default then, if nothing is chosen yet.
  const defaultRuntimeId = firstOnline?.id
  useEffect(() => {
    if (!agent && defaultRuntimeId !== undefined && form.getValues('runtimeId') === '') {
      form.setValue('runtimeId', defaultRuntimeId)
    }
  }, [agent, defaultRuntimeId, form])

  const chooseAvatar = (file: File) => {
    setAvatarProblem(null)
    if (agent === null) {
      setPendingFile(file)
      return
    }
    uploadAvatar.mutate(
      { agentId: agent.id, file },
      {
        onSuccess: (saved) => {
          setAvatarUrl(saved.avatarUrl)
          toast.success('Picture updated')
        },
        onError: (error) => setAvatarProblem(messageOf(error, 'Could not upload the picture. Please try again.')),
      },
    )
  }

  const removeAvatarPicture = () => {
    setAvatarProblem(null)
    if (agent === null) {
      setPendingFile(null)
      return
    }
    removeAvatar.mutate(agent.id, {
      onSuccess: (saved) => {
        setAvatarUrl(saved.avatarUrl)
        toast.success('Picture removed')
      },
      onError: (error) => setAvatarProblem(messageOf(error, 'Could not remove the picture. Please try again.')),
    })
  }

  return (
    <Tabs defaultValue="settings">
      <TabsList>
        <TabsTrigger value="settings">Settings</TabsTrigger>
        <TabsTrigger value="skills" disabled={agent === null}>
          Skills
        </TabsTrigger>
      </TabsList>
      {agent === null && <p className="m-0 text-sm text-muted-foreground">Save the agent first, then add skills to it.</p>}

      <TabsContent value="settings">
        <form onSubmit={submit} noValidate className="flex flex-col gap-4 pt-1">
          <AgentAvatarPicker
            avatarUrl={avatarUrl}
            pendingFile={pendingFile}
            busy={uploadAvatar.isPending || removeAvatar.isPending}
            problem={avatarProblem}
            onChoose={chooseAvatar}
            onRemove={removeAvatarPicture}
            onRefuse={setAvatarProblem}
          />

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="agent-name">Name</Label>
            <Input id="agent-name" autoComplete="off" autoFocus aria-invalid={nameError !== undefined} {...form.register('name')} />
            {nameError && (
              <p role="alert" className="text-sm text-destructive">
                {nameError.message}
              </p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Controller
              control={form.control}
              name="runtimeId"
              render={({ field }) => (
                <div className="flex flex-col gap-1.5">
                  <Label>Runs on</Label>
                  <Select value={field.value === '' ? undefined : field.value} onValueChange={field.onChange}>
                    <SelectTrigger aria-label="Runtime" aria-invalid={runtimeError !== undefined} className="w-full">
                      <SelectValue placeholder="Choose a runtime" />
                    </SelectTrigger>
                    <SelectContent>
                      {options.map((option) => (
                        <SelectItem key={option.id} value={option.id}>
                          {option.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {runtimeError && (
                    <p role="alert" className="text-sm text-destructive">
                      {runtimeError.message}
                    </p>
                  )}
                </div>
              )}
            />
            <Controller
              control={form.control}
              name="model"
              render={({ field }) => (
                <div className="flex flex-col gap-1.5">
                  <Label>Model</Label>
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger aria-label="Model" className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value={DEFAULT_CHOICE}>{DEFAULT_MODEL_LABEL}</SelectItem>
                      {MODEL_GROUPS.map((group) => (
                        <SelectGroup key={group.label}>
                          <SelectLabel>{group.label}</SelectLabel>
                          {group.models.map((model) => (
                            <SelectItem key={model.value} value={model.value}>
                              {model.label}
                            </SelectItem>
                          ))}
                        </SelectGroup>
                      ))}
                      {/* A model the list does not know (set before, or by hand) stays selectable, so editing never loses it. */}
                      {agent !== null && agent.model !== null && !isKnownModel(agent.model) && (
                        <SelectItem value={agent.model}>Custom: {agent.model}</SelectItem>
                      )}
                    </SelectContent>
                  </Select>
                </div>
              )}
            />
          </div>
          {noRuntime && (
            <p role="status" className="text-sm text-muted-foreground">
              You have no runtime yet. <Link to={`/w/${workspace.slug}/runtimes`}>Connect a computer</Link> first; an agent
              runs on one of your own.
            </p>
          )}

          <div className="grid grid-cols-2 gap-3">
            <Controller
              control={form.control}
              name="effort"
              render={({ field }) => (
                <div className="flex flex-col gap-1.5">
                  <Label>Effort</Label>
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger aria-label="Effort" className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value={DEFAULT_CHOICE}>Default</SelectItem>
                      {EFFORT_OPTIONS.map((option) => (
                        <SelectItem key={option.value} value={option.value}>
                          {option.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <p className="m-0 text-sm text-muted-foreground">
                    {EFFORT_OPTIONS.find((option) => option.value === effort)?.hint ?? DEFAULT_EFFORT_HINT}
                  </p>
                </div>
              )}
            />
            <Controller
              control={form.control}
              name="permissionMode"
              render={({ field }) => (
                <div className="flex flex-col gap-1.5">
                  <Label>Permission</Label>
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger aria-label="Permission" className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value={DEFAULT_CHOICE}>Default</SelectItem>
                      {PERMISSION_OPTIONS.map((option) => (
                        <SelectItem key={option.value} value={option.value}>
                          {option.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <p className="m-0 text-sm text-muted-foreground">
                    {PERMISSION_OPTIONS.find((option) => option.value === permissionMode)?.hint ?? DEFAULT_PERMISSION_HINT}
                  </p>
                </div>
              )}
            />
          </div>
          {permissionMode === 'bypassPermissions' && (
            <p role="note" className="m-0 rounded-md border border-destructive/40 bg-destructive/5 p-2 text-sm text-destructive">
              {BYPASS_WARNING}
            </p>
          )}

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="agent-instructions">Instructions</Label>
            <Textarea
              id="agent-instructions"
              rows={8}
              aria-invalid={instructionsError !== undefined}
              placeholder="Markdown. Tell the agent how you want it to work."
              {...form.register('instructions')}
            />
            {instructionsError && (
              <p role="alert" className="text-sm text-destructive">
                {instructionsError.message}
              </p>
            )}
          </div>

          {mutation.error && (
            <p role="alert" className="text-sm text-destructive">
              {messageOf(mutation.error, 'Could not save the agent. Please try again.')}
            </p>
          )}
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={mutation.isPending || noRuntime}>
              {mutation.isPending ? 'Saving…' : agent ? 'Save' : 'Create'}
            </Button>
          </DialogFooter>
        </form>
      </TabsContent>

      {agent !== null && (
        <TabsContent value="skills" className="flex flex-col gap-3 pt-1">
          <AgentSkills workspace={workspace} agent={agent} canManage />
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={onClose}>
              Close
            </Button>
          </DialogFooter>
        </TabsContent>
      )}
    </Tabs>
  )
}
