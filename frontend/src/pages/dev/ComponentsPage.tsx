import {
  AtSign,
  Bold,
  Code,
  Copy,
  Inbox,
  Italic,
  Link2,
  List,
  ListChecks,
  ListOrdered,
  MessageSquare,
  Monitor,
  Moon,
  Paperclip,
  Pencil,
  Plus,
  Quote,
  RotateCw,
  Sun,
  SquareTerminal,
  Trash2,
  TriangleAlert,
  X,
  type LucideIcon,
} from 'lucide-react'
import { useMemo, useState, useSyncExternalStore, type ReactNode } from 'react'
import { toast } from 'sonner'
import type { Actor } from '@typings/actor'
import { ActorAvatar } from '@/shared/components/ActorAvatar'
import { ActorChip } from '@/shared/components/ActorChip'
import { ActorName } from '@/shared/components/ActorName'
import { AgentAvatar } from '@/shared/components/AgentAvatar'
import { CountBadge } from '@/shared/components/CountBadge'
import { EmptyState } from '@/shared/components/EmptyState'
import { Kbd } from '@/shared/components/Kbd'
import { Lozenge } from '@/shared/components/Lozenge'
import { Notice } from '@/shared/components/Notice'
import { PRIORITIES, type Priority } from '@constants/priority'
import { PriorityIcon } from '@/shared/components/PriorityIcon'
import { ProviderLabel } from '@/shared/components/ProviderLabel'
import { SandboxBadge } from '@/shared/components/SandboxBadge'
import { StatusDot } from '@/shared/components/StatusDot'
import type { Tone } from '@constants/tones'
import { TypingDots } from '@/shared/components/TypingDots'
import { UserAvatar } from '@/shared/components/UserAvatar'
import { Logo } from '@/shared/layouts/Logo'
import { cn } from '@/shared/lib/utils'
import { Button } from '@/shared/ui/button'
import { Checkbox } from '@/shared/ui/checkbox'
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/shared/ui/dialog'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/shared/ui/dropdown-menu'
import { Input } from '@/shared/ui/input'
import { Label } from '@/shared/ui/label'
import { RadioCard, RadioGroup } from '@/shared/ui/radio-group'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/shared/ui/select'
import { Skeleton } from '@/shared/ui/skeleton'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/shared/ui/tabs'
import { Textarea } from '@/shared/ui/textarea'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/shared/ui/tooltip'
import type { ThemeChoice } from '@/shared/theme/theme'
import { useTheme } from '@/shared/theme/useTheme'

/**
 * Development-only gallery of the shared components (route /dev/components). It mirrors page "1 Components" of the
 * Claude Design canvas, so a change to a token or a component can be checked in both themes at a glance. Sample
 * data only: nothing here talks to the server.
 */

const ANA: Actor = { kind: 'user', name: 'Ana Silva' }
const MINH: Actor = { kind: 'user', name: 'Minh Tran' }
const LENA: Actor = { kind: 'user', name: 'Lena Kowalski' }
const WRITER: Actor = { kind: 'agent', name: 'Claude Writer' }
const REVIEWER: Actor = { kind: 'agent', name: 'Codex Reviewer' }
const BUILDER: Actor = { kind: 'agent', name: 'Pi Builder' }

const COLOR_TOKENS: { name: string; className: string }[] = [
  { name: 'background', className: 'bg-background' },
  { name: 'foreground', className: 'bg-foreground' },
  { name: 'card', className: 'bg-card' },
  { name: 'popover', className: 'bg-popover' },
  { name: 'primary', className: 'bg-primary' },
  { name: 'primary-hover', className: 'bg-primary-hover' },
  { name: 'primary-pressed', className: 'bg-primary-pressed' },
  { name: 'primary-foreground', className: 'bg-primary-foreground' },
  { name: 'secondary', className: 'bg-secondary' },
  { name: 'secondary-hover', className: 'bg-secondary-hover' },
  { name: 'muted', className: 'bg-muted' },
  { name: 'muted-foreground', className: 'bg-muted-foreground' },
  { name: 'selected', className: 'bg-selected' },
  { name: 'selected-foreground', className: 'bg-selected-foreground' },
  { name: 'destructive', className: 'bg-destructive' },
  { name: 'border', className: 'bg-border' },
  { name: 'input', className: 'bg-input' },
  { name: 'ring', className: 'bg-ring' },
]

const LOZENGES: { tone: Tone; label: string; note: string }[] = [
  { tone: 'neutral', label: 'To do', note: 'neutral' },
  { tone: 'info', label: 'In progress', note: 'info' },
  { tone: 'success', label: 'Done', note: 'success' },
  { tone: 'warning', label: 'Awaiting review', note: 'warning' },
  { tone: 'danger', label: 'Failed', note: 'danger' },
  { tone: 'discovery', label: 'Agent', note: 'discovery: agents only' },
  { tone: 'orange', label: 'Orange', note: 'custom status' },
  { tone: 'teal', label: 'Teal', note: 'custom status' },
  { tone: 'pink', label: 'Pink', note: 'custom status' },
]

const THEMES: { value: ThemeChoice; label: string; icon: LucideIcon }[] = [
  { value: 'light', label: 'Light', icon: Sun },
  { value: 'dark', label: 'Dark', icon: Moon },
  { value: 'system', label: 'System', icon: Monitor },
]

export function ComponentsPage() {
  return (
    <div className="min-h-svh bg-background text-foreground">
      <header className="sticky top-0 z-10 flex h-14 items-center gap-4 border-b bg-background px-10">
        <Logo />
        <span className="text-muted-foreground">Component sheet</span>
        <span className="flex-1" />
        <ThemeSwitch />
      </header>
      <main className="grid gap-8 px-10 py-8 lg:grid-cols-2">
        <div className="flex min-w-0 flex-col gap-8">
          <ColourTokens />
          <LozengeSection />
          <PrioritySection />
          <TypeScale />
          <ButtonSection />
          <InputSection />
        </div>
        <div className="flex min-w-0 flex-col gap-8">
          <AvatarSection />
          <IssueCardSection />
          <ActivitySection />
          <CommentSection />
          <EditorSection />
          <OverlaySection />
          <DialogSection />
        </div>
      </main>
    </div>
  )
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  const id = title.toLowerCase().replace(/[^a-z0-9]+/g, '-')
  return (
    <section aria-labelledby={id} className="flex flex-col gap-3">
      <h2 id={id} className="text-base leading-5 font-semibold">
        {title}
      </h2>
      {children}
    </section>
  )
}

function ThemeSwitch() {
  const { theme, setTheme } = useTheme()
  return (
    <div role="radiogroup" aria-label="Theme" className="inline-flex overflow-hidden rounded-sm border border-input">
      {THEMES.map(({ value, label, icon: Icon }) => (
        <button
          key={value}
          type="button"
          role="radio"
          aria-checked={theme === value}
          onClick={() => setTheme(value)}
          className={cn(
            'inline-flex h-[30px] items-center gap-1.5 border-r border-border bg-background px-3 last:border-r-0 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring',
            theme === value && 'bg-selected font-semibold text-selected-foreground',
          )}
        >
          <Icon className="size-4" aria-hidden="true" />
          {label}
        </button>
      ))}
    </div>
  )
}

/** The class list of <html>: it changes when the theme provider switches `dark`. */
function subscribeToRootClass(onChange: () => void) {
  const observer = new MutationObserver(onChange)
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] })
  return () => observer.disconnect()
}

function ColourTokens() {
  const rootClass = useSyncExternalStore(subscribeToRootClass, () => document.documentElement.className)
  // Read the live token values after the theme class has changed, so the sheet shows the colours in use.
  const values = useMemo<Record<string, string>>(() => {
    void rootClass
    const style = getComputedStyle(document.documentElement)
    return Object.fromEntries(COLOR_TOKENS.map(({ name }) => [name, style.getPropertyValue(`--${name}`).trim()]))
  }, [rootClass])
  return (
    <Section title="Colour tokens">
      <div className="grid grid-cols-2 gap-x-4 gap-y-2.5">
        {COLOR_TOKENS.map(({ name, className }) => (
          <div key={name} className="flex items-center gap-2">
            <span className={cn('size-8 shrink-0 rounded-sm border', className)} />
            <div className="flex min-w-0 flex-col">
              <span className="truncate text-xs font-semibold">{name}</span>
              <span className="font-mono text-xs text-muted-foreground">{values[name] || `--${name}`}</span>
            </div>
          </div>
        ))}
      </div>
    </Section>
  )
}

function LozengeSection() {
  return (
    <Section title="Lozenges">
      <div className="grid grid-cols-3 gap-3">
        {LOZENGES.map(({ tone, label, note }) => (
          <div key={tone} className="flex flex-col items-start gap-1">
            <Lozenge tone={tone}>{label}</Lozenge>
            <span className="text-xs text-muted-foreground">{note}</span>
          </div>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-4 text-xs">
        <span className="inline-flex items-center gap-2">
          <StatusDot tone="neutral" />
          To do
        </span>
        <span className="inline-flex items-center gap-2">
          <StatusDot tone="info" />
          In Progress
        </span>
        <span className="inline-flex items-center gap-2">
          <StatusDot tone="pink" />
          Code review
        </span>
        <span className="inline-flex items-center gap-2">
          <StatusDot tone="success" />
          Done
        </span>
        <span className="text-muted-foreground">Status dots</span>
      </div>
    </Section>
  )
}

function PrioritySection() {
  return (
    <Section title="Priority icons">
      <div className="flex flex-wrap gap-4">
        {PRIORITIES.map((priority) => (
          <PriorityIcon key={priority} priority={priority} showLabel />
        ))}
      </div>
    </Section>
  )
}

function TypeScale() {
  return (
    <Section title="Type scale">
      <div className="flex flex-col gap-2">
        <div className="text-2xl leading-7 font-semibold">Page title 24 / 28</div>
        <div className="text-xl leading-6 font-semibold">Dialog title 20 / 24</div>
        <div className="text-base leading-5 font-semibold">Section title 16 / 20</div>
        <div>Body text 14 / 20: the system UI stack keeps the app fast and native.</div>
        <div className="text-xs text-muted-foreground">Small text 12 / 16 for labels and meta</div>
        <div className="font-mono text-xs">monospace: orchestragent doctor --verbose</div>
      </div>
    </Section>
  )
}

function ButtonSection() {
  return (
    <Section title="Buttons">
      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="primary">Primary</Button>
          <Button>Default</Button>
          <Button variant="subtle">Subtle</Button>
          <Button variant="danger">
            <Trash2 aria-hidden="true" />
            Danger
          </Button>
          <Button variant="link">Link</Button>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="primary" disabled>
            Disabled
          </Button>
          <Button disabled>Disabled</Button>
          <Button variant="primary" loading>
            Saving
          </Button>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="primary" size="sm">
            Small 24
          </Button>
          <Button size="sm">
            <Plus aria-hidden="true" />
            Small
          </Button>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button size="icon" aria-label="Copy link">
                <Copy aria-hidden="true" />
              </Button>
            </TooltipTrigger>
            <TooltipContent>Copy link</TooltipContent>
          </Tooltip>
          <Button variant="subtle" size="icon" aria-label="Edit">
            <Pencil aria-hidden="true" />
          </Button>
          <Button variant="subtle" size="icon-sm" aria-label="Close">
            <X aria-hidden="true" />
          </Button>
          <span className="text-xs text-muted-foreground">Hover the copy button for the tooltip</span>
        </div>
      </div>
    </Section>
  )
}

function InputSection() {
  const [status, setStatus] = useState('in-progress')
  const [priority, setPriority] = useState<Priority>('high')
  const [level, setLevel] = useState('workspace_write')
  return (
    <Section title="Inputs">
      <div className="flex flex-col gap-3">
        <div className="flex flex-col gap-1">
          <Label htmlFor="cs-default">Default</Label>
          <Input id="cs-default" placeholder="Issue title" />
        </div>
        <div className="flex flex-col gap-1">
          <Label htmlFor="cs-error">Error</Label>
          <Input id="cs-error" defaultValue="WEB" aria-invalid="true" aria-describedby="cs-error-text" />
          <span id="cs-error-text" className="text-xs text-destructive">
            Key must be 2 to 10 capital letters.
          </span>
        </div>
        <div className="flex flex-col gap-1">
          <Label htmlFor="cs-disabled">Disabled</Label>
          <Input id="cs-disabled" defaultValue="minh-workstation" disabled />
        </div>
        <div className="flex flex-col gap-1">
          <Label htmlFor="cs-large">Large 40 (sign-in form)</Label>
          <Input id="cs-large" fieldSize="lg" placeholder="you@example.com" />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div className="flex flex-col gap-1">
            <Label htmlFor="cs-select">Select</Label>
            <Select value={status} onValueChange={setStatus}>
              <SelectTrigger id="cs-select">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="to-do">
                  <StatusDot tone="neutral" />
                  To do
                </SelectItem>
                <SelectItem value="in-progress">
                  <StatusDot tone="info" />
                  In Progress
                </SelectItem>
                <SelectItem value="done">
                  <StatusDot tone="success" />
                  Done
                </SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="flex flex-col gap-1">
            <Label htmlFor="cs-compact">Compact 24</Label>
            <Select value={priority} onValueChange={(value) => setPriority(PRIORITIES.find((p) => p === value) ?? 'none')}>
              <SelectTrigger id="cs-compact" size="sm">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {PRIORITIES.map((p) => (
                  <SelectItem key={p} value={p}>
                    <PriorityIcon priority={p} showLabel />
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
        <div className="flex flex-col gap-1">
          <Label htmlFor="cs-textarea">Textarea</Label>
          <Textarea id="cs-textarea" rows={3} placeholder="Instructions for the agent..." />
        </div>
        <div className="flex items-center gap-2">
          <Checkbox id="cs-check" defaultChecked />
          <Label htmlFor="cs-check" className="text-sm font-normal text-foreground">
            Notify me when an agent finishes
          </Label>
        </div>
        <div className="flex flex-col gap-1">
          <span className="text-xs font-semibold text-muted-foreground">Radio cards</span>
          <RadioGroup value={level} onValueChange={setLevel} aria-label="Permission level" className="flex gap-3">
            <RadioCard value="read_only" title="Read only" description="Reads files, changes nothing." />
            <RadioCard value="workspace_write" title="Workspace write" description="Edits files in the task folder." />
            <RadioCard value="full_access" title="Full access" description="Not allowed on this computer." disabled />
          </RadioGroup>
        </div>
      </div>
    </Section>
  )
}

function AvatarSection() {
  const sizes = [16, 24, 32, 48] as const
  return (
    <Section title="Avatars, actors, providers">
      <div className="flex flex-wrap items-end gap-4">
        {sizes.map((size) => (
          <Labelled key={`u${size}`} label={String(size)}>
            <UserAvatar name="Ana Silva" size={size} />
          </Labelled>
        ))}
        <span className="w-3" />
        {sizes.map((size) => (
          <Labelled key={`a${size}`} label={String(size)}>
            <AgentAvatar name="Claude Writer" size={size} />
          </Labelled>
        ))}
        <Labelled label="running">
          <AgentAvatar name="Claude Writer" size={32} running />
        </Labelled>
        <Labelled label="96 + badge">
          <AgentAvatar name="Claude Writer" size={96} badge="C" />
        </Labelled>
      </div>
      <div className="flex flex-wrap items-center gap-4">
        <ActorName actor={ANA} />
        <ActorName actor={WRITER} />
        <ActorChip actor={MINH} />
        <ActorChip actor={REVIEWER} />
      </div>
      <div className="flex flex-wrap items-center gap-4">
        <ProviderLabel name="Claude Code" icon="sparkles" />
        <ProviderLabel name="Codex" icon="terminal" />
        <ProviderLabel name="Pi" icon="pi" />
        <ProviderLabel name="Unknown CLI" />
        <SandboxBadge driver="bwrap" />
        <SandboxBadge driver={null} />
      </div>
      <div className="flex flex-wrap items-center gap-4 text-xs text-muted-foreground">
        <span className="inline-flex items-center gap-2 text-sm text-foreground">
          Inbox <CountBadge count={3} label="unread" />
        </span>
        <span className="inline-flex items-center gap-2 text-sm text-foreground">
          Lots <CountBadge count={240} label="unread" />
        </span>
        <span>
          <Kbd>Ctrl</Kbd> + <Kbd>Enter</Kbd> to send
        </span>
      </div>
    </Section>
  )
}

function Labelled({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-1">
      {children}
      <span className="text-xs text-muted-foreground">{label}</span>
    </div>
  )
}

/** Example only: the real issue card belongs to features/issue (it knows issues, statuses and editing). */
function ExampleIssueCard({
  issueKey,
  project,
  title,
  priority,
  assignee,
  running,
  attention,
  attachments,
  comments,
  hovered,
}: {
  issueKey: string
  project: string
  title: string
  priority: Priority
  assignee: Actor
  running?: boolean
  attention?: 'review' | 'failed'
  attachments?: number
  comments?: number
  hovered?: boolean
}) {
  return (
    <article
      className={cn(
        'flex flex-col gap-2 rounded-md border bg-card p-2 transition-shadow hover:shadow-raised',
        hovered && 'shadow-raised',
      )}
    >
      <div className="flex items-center gap-2 text-xs">
        <span className="font-mono text-muted-foreground">{issueKey}</span>
        <span className="flex-1" />
        <span className="truncate text-muted-foreground">{project}</span>
      </div>
      <h3 className="line-clamp-2 font-medium">{title}</h3>
      <div className="flex flex-wrap items-center gap-2">
        <PriorityIcon priority={priority} />
        {attention === 'review' && <Lozenge tone="warning">Awaiting review</Lozenge>}
        {attention === 'failed' && (
          <Lozenge tone="danger">
            <TriangleAlert aria-hidden="true" />
            Agent failed
          </Lozenge>
        )}
        {attachments ? (
          <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
            <Paperclip className="size-3.5" aria-hidden="true" />
            {attachments}
            <span className="sr-only">attachments</span>
          </span>
        ) : null}
        {comments ? (
          <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
            <MessageSquare className="size-3.5" aria-hidden="true" />
            {comments}
            <span className="sr-only">comments</span>
          </span>
        ) : null}
        <span className="flex-1" />
        <ActorAvatar actor={assignee} size={24} running={running} />
      </div>
    </article>
  )
}

function IssueCardSection() {
  return (
    <Section title="Issue cards (default, running agent, hover, attention)">
      <div className="flex flex-col gap-2 rounded-md border bg-muted p-2">
        <ExampleIssueCard
          issueKey="WEB-12"
          project="Website"
          title="Add dark mode toggle to settings"
          priority="high"
          assignee={WRITER}
          running
          attachments={1}
          comments={3}
        />
        <ExampleIssueCard
          issueKey="API-7"
          project="Public API"
          title="Rate limit the public search endpoint"
          priority="high"
          assignee={REVIEWER}
          attention="review"
          comments={5}
          hovered
        />
        <ExampleIssueCard
          issueKey="WEB-15"
          project="Website"
          title="Fix broken image on pricing page"
          priority="medium"
          assignee={BUILDER}
          attention="failed"
          comments={2}
        />
        <ExampleIssueCard
          issueKey="OPS-3"
          project="Operations"
          title="Rotate staging database credentials"
          priority="urgent"
          assignee={ANA}
        />
      </div>
    </Section>
  )
}

/** Example only: the real activity bubble belongs to features/run. */
function ActivitySection() {
  return (
    <Section title="Agent activity bubbles (waiting, running, failed)">
      <div className="flex flex-col gap-2">
        <div className="flex items-center gap-3 rounded-md border border-warning bg-warning-subtle/40 p-3">
          <AgentAvatar name={REVIEWER.name} size={32} />
          <StatusDot tone="warning" />
          <div className="min-w-0 flex-1">
            <div className="font-semibold">Codex Reviewer is waiting for a computer</div>
            <div className="text-xs text-muted-foreground">minh-workstation is offline. The run starts when it comes back.</div>
          </div>
          <Button size="sm">Cancel</Button>
        </div>
        <div className="flex items-center gap-3 rounded-md border border-agent bg-discovery-subtle/35 p-3">
          <AgentAvatar name={WRITER.name} size={32} running />
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <div className="flex items-center gap-2">
              <span className="font-semibold">Claude Writer is working</span>
              <TypingDots label="Claude Writer is working" />
              <span className="text-xs text-muted-foreground">2 min 08 s</span>
            </div>
            <div className="flex items-center gap-1 truncate font-mono text-xs text-muted-foreground">
              <SquareTerminal className="size-3 shrink-0" aria-hidden="true" />
              Running tests: npm test
            </div>
          </div>
          <Button size="sm">View log</Button>
          <Button size="sm">Cancel</Button>
        </div>
        <div className="flex items-center gap-3 rounded-md border border-danger bg-danger-subtle/45 p-3">
          <AgentAvatar name={BUILDER.name} size={32} />
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <span className="inline-flex items-center gap-1 font-semibold text-danger">
              <TriangleAlert className="size-4" aria-hidden="true" />
              Pi Builder could not finish this run
            </span>
            <span className="font-mono text-xs text-danger">
              Lost connection to ana-macbook while running "npm run build" (exit 137).
            </span>
          </div>
          <Button size="sm">View log</Button>
          <Button size="sm" variant="primary">
            <RotateCw aria-hidden="true" />
            Retry
          </Button>
        </div>
      </div>
    </Section>
  )
}

/** Example only: real comments (markdown, run footer) belong to features/issue and features/run. */
function CommentSection() {
  return (
    <Section title="Comments (person and agent)">
      <div className="flex flex-col gap-4">
        <article className="flex gap-3">
          <ActorAvatar actor={ANA} size={32} />
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <div className="flex items-center gap-2">
              <span className="font-semibold">Ana Silva</span>
              <span className="text-xs text-muted-foreground">3 days ago</span>
            </div>
            <p>Please keep the toggle next to the language picker.</p>
          </div>
        </article>
        <article className="flex gap-3">
          <ActorAvatar actor={WRITER} size={32} />
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <div className="flex items-center gap-2">
              <span className="font-semibold">Claude Writer</span>
              <Lozenge tone="discovery">Agent</Lozenge>
              <span className="text-xs text-muted-foreground">3 days ago</span>
            </div>
            <div className="flex flex-col gap-2 border-l-2 border-agent pl-3">
              <p>
                I added a <strong>theme toggle</strong> to the settings page and stored the choice in{' '}
                <code className="rounded-sm bg-secondary px-1 font-mono text-xs">localStorage</code>.
              </p>
              <pre className="relative overflow-x-auto rounded-md border bg-muted px-3 py-2 font-mono text-xs leading-[18px]">
                {'npm test -- ThemeToggle\n  PASS  src/settings/ThemeToggle.test.tsx (3 tests)'}
              </pre>
            </div>
            <div className="flex flex-wrap items-center gap-2 pl-3.5 text-xs text-muted-foreground">
              Run 1 · 4 min 12 s · 18.2k tokens · $0.08 · <ProviderLabel name="Claude Code" icon="sparkles" /> · Opus 5.5 ·
              <Button variant="link" size="sm">
                View log
              </Button>
            </div>
          </div>
        </article>
      </div>
    </Section>
  )
}

const TOOLBAR: { label: string; icon: LucideIcon }[][] = [
  [
    { label: 'Bold', icon: Bold },
    { label: 'Italic', icon: Italic },
    { label: 'Code', icon: Code },
    { label: 'Link', icon: Link2 },
    { label: 'Quote', icon: Quote },
  ],
  [
    { label: 'Bulleted list', icon: List },
    { label: 'Numbered list', icon: ListOrdered },
    { label: 'Task list', icon: ListChecks },
  ],
  [
    { label: 'Attach files', icon: Paperclip },
    { label: 'Mention', icon: AtSign },
  ],
]

/** Look only: the real MarkdownEditor (formatting, preview, mentions) is built with the comments step. */
function EditorSection() {
  return (
    <Section title="Markdown editor">
      <Tabs defaultValue="write" className="gap-0 rounded-sm border border-input bg-background">
        <div className="flex items-center gap-0.5 border-b px-2 py-1">
          <TabsList className="mr-3 gap-3 border-b-0">
            <TabsTrigger value="write" className="py-0.5">
              Write
            </TabsTrigger>
            <TabsTrigger value="preview" className="py-0.5">
              Preview
            </TabsTrigger>
          </TabsList>
          {TOOLBAR.map((group, index) => (
            <span key={group[0]?.label} className="flex items-center gap-0.5">
              {index > 0 && <span aria-hidden="true" className="mx-1 h-4 w-px bg-border" />}
              {group.map(({ label, icon: Icon }) => (
                <Button key={label} variant="subtle" size="icon-sm" aria-label={label} title={label}>
                  <Icon aria-hidden="true" />
                </Button>
              ))}
            </span>
          ))}
        </div>
        <TabsContent value="write">
          <Textarea
            aria-label="Comment"
            rows={4}
            className="border-0 focus-visible:ring-0"
            placeholder="Write a comment... use @ to mention"
          />
        </TabsContent>
        <TabsContent value="preview" className="min-h-[84px] p-2 text-muted-foreground">
          Nothing to preview
        </TabsContent>
      </Tabs>
      <div className="flex items-center gap-2">
        <span className="text-xs text-muted-foreground">Your comment wakes Claude Writer.</span>
        <span className="flex-1" />
        <span className="text-xs text-muted-foreground">
          <Kbd>Ctrl</Kbd> + <Kbd>Enter</Kbd> to send
        </span>
        <Button variant="primary">Comment</Button>
      </div>
    </Section>
  )
}

function OverlaySection() {
  return (
    <Section title="Overlays and feedback">
      <div className="flex flex-wrap items-start gap-6">
        <div className="flex w-[300px] flex-col gap-4">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button className="self-start">Assign to...</Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent className="w-[260px]">
              <DropdownMenuLabel>People</DropdownMenuLabel>
              <DropdownMenuItem>
                <ActorAvatar actor={MINH} size={20} />
                Minh Tran
              </DropdownMenuItem>
              <DropdownMenuItem>
                <ActorAvatar actor={LENA} size={20} />
                Lena Kowalski
              </DropdownMenuItem>
              <DropdownMenuLabel>Agents</DropdownMenuLabel>
              <DropdownMenuItem>
                <ActorAvatar actor={WRITER} size={20} />
                <span className="flex-1">Claude Writer</span>
                <ProviderLabel name="Claude Code" icon="sparkles" />
              </DropdownMenuItem>
              <DropdownMenuItem disabled>
                <ActorAvatar actor={BUILDER} size={20} />
                <span className="flex-1">Pi Builder</span>
                <Lozenge tone="danger">Offline</Lozenge>
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem variant="destructive">
                <Trash2 aria-hidden="true" />
                Unassign
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          <Tabs defaultValue="settings">
            <TabsList>
              <TabsTrigger value="settings">Settings</TabsTrigger>
              <TabsTrigger value="skills">Skills</TabsTrigger>
            </TabsList>
          </Tabs>
          <Button className="self-start" onClick={() => toast.success('Issue WEB-12 created')}>
            Show a toast
          </Button>
        </div>
        <div className="flex w-[300px] flex-col gap-4">
          <Notice
            tone="danger"
            action={
              <Button size="sm" className="bg-background/60">
                Try again
              </Button>
            }
          >
            Could not load issues.
          </Notice>
          <Notice tone="warning">This computer runs agents without a sandbox.</Notice>
          <div className="flex flex-col gap-2">
            <Skeleton className="h-4 w-3/5" />
            <Skeleton className="h-14" />
            <Skeleton className="h-14" />
          </div>
          <EmptyState
            icon={Inbox}
            title="No issues yet"
            action={
              <Button variant="primary">
                <Plus aria-hidden="true" />
                Create issue
              </Button>
            }
          />
        </div>
      </div>
    </Section>
  )
}

function DialogSection() {
  const sizes = [
    { size: 'default', label: 'Dialog 480' },
    { size: 'md', label: 'Agent form 640' },
    { size: 'lg', label: 'Log viewer 960' },
  ] as const
  return (
    <Section title="Dialog sizes">
      <div className="flex flex-wrap gap-2">
        {sizes.map(({ size, label }) => (
          <Dialog key={size}>
            <DialogTrigger asChild>
              <Button>{label}</Button>
            </DialogTrigger>
            <DialogContent size={size}>
              <DialogHeader>
                <DialogTitle>{label}</DialogTitle>
                <DialogDescription>Scrim, popover surface, overlay shadow, 4 px radius.</DialogDescription>
              </DialogHeader>
              <DialogBody>
                <div className="flex flex-col gap-1">
                  <Label htmlFor={`dlg-${size}`}>Name</Label>
                  <Input id={`dlg-${size}`} placeholder="Claude Writer" />
                </div>
              </DialogBody>
              <DialogFooter>
                <Button variant="subtle">Cancel</Button>
                <Button variant="primary">Save</Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        ))}
      </div>
    </Section>
  )
}
