# Orchestragent v2: UI specification (brief for design)

This document describes the web app's interface so that a designer (or a design tool) can produce screens and a
component set. The product requirements are in `docs/PRD.md`. All interface text is English.

## 0. Design source (read first)

The screens and the component set are drawn in a **Claude Design canvas**:

- **Link:** https://claude.ai/artifact/19Jc2mzgZyW1gwK7ZynMMM
- **Name:** "Orchestragent v2 - UI Design" (canvas slug `0128cc8a-fc91-4623-8806-fa15ac844a74`). The artifact is
  private: it opens only for the owner's claude.ai account, or for an agent that has the `claude-artifacts` MCP tools
  (`read_artifact`, `list_files`, `read_file`, `list_assets`, `read_asset`; the stylesheet with every token value
  is an asset of the canvas).
- **Pages:** 1 Components · 2 Issue detail · 3 My Issues · 4 Agent form · 5 Run log and machines · 6 Sign in, Inbox,
  Usage · 7 Settings, Agents, Projects · 8 Interactive prototype · 9 Profile · 10 Onboarding (and invitation pages,
  invitation email) · 11 App shell and members (switcher, account menu, collapsed sidebar, phone, loading, workspace
  not found, every Members state and confirmation).
- **Not on the canvas yet (2026-12-13, OpenSpec change `google-sign-in`):** the Google sign-in screen (6.1), the
  device approval page (6.16) and the connected-machines part of the Machines page (6.11). The canvas still shows
  the old email-code sign-in, and the Machines page still mentions a token; this document wins on behaviour until the
  canvas is updated.

What wins where:

- **Look** (colours, type, spacing, shapes, component appearance, screen layout): the canvas. When this document and
  the canvas disagree on looks, follow the canvas and update this document.
- **Behaviour and content** (what a screen shows, states, interaction rules, wording): this document and
  `docs/PRD.md`. A screen of the canvas that contradicts a business rule of the PRD is a question for the human.
- **Code copy:** tokens live in `frontend/src/index.css`, shared components in `frontend/src/shared/ui` and
  `frontend/src/shared/components`. In development, `/dev/components` shows them next to each other like page
  "1 Components", in both themes. Keep canvas, this document and `index.css` in step.

## 1. Product in one paragraph

Orchestragent is an issue tracker where **people and AI agents work on the same issues**. A user assigns an issue to
an agent (built on Claude Code, Codex or Pi). A small program on the user's machine (the "daemon") picks up the
work, runs the agent inside a sandbox, and streams what the agent is doing back to the web app. When the agent
finishes, its answer appears as a comment. People reply with comments, the agent continues, and a person moves the
issue to Done. The interface must make it obvious, at every moment, **who is doing what: a person or an agent, and
whether an agent is working, waiting, finished or failed.**

Users: developers and small teams (2 to 20 people). Desktop first (1280 to 1920 px wide); usable down to 768 px;
phones are not a target for v2.0, but nothing should break below 768 px.

## 2. Design direction

- **Dense, calm, work-tool look**, in the family of classic enterprise issue trackers: white surfaces, thin grey
  borders, one strong teal for actions, small radii, little shadow, compact rows. Information density matters more
  than whitespace.
- **Agents have their own colour: violet ("discovery").** Anything that is an agent (avatar ring, name chip, assignee,
  "running" bubble, agent comment marker) uses the violet tone, so a page can be scanned for agent activity at a
  glance. People never use violet.
- Do **not** copy the branding of any existing product: no third-party logos, product names, proprietary fonts or
  icon sets. Icons come from **Lucide** (lucide-react). Agent providers (Claude Code, Codex, Pi) are shown as **text
  labels with a generic icon** (for example `Bot`, `Terminal`, `Sparkles`), never with their vendors' logos.
- Light and dark themes are both required. Every colour is a token (section 3); designs should reference token names.

## 3. Design tokens

### 3.1 Colour (light / dark)

Source of truth: the Claude Design canvas (section 0), page "1 Components" (a teal primary; the
first draft of this table used a blue primary). The code copy is `frontend/src/index.css`; keep the two in step.

| Token | Light | Dark | Use |
| --- | --- | --- | --- |
| `background` | `#ffffff` | `#101a22` | page |
| `foreground` | `#12263a` | `#c5d3de` | body text |
| `card` | `#ffffff` | `#16222b` | cards, panels |
| `popover` | `#ffffff` | `#1c2a35` | menus, dialogs |
| `primary` | `#0b7a75` | `#4fd1c5` | primary buttons, links, focus |
| `primary-hover` | `#0a655f` | `#7ee3da` | |
| `primary-pressed` | `#084b47` | `#c3f3ee` | |
| `primary-foreground` | `#ffffff` | `#0c1a1f` | text on primary |
| `secondary` | `#edf1f4` | `#22313d` | default buttons, chips |
| `secondary-hover` | `#d8e0e6` | `#2d3f4e` | |
| `muted` | `#f5f8f9` | `#16222b` | subtle backgrounds |
| `muted-foreground` | `#4b5f73` | `#93a7b8` | secondary text, labels |
| `selected` | `#e3f5f3` | `#12333a` | selected nav item, selected row |
| `selected-foreground` | `#0b7a75` | `#7ee3da` | |
| `destructive` | `#c9372c` | `#f87168` | delete, errors |
| `destructive-foreground` | `#ffffff` | `#1d2125` | text on destructive |
| `border` | `#d8e0e6` | `#2d3f4e` | dividers, card borders |
| `input` | `#7d8fa0` | `#62788a` | input borders |
| `ring` | `#2bb3aa` | `#4fd1c5` | focus ring (2 px) |
| `agent` | `#6d4fd6` | `#a38ff0` | agent ring, running dot, typing dots |
| `tooltip` / `tooltip-foreground` | `#12263a` / `#ffffff` | `#c5d3de` / `#0c1a1f` | tooltips |
| `scrim` | `#091e4266` | `#000000a6` | behind dialogs |

Lozenges (small uppercase labels for statuses and states), background / text:

| Tone | Light | Dark | Meaning |
| --- | --- | --- | --- |
| neutral | `#d8e0e6` / `#12263a` | `#2d3f4e` / `#c5d3de` | to do, idle |
| info | `#cce0ff` / `#0055cc` | `#09326c` / `#85b8ff` | in progress |
| success | `#baf3db` / `#216e4e` | `#1c3329` / `#7ee2b8` | done, online |
| warning | `#f8e6a0` / `#7f5f01` | `#413001` / `#f5cd47` | awaiting review, waiting |
| danger | `#ffd5d2` / `#ae2e24` | `#42221f` / `#fd9891` | failed, offline |
| discovery | `#e6defc` / `#4b34a8` | `#352c63` / `#b8acf6` | **agents** |
| orange | `#fedec8` / `#a54800` | `#4d2a0b` / `#fca56a` | custom status colour |
| teal | `#c6edfb` / `#206a83` | `#164555` / `#9dd9ee` | custom status colour |
| pink | `#fdd0ec` / `#943d73` | `#50253f` / `#f797d2` | custom status colour |

Priority icon colours: urgent `#c9372c`, high `#e56910`, medium `#e2b203`, low `#388bff`, none `#8590a2` (dark:
`#f15b50`, `#f38a3f`, `#f5cd47`, `#579dff`, `#8c9bab`).

Initials avatars: `#1f845a`, `#b65c02`, `#206a83`, `#943d73` with white text, in both themes.

Logo colours: teal `#0b7a75`, light teal `#2bb3aa`, violet `#6d4fd6` (dark: `#4fd1c5`, `#7ee3da`, `#a38ff0`).

### 3.2 Type, size, shape

- Font: the system UI stack (`-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Ubuntu, sans-serif`). Monospace
  for logs, keys and code: the system monospace stack.
- Base size **14 px / 20 px**. Small text 12 px / 16 px (labels, meta, lozenges). Page title 24 px / 28 px semibold;
  section title 16 px semibold; dialog title 20 px semibold.
- Controls (buttons, inputs, selects) **32 px high**; 40 px only on the sign-in and device approval pages. Compact selects inside cards: 24 px.
- Radius: 3 px for controls, 4 px for cards and dialogs, full round for avatars. Lozenges 3 px.
- Spacing scale: 4, 8, 12, 16, 24, 32 px. Page padding 24 px (16 px under 768 px).
- Elevation: `raised` (cards when dragged/hovered) `0 1px 1px #091e4240, 0 0 1px #091e424f`; `overlay` (menus,
  dialogs) `0 8px 12px #091e4226, 0 0 1px #091e424f`.

### 3.3 Logo

"Triad": three round-capped arcs turning around one centre, two teal (people) and one violet (the agent), no tile
behind it. SVG source:

```svg
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
  <g fill="none" stroke-width="8" stroke-linecap="round" stroke-dasharray="32 106.23">
    <circle cx="32" cy="32" r="22" stroke="#6d4fd6" transform="rotate(-87 32 32)"/>
    <circle cx="32" cy="32" r="22" stroke="#0b7a75" transform="rotate(33 32 32)"/>
    <circle cx="32" cy="32" r="22" stroke="#2bb3aa" transform="rotate(153 32 32)"/>
  </g>
</svg>
```

Lockup: mark + "Orchestragent" in the UI font, semibold.

## 4. Core components

| Component | Notes |
| --- | --- |
| Button | Variants: primary (teal), default (secondary grey), subtle (no background until hover), danger, link. Sizes 32 px and 24 px. Icon-only buttons are square with a tooltip. Loading state shows a spinner and keeps the width. |
| Input, Textarea, Select, Combobox | 32 px, 2 px `ring` focus ring, error text in `destructive` under the field. Combobox for assignee (people and agents in two groups). |
| Lozenge | Uppercase 11–12 px bold text, tones from 3.1. Used for statuses, task states, roles, runtime state. |
| Avatar | Person: photo, or two letters of the name on a coloured circle ("Ana Silva" → AS, "minh" → MI). **Agent: photo or a bot icon, with a 2 px violet ring** and a tiny violet badge with the provider initial on hover cards. Sizes 16, 20, 24, 32, 48, 80, 96 px. |
| Actor chip | Avatar + name. Agents show a small "Agent" discovery lozenge after the name in detailed contexts. |
| Priority icon | Bars/arrow icon in the priority colour, with label in menus. |
| Status lozenge / status dot | Status uses its own chosen colour (9 colours). The dot is used in compact places (board column header, menus). |
| Attention badge | On cards, rows and the issue header: "Awaiting review" (warning) or "Agent failed" (danger). |
| Tabs | Underline tabs (Settings / Skills; Write / Preview). |
| Dialog | 480 px (forms), 640 px (agent form), 960 px (log viewer). Title, body, footer with buttons on the right. |
| Dropdown menu, Popover, Tooltip | Overlay elevation. |
| Toast | Bottom right, success / error. |
| Empty state | Lucide icon (48 px, muted), one sentence, one primary action. |
| Skeletons | For lists, board columns, issue page while loading. |
| Inline error | A panel with the error and "Try again". |
| Markdown editor | Write / Preview tabs, toolbar (bold, italic, code, link, quote, bulleted list, numbered list, task list), attach button, hint "Ctrl+Enter to send", `@` mention suggestions. |
| Markdown view | Headings, lists, task lists, tables, code blocks (monospace, muted background, horizontal scroll), quotes. Images appear as links (by design). |
| Typing dots | Three dots bouncing, violet; static when the user prefers reduced motion. |
| Provider label | Generic icon + provider name ("Claude Code", "Codex", "Pi"), neutral styling. The daemon reports the name and an icon key (`sparkles`, `terminal`, `pi`); an unknown key shows a generic terminal icon. |
| Google sign-in button | Follows Google's sign-in branding guidelines (white or neutral button, the Google "G" mark, text "Sign in with Google"); the only third-party mark in the app. 40 px. |
| Sandbox indicator | Shield icon + driver name ("Sandbox: bwrap"); warning tone with `ShieldOff` when the sandbox is off. |

## 5. App shell

Canvas page "11 App shell and members".

- **Left sidebar** (240 px, collapsible to 56 px icons), white with a right border:
  1. Workspace switcher at the top: workspace picture (or its first letter on the primary colour), name, chevron, and
     a "Collapse sidebar" button beside it. The menu lists "Workspaces" (picture, name, a tick on the current one)
     and, after a separator, "Create workspace" (dialog: name and key).
  2. Main: **My Issues**, **All issues** (not on the canvas yet), **Inbox** (unread count badge), **Projects** (expandable list of projects with their keys),
     **Agents**.
  3. Workspace: **Machines** (runtimes), **Usage**, **Settings** (Information, Members, Statuses, Profile).
  4. Bottom: a card "No machine online" with "Connect a machine" when the workspace has no online machine.
  - Collapsed (56 px): icons only, each with a tooltip; the switcher shows the workspace picture only; the inbox count
    becomes a small badge on its icon; "Expand sidebar" under the switcher; the "Workspace" heading becomes a line.
    The choice is remembered by the browser.
- **Top bar** (48 px): page breadcrumb on the left; global search field, "Create issue" primary button, theme switch,
  account menu on the right. Search (P1) is **always shown, disabled until it exists** (decided 2026-12-17). "Create issue" opens the
  dialog of 6.6 over any page.
- **Account menu** (avatar button): picture 36 px, name, email; the role lozenge and the workspace name ("Owner · Acme
  workspace"); Profile, Settings, Dark theme / Light theme; separator; Sign out.
- Only the main area scrolls; the sidebar scrolls on its own; the window itself never scrolls (board pages fill the
  screen).
- Below 768 px the sidebar becomes a drawer (280 px, over a scrim) opened from a menu button at the left of the top
  bar; the drawer has a close button where the collapse button was. The top bar keeps the page title, theme switch
  and avatar.
- While the workspace loads, the sidebar, top bar and page show skeletons.

## 6. Screens

For each screen, design the normal state plus the states listed. Use realistic sample data (section 8).

### 6.1 Sign in

- Centred card (400 px) on a muted background, logo lockup on top.
- "Sign in to Orchestragent", one button **Sign in with Google** (40 px), a muted line "Use your Google account.
  Orchestragent never sees your Google password." No email field, no code step (changed 2026-12-13).
- After Google, the person lands on the page they were opening (for example an issue link or the device page).
- States: redirecting (button loading); messages shown above the button, from the `?error=` the server sets:
  `cancelled` "Sign-in was cancelled. Try again.", `unverified_email` "Your Google account's email is not verified.",
  `domain_not_allowed` "This Google account is not allowed here. Ask your administrator which accounts can sign in.";
  "You signed out." after sign-out; "Your session ended. Sign in again." after an expired or revoked session;
  "Orchestragent is temporarily unavailable. Try again in a moment." when the server answers 503.

### 6.2 Onboarding: first workspace

Canvas page "10 Onboarding".

- A page outside the app shell: logo on the left; "Signed in as an@gmail.com" and **Sign out** on the right, always,
  so a person invited on another address understands why no invitation appears.
- **With pending invitations:** "You have been invited", one selectable card per invitation (workspace, "Invited by
  Ana Silva as Admin. 12 members."), a primary button "Join Acme" / "Join 2 workspaces" (disabled until one is
  chosen), then "or" and "Create a new workspace".
- **Create (two steps, shown as "1 Workspace · 2 Invite people"):**
  1. "Create your workspace": **Workspace name** and **Workspace key** (2 to 10 letters, suggested from the name,
     upper case, editable; "Short name in the workspace address: orchestragent.app/w/acme. It cannot be changed
     later."). Errors: "Workspace name is required.", "Key must be 2 to 10 capital letters.", and "This key is
     already taken." from the server.
  2. "Invite your team": rows of email + role (Member or Admin), "Add another", remove a row, "Enter a valid email
     address."; "Send invitation" / "Send 3 invitations" and "Skip for now".
- **Done:** "Workspace Acme is ready" / "You joined Acme", what happened (invitations sent, the address, "You are the
  owner"), **Go to workspace**.

### 6.3 My Issues (landing page) and All issues

- Two pages with the same parts (decided 2026-12-19): **My Issues** (assigned to the person or created by them) and **All issues** (the
  whole workspace). The canvas draws one page, with issues of everyone.
- Title "My Issues" or "All issues", view switch **Board | List**, filters bar (Project, Status, Assignee: people and agents, Priority,
  "Clear filters"), "Create issue".
- **Board:** one column per status (column header: status dot, name, count). Columns are as tall as the screen and
  scroll inside. Cards (white, border, 8 px padding, 4 px radius):
  - top line: issue key (`WEB-12`, muted, monospace) and project name (not on a project page);
  - title (2 lines max, editable with a pencil on hover);
  - bottom line: priority icon, attention badge if any, attachment count, comment count, assignee avatar on the right
    (agent avatar has the violet ring; **when that agent is running, a small pulsing violet dot sits on the avatar**).
  - Drag in progress: lifted card with raised shadow, placeholder outline in the target column.
- **List:** table with Key, Title, Project, Status (lozenge, editable), Priority (editable), Assignee (editable),
  Updated, the most recently updated first. Row height 40 px. Sticky header. Over 500: "Showing the 500 most recently updated issues.
  Use filters to see others."
- States: empty workspace ("No issues yet" + "Create issue"), nothing of one's own on My Issues (+ "All issues"), no match for filters
  (+ "Clear filters"), loading skeleton, error.

### 6.4 Project issues

- Same as 6.3 scoped to one project; header shows project name, key lozenge, description, and an "Archived" banner
  when archived (then no "Create issue" and nothing to edit). Project line hidden on cards.

### 6.5 Projects

- Table: name (opens the project), key, issue count, created; archived projects come last, muted, with an "Archived" lozenge. On a
  phone only name, key and menu.
- "New project" dialog: name, key (suggested from the first three letters of the name until it is edited, 2–10 capital letters, "Key
  cannot be changed later"), description. "This key is already taken." shows at the key. Edit: the key is shown but fixed.
- Row menu: Edit project, Archive; an archived project only has Restore. A plain member sees neither "New project" nor the menus.
- States: loading skeleton; error with "Try again"; "No projects yet" (owners and admins are pointed to "New project", a member
  reads who can create one).
- The project page (6.4) shows name, key, description, the "Archived" banner and the issues. An unknown key shows
  "Project not found" inside the shell with a way back to all projects.
- Sidebar: the active projects under **Projects**, which folds (remembered by the browser); left out when the sidebar is collapsed.

### 6.6 Create issue (dialog)

- Project select, title, description (markdown editor), status, priority, assignee (combobox with People and Agents
  groups; agents show provider label and whether their machine is online), attachments. "Create" and "Create
  another" checkbox. Until agents exist the assignee control lists members, "Assign to me" and "Unassigned".
- Without an active project: "Create a project first", with a link to Projects for owners and admins.
- If an offline agent is chosen: inline note "Claude Writer's machine is offline. The work starts when it comes back
  online."

### 6.7 Issue detail (the most important screen)

Two columns: main content (fluid, max 760 px text width) and a properties panel on the right (320 px).

**Main column, top to bottom:**
1. Breadcrumb "All issues / WEB / WEB-12", copy-link button.
2. Title (large, click to edit), attention badge next to it.
3. Description (rendered markdown; click or pencil to edit; empty: "Add a description...").
4. Attachments (file chips with name, size, download, delete; "Attach files" button; drop zone P1).
5. **Activity**: a single timeline of comments and system events, oldest first:
   - Person comment: avatar, name, time, markdown body, attached files.
   - **Agent comment:** same layout, violet avatar ring, "Agent" lozenge, a thin violet left border on the body, a
     footer with run facts ("Run 3 · 4 min 12 s · 18.2k tokens · $0.08 · Claude Code · Opus 5.5") and "View log".
   - System event (one line, muted, small icon): "Ana created this issue", "Ana assigned this to Minh", "Ana moved this from To do to In
     Progress" (+ "from the command line" when a command did it), "Claude Writer could not
     finish run 2: timeout".
6. **Agent activity** (directly under the last comment, like a chat "typing" indicator), one bubble per agent:
   - Waiting: "Claude Writer is waiting for a machine" (warning dot), "Cancel".
   - Running: "Claude Writer is working" with typing dots, the latest step in one muted line ("Running tests: npm
     test"), elapsed time, "View log", "Cancel".
   - Failed (newest run): danger tone, "Claude Writer could not finish this run", error text, "View log", "Retry".
7. Comment box: markdown editor with `@` mention suggestions (agents first, violet chips), attach button, "Comment".
   Helper text when the issue is assigned to an agent: "Your comment wakes Claude Writer."

**Properties panel:** Status (lozenge select), Assignee, Priority, Project (read only), Creator, Created, Updated;
then "Run history" (collapsed list of finished runs: run number, result lozenge, duration, cost, "View log"); then a
danger "Delete issue" in a menu.

**States:** loading, not found, issue of an archived project (notice, nothing to edit), issue in a Done status (agent bubble never shown), agent assigned but its machine
offline (warning panel under the title: "Claude Writer's machine has been offline since 10:42").

### 6.8 Run log (dialog, 960 px)

- Header: agent avatar and name, run number, state lozenge, provider label, model, sandbox indicator, duration.
- Body: a vertical stream, monospace for tool input/output:
  - assistant text (normal text),
  - tool call rows (icon by tool kind: terminal, file edit, search, web), collapsed by default, expand to show input
    and a truncated result,
  - thinking (hidden behind "Show thinking"),
  - errors (danger panel).
- Live while running: auto-scroll with "Jump to latest" when the user scrolled up. Footer: tokens, cost, "Copy log".

### 6.9 Agents

- Grid of agent cards (or table toggle): avatar, name, provider label, model, machine (online/offline lozenge),
  owner, number of open issues, "Running" indicator. "New agent".
- Archived agents in a separate collapsed section.

### 6.10 Agent form (dialog, 640 px, tabs Settings | Skills)

**Settings:**
- Picture (upload / change / remove, 96 px preview with violet ring).
- Name.
- **Runs on**: select of *your* machines, each option shows machine name, provider label and online state. Only
  your own machines are listed; a note explains why ("Agents run on their owner's machine").
- The fields below are **built from what the chosen machine reports** (they change when "Runs on" changes):
  - Model: select (grouped by vendor for Pi, which can use several), "Custom..." option when allowed.
  - Effort: segmented control or select (for example Low / Medium / High / Extra high / Max); hidden when the
    provider has none.
  - Permission: three radio cards, each with an icon, title and one-line explanation:
    - Read only: "Reads files and answers. Changes nothing."
    - Edit files: "Edits files in its work folder." (default)
    - Full access: "Runs any command, still inside the sandbox." When the machine does not allow it, the card is
      disabled with "Not allowed on this machine. Its owner can enable it in the daemon config."
- Sandbox line (read only): "Runs in a sandbox (bwrap) · Network: allowed" or the warning variant when off.
- Instructions: large textarea (markdown), hint about what goes here.
- Footer: "Create agent" / "Save".

**Skills:** list of skills (name, description, size, edit, delete), "Add skill" (editor dialog with a SKILL.md
template), "Upload .md file". Limits shown: "4 of 20 skills". Disabled until the agent exists ("Save the agent first").
Errors: invalid name, duplicate name, missing frontmatter.

### 6.11 Machines (runtimes)

- Explains in one line: "A machine runs your agents. Install the program, run orchestragent login, and start it."
- Table grouped by machine: machine name, OS, daemon version, last seen, then one row per provider: provider label,
  CLI version, state lozenge (Online / Offline / CLI missing / Not signed in), sandbox indicator, "full access
  allowed" yes/no, agents using it.
- Each of **my** machines also shows "Connected" date and "Last used", and a **Disconnect** action (danger, in a row
  menu) with a confirmation: "Disconnect minh-workstation? It stops picking up work until you run orchestragent
  login on it again." A machine that is connected but never started shows "Connected, not started yet: run
  orchestragent start". Other members' machines show no Disconnect.
- **Connect a machine** panel (also the empty state), a 3-step guide with copy buttons:
  1. Install: `curl -fsSL https://.../install.sh | sh` (tabs Linux / macOS / Windows (WSL)).
  2. Run `orchestragent login` and approve the machine in the browser page that opens (on a server without a
     browser, open the printed link on any device). No token to create or copy.
  3. Run `orchestragent doctor`, then `orchestragent start`. A live "Waiting for your machine..." indicator turns
     into "Connected: truong-laptop" when the daemon registers.

### 6.12 Inbox

- List of notifications, newest first, unread in bold with a blue dot: icon, text ("Claude Writer finished WEB-12",
  "Ana assigned you WEB-14", "Codex Reviewer mentioned you in WEB-9"), issue key, time. Click opens the issue and
  marks it read. "Mark all as read". Empty: "You're all caught up".

### 6.13 Usage

- Period select (7 / 30 / 90 days), filters (agent, provider).
- Stat tiles: runs, success rate, total time, tokens, cost.
- Daily bar chart (one measure at a time: runs, cost, tokens) with a "Show as table" toggle.
- Tables: by agent, by provider, by issue (top 10).

### 6.14 Settings

- **Information** (owners and admins edit, others read): workspace picture (80 px, Change, Remove; "PNG, JPG or WebP,
  up to 2 MB."), **Workspace name**, **Workspace key** read only ("The key is the workspace address
  (orchestragent.app/w/acme) and cannot be changed."), Save changes; **Overview** cards (members and pending
  invitations, projects and archived, open issues and those assigned to agents, agents and running now, machines and
  online); **Details** (owner, created, key, address).
- **Members** (canvas page 11 has every state):
  - Table: avatar, name ("(you)" after one's own), email, role, joined, Remove. The role is a lozenge; where the
    viewer may change it, it opens a menu of Owner / Admin / Member, each with one line saying what it allows, a tick on
    the current one. Members see the table read only with a note "Only owners and admins can invite people, change
    roles and remove members.", and no invite form or pending invitations.
  - Invite form (email, role, **Send invite**; "We email a link. They join by signing in with the Google account of
    that address. Invitations expire after 7 days."). Errors under the field: "Enter a valid email address.", "Lena
    Kowalski is already a member of Acme.", "sam@acme.dev already has a pending invitation. Resend it instead.", "Too
    many invitations today. Try again tomorrow."
  - Pending invitations: email, role, "Sent 2 days ago", an **Expired** lozenge when it ran out, **Resend** (toast
    "Invitation sent again to sam@acme.dev") and **Revoke**.
  - **Leave workspace** card at the bottom for everyone.
  - Confirmations: "Remove Lena Kowalski from Acme?" (loses access at once, machines stop taking runs for it; issues,
    comments and agents stay; assigned issues stay assigned), "Revoke the invitation for sam@acme.dev?", "Leave
    Acme?"; for the last owner the leave dialog explains "You are the only owner of Acme. Make another member an owner
    first, then leave." and its button is disabled.
- **Statuses:** one card per category (To do / In progress / Done) with "Add status" and rows with colour dot, name, issue count,
  move up/down inside the category (off at its edges), edit, delete (off on the last status of a category). Dialogs: create/edit
  (name, colour picker of 9 named swatches, category); delete asks for confirmation, and with issues in the status
  also "Move its issues to" (required). Explanation of categories at the top. A plain member sees the list without buttons and the
  note "Only owners and admins can add, edit, move and delete statuses." Loading skeleton; error with "Try again".
- **Profile** (canvas page 9; until workspaces exist it lives at `/profile`, opened from the account menu), at most
  720 px wide:
  - Card: avatar (80 px) with **Change** and, only when there is an uploaded picture, **Remove**; "PNG, JPG or WebP, up
    to 2 MB."; **Name** ("Name is required."); **Email**, read only on the muted colour, "Comes from your Google
    account." (this note is not on the canvas); **About you** (4 rows, "Shown on your profile to other members."); **Save changes**
    (toast "Profile saved"). A picture change is saved at once and leaves typed text alone.
  - **Edit avatar** dialog (560 px), after a file is chosen: the picture behind a 300 px round frame on black, dimmed
    outside the frame; drag or arrow keys move it, slider, - / + or the wheel zoom it, a button rotates it by a quarter
    turn; it always fills the frame. Footer: Reset on the left, Cancel and Save on the right (toast "Avatar updated").
  - **Dangerous Section** (danger border): "Delete Account", "Permanently deletes your account and all your data. This
    cannot be undone.", a disabled danger button and the text "Not available yet."

### 6.15 System pages

- 404 page, generic error page with "Reload".
- **Workspace not found** (outside the shell, onboarding layout): "There is no workspace at /w/globex, or you are not a
  member of it.", **Go to my workspace**, "Expecting an invitation? It is sent to the email you sign in with." Used
  both for a wrong address and for outsiders, so they cannot tell that the workspace exists.
- **Invitation pages** (canvas page 10, onboarding layout, opened from the email link):
  - Valid: workspace picture, "Join Acme", "Ana Silva invited you to join as Member", member count, **Join Acme**,
    "Not now".
  - Expired: "This invitation has expired", "Invitations to Acme are valid for 7 days. Ask Ana Silva to send you a new
    one." Revoked: "This invitation was revoked", "Ask Ana Silva if you still need access." Already used: open the
    workspace.
  - Another account: "This invitation is for an@company.com. You are signed in as an.personal@gmail.com.", "Sign out,
    then sign in with the Google account of an@company.com to join Acme.", **Sign out**.
- **Invitation email:** subject "Ana Silva invited you to Acme"; logo, title, "You were invited to join the workspace
  Acme on Orchestragent as Member.", button **Open the invitation**, the address to sign in with and the expiry date,
  and a closing line saying the email can be ignored.

### 6.16 Connect a machine (device approval, `/device`)

Opened from the link `orchestragent login` prints (`/device?code=WDJB-MJHT`). Centred card (480 px) like sign-in. A
signed-out visitor signs in with Google first and comes back here.

- **Enter code** (only when the link has no code): "Enter the code shown in your terminal", one field `XXXX-XXXX`
  (40 px, monospace, case and dash ignored), "Continue". Errors: "No pending request for this code", "Too many wrong
  codes. Try again in 12 minutes."
- **Approve:** title "Connect a machine to your account?"; machine name, system, CLI version, network address; the
  code in large monospace ("Code in your terminal: WDJB-MJHT"); a warning notice: "Only approve if you ran
  orchestragent login yourself just now. This machine will be able to run agents as you." Buttons **Approve**
  (primary) and **Deny** (default). Opening the page never approves anything.
- **Done:** "minh-workstation is connected. You can close this tab and go back to your terminal."
- **Denied:** "Request denied. Nothing was connected."
- **Expired or already used:** "This code expired. Run orchestragent login again."

## 7. Interaction rules

- Every change shows immediately when the server confirms it; other people's and agents' changes appear live (no
  reload). New comments slide in; the board card moves with a short animation.
- Keyboard: `C` create issue, `/` focus search (P1), `Ctrl/Cmd+Enter` send a comment, `Esc` closes dialogs and inline
  editors. All menus work with the keyboard. Focus ring is always visible on keyboard focus.
- Destructive actions use a confirmation dialog naming the object ("Delete WEB-12?").
- Contrast WCAG AA in both themes; never use colour alone (lozenges have text, the running dot has a tooltip and the
  bubble has text).
- Respect reduced motion: no bouncing dots or slides.
- Sessions renew silently. A "temporarily unavailable" answer shows an inline error with "Try again" and never signs
  the person out; only an ended session leads to the sign-in page (with the page to come back to).
- Times: relative under 7 days ("5 min ago"), full date after; tooltip with the exact time.

## 8. Sample data for mockups

- Workspace "Acme", projects `WEB` (Website), `API` (Public API), `OPS` (Operations).
- People: Ana Silva (owner), Minh Tran (admin), Lena Kowalski (member).
- Agents: **Claude Writer** (Claude Code, Opus 5.5, effort High, Edit files), **Codex Reviewer** (Codex, Read only),
  **Pi Builder** (Pi, Full access) on machines `minh-workstation` (Linux, bwrap) and `ana-macbook` (macOS, seatbelt).
- Statuses: To do (grey), In Progress (blue), Code review (purple, in progress), Done (green).
- Issues: "WEB-12 Add dark mode toggle to settings" (Claude Writer, running), "API-7 Rate limit the public search
  endpoint" (Codex Reviewer, awaiting review), "OPS-3 Rotate staging database credentials" (Ana), "WEB-15 Fix broken
  image on pricing page" (Pi Builder, agent failed), "API-9 Document pagination" (unassigned, To do).

## 9. What to deliver

In this order, light theme first, then dark theme for the first four:

1. Component sheet (tokens, buttons, inputs, lozenges, avatars person/agent, actor chips, cards, agent bubbles,
   markdown editor).
2. Issue detail with an agent running, an agent comment, and a failed run (6.7).
3. My Issues board and list (6.3).
4. Agent form, both tabs, including the disabled "Full access" card (6.10).
5. Run log dialog (6.8).
6. Machines page with the connect guide (6.11).
7. Sign in (6.1), Connect a machine (6.16), Inbox (6.12), Usage (6.13), Settings pages (6.14), Agents (6.9),
   Projects (6.5).
