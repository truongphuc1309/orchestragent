import type { Effort, PermissionMode } from './schemas'

export interface ModelOption {
  /** The model ID or alias the tool is asked for. */
  value: string
  label: string
}

export interface ModelGroup {
  label: string
  models: readonly ModelOption[]
}

/**
 * The Claude models an agent can use. Add a model here and it shows up in the agent form. The server stores any
 * text (the tool decides what it accepts), so an agent whose model is not listed keeps it: the form offers it as
 * a custom choice.
 */
export const MODEL_GROUPS: readonly ModelGroup[] = [
  {
    label: 'Specific versions',
    models: [
      { value: 'claude-fable-5-2', label: 'Fable 5.2' },
      { value: 'claude-opus-5-5', label: 'Opus 5.5' },
      { value: 'claude-sonnet-5-5', label: 'Sonnet 5.5' },
      { value: 'claude-haiku-5-5', label: 'Haiku 5.5' },
    ],
  },
  {
    label: 'Always the latest',
    models: [
      { value: 'fable', label: 'Fable (latest)' },
      { value: 'opus', label: 'Opus (latest)' },
      { value: 'sonnet', label: 'Sonnet (latest)' },
      { value: 'haiku', label: 'Haiku (latest)' },
    ],
  },
]

export const DEFAULT_MODEL_LABEL = "Default (the tool's choice)"

export function isKnownModel(value: string): boolean {
  return MODEL_GROUPS.some((group) => group.models.some((model) => model.value === value))
}

export interface ChoiceOption<T extends string> {
  value: T
  label: string
  hint: string
}

export const EFFORT_OPTIONS: readonly ChoiceOption<Effort>[] = [
  { value: 'low', label: 'Low', hint: 'Fastest and cheapest, for simple work.' },
  { value: 'medium', label: 'Medium', hint: 'A balance of speed and care.' },
  { value: 'high', label: 'High', hint: 'Thinks longer before it answers.' },
  { value: 'xhigh', label: 'Extra high', hint: 'For hard problems; slower and costlier.' },
  { value: 'max', label: 'Max', hint: 'The most thinking the model can do; the slowest and costliest.' },
]
export const DEFAULT_EFFORT_HINT = "The tool's own default."

export const PERMISSION_OPTIONS: readonly ChoiceOption<PermissionMode>[] = [
  { value: 'plan', label: 'Plan', hint: 'Reads and plans only; it changes nothing.' },
  { value: 'acceptEdits', label: 'Accept edits', hint: 'Edits files in the task folder; commands need to be allowed in the daemon settings.' },
  { value: 'auto', label: 'Auto', hint: 'The tool decides which actions are safe to run without asking.' },
  { value: 'dontAsk', label: "Don't ask", hint: 'Only what is already allowed in the daemon settings; everything else is refused.' },
  {
    value: 'bypassPermissions',
    label: 'Bypass permissions',
    hint: 'May run any command and change any file without asking.',
  },
]
export const DEFAULT_PERMISSION_HINT = "The computer's own setting (Accept edits unless its owner changed it)."
export const BYPASS_WARNING =
  "Warning: this agent may run any command on the computer without asking. The computer's owner must also allow it in the daemon settings, or the run fails."
