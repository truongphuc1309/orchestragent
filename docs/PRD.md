# Orchestragent v2: Product Requirements

| | |
| --- | --- |
| Status | Draft 3, waiting for review |
| Date | 2026-12-13 (sign-in changed to Google only) |
| Scope | Business requirements: features, rules and decisions. How it is built is in `docs/TECHNICAL-DESIGN.md`; how it looks is in `docs/UI-SPEC.md`. |
| Replaces | Orchestragent v1 (all decisions taken during v1 are carried over here unless marked "changed in v2") |

Priorities: **P0** = required for v2.0, **P1** = right after v2.0, **P2** = later.

---

## 1. Product summary

Orchestragent is an issue tracker where **people and AI agents work on the same issues as teammates**.

A team writes issues as usual. Any issue can be assigned to a person or to an **agent**: an AI coding assistant
(Claude Code, Codex or Pi) that runs on a team member's own machine. The agent picks up the work, the team watches
what it is doing live, and its answer arrives as a comment on the issue. People reply with comments, the agent
continues where it left off, and a person decides when the issue is done.

The product promise:

1. **Agents are teammates, not tools.** They have a name, a picture, they are assigned issues, they comment, they can
   be mentioned, and they can call each other.
2. **People stay in charge.** An agent never closes an issue. Only people move issues to Done.
3. **Work runs on your machine, safely.** Agents use the team member's own AI subscriptions or keys and their own
   machine, and every run is confined so that an agent cannot touch anything outside its work.
4. **Bring the agent you like.** Claude Code, Codex and Pi from day one; new agent programs can be added without
   changing the web app.

## 2. Goals and non-goals

### Goals

- G1. Everything v1 offered, rebuilt (sections 5 to 13).
- G2. Three agent providers (Claude Code, Codex, Pi), and a way to add more.
- G3. No agent ever runs unconfined unless the owner of that machine turns it on explicitly.
- G4. Connecting a machine takes a few minutes: install one program, sign in, start.

### Non-goals for v2.0

- Running agents on Orchestragent's servers. Agents always run on a user's machine.
- Paid plans, billing or quotas. Usage shows what the agent programs report.
- Native Windows support. Windows users run the Orchestragent program inside WSL2.
- A mobile app. The web app works on narrow screens but is designed for desktop.
- Importing data from v1 (see Q1).
- Email notifications (the in-app inbox only).

## 3. Users and roles

### Personas

- **Team lead / workspace owner:** sets up the workspace, invites people, defines statuses, decides which agents the
  team uses.
- **Developer:** writes and works on issues, connects their own machine, creates agents that run on it, reviews
  agents' answers.
- **Contributor:** reads, comments and works on issues, may never run an agent.

### Workspace roles

| Role | Can |
| --- | --- |
| Owner | Everything, including managing other owners and admins. |
| Admin | Manage members (not owners or other admins), statuses, projects; edit and archive any agent. |
| Member | Work on issues and comments; create and manage their own agents; read everything in the workspace. |

Rules:

- Owners manage anyone; admins manage members only; members manage nobody.
- A workspace always keeps **at least one owner**.
- People outside a workspace cannot tell it exists: every page or address of it answers "not found".

## 4. Glossary

| Term | Meaning |
| --- | --- |
| Workspace | A team's space. Everything belongs to one workspace. |
| Workspace key | A workspace's short name of 2 to 10 letters, such as `ACME`. It is the workspace's address (`/w/acme`), never an issue prefix. |
| Project | A group of issues with a short key such as `WEB`. |
| Issue | A piece of work, identified by its key such as `WEB-12`. |
| Status | A column of the board (To do, In Progress, Code review, Done...). Each belongs to a category. |
| Category | What a status means to the workflow: **To do**, **In progress** or **Done**. |
| Agent | An AI teammate in the workspace, built on one provider and running on one machine. |
| Provider | The agent program an agent uses: Claude Code, Codex or Pi. |
| Machine | A user's computer running the Orchestragent program (the "daemon"). Called "runtime" in v1 and "computer" in the first v2 drafts (renamed on 2026-12-17). |
| Run | One working session of an agent on an issue, from start to answer (or failure). |
| Sandbox | The confinement every run happens in. |
| Skill | A reusable instruction document given to an agent, in the open "agent skill" format. |
| Attention flag | A marker on an issue: **Awaiting review** or **Agent failed**. |

## 5. Sign in and account

(Changed in v2: v1 signed people in with a code sent by email, and machines with tokens made by hand.)

- **P0** People sign in **only with a Google account** (Gmail or Google Workspace). There are no passwords, no codes
  sent by email and no other way in. Signing in sends no email.
- **P0** An account belongs to **one Google account**, not to an email address. The first sign-in creates the account
  with the email and name Google gives; when Google later reports a different email, the account follows it. Two
  Google accounts that share an address are two different accounts.
- **P0** Only emails that Google reports as verified are accepted.
- **P0** Whoever runs an Orchestragent installation can limit sign-in to a list of email domains (for example only
  `company.com`); with no list, any Google account may sign in. The limit also ends sessions and machine
  connections that are already open: they stop working within 15 minutes.
- **P0** A browser stays signed in as long as it is used at least once every 7 days; after that the person signs in
  with Google again. After signing in, people land on the page they were trying to open (only pages of the app).
- **P0** Signing out ends that browser's session at once. It does not sign the person out of Google and does not
  disconnect their machines.
- **P0** A stolen session is cut off: when a copy of a session is used after the real one has renewed itself, both
  are ended and the person signs in again.
- **P0** When the service cannot check whether a session is still valid, it refuses the request for a moment rather
  than letting it through, and it does not sign anyone out.
- **P0** Profile: display name, a short text about the person (at most 500 characters), picture. Email is shown but
  cannot be changed in the app (it comes from Google).
- **P0** The name comes from Google only when the account is created. Signing in again never changes the name, the
  about text or the picture a person chose.
- **P0** Picture: PNG, JPEG or WebP, at most 2 MB; the real file type is checked (a renamed file is refused). Before
  it is saved, the person positions it in a round frame: move, zoom, rotate. A person's picture appears **everywhere
  that person appears** (comments, cards, members, menus).
- **P0** Without a picture, a person is shown by two letters of their name on a background colour. The Google
  account's picture is not used.
- Deleting an account is not available in the app yet: the Profile page shows the action, switched off.
- **P0** There are no access tokens to create or copy by hand. A machine is connected only by signing it in
  through the web app (section 14). A machine's sign-in does not open the web app, and a browser's session cannot
  act as a machine.
- **P2** "Sign out everywhere" (every browser at once). Not in v2.0; machines are disconnected one by one
  (section 14).

## 6. Workspaces and members

- **P0** Anyone signed in can create a workspace: a **name** and a **key** of 2 to 10 letters, suggested from the name
  and editable before it is created. The key is the workspace's address (`/w/acme`), is unique and **never changes**.
  It is not part of issue IDs: those come from each project's own key (section 7). The creator becomes its owner.
- **P0** A new workspace's onboarding offers to invite people right away (several addresses at once, each with a role);
  this step can be skipped.
- **P0** Owners and admins can change the workspace's name and picture (PNG, JPEG or WebP, at most 2 MB). The
  workspace settings also show who owns it, when it was created and a short overview (members, projects, issues,
  agents, machines).
- **P0** Owners and admins invite people by email with a role: owners may invite admins or members, admins only
  members. The person gets an email with a link to the invitation. An invitation is valid for **7 days**; resending it
  sends the email again and starts the 7 days again; revoking it makes the link stop working. An address has at most
  one pending invitation per workspace, and inviting someone who is already a member is refused. A workspace can send
  at most 50 invitations a day (proposal, to keep the app from being used to send unwanted email).
- **P0** A person whose account email (from Google) equals the invited address, ignoring case, sees the invitation and
  joins with one click; on the onboarding page they can join several workspaces at once. A person who opens an
  invitation while signed in with another Google account sees both addresses: the invited one and the one they are
  signed in with. An expired or revoked invitation says so and names who to ask.
- **P0** Role changes and removals follow the rules of section 3. Removing a member ends their access at once, and
  their machines stop taking runs for that workspace; their issues, comments and agents stay, and issues assigned to
  them stay assigned (see the P1 below). Removing a member and revoking an invitation both ask for confirmation.
- **P0** Any member can leave a workspace, except its **last owner**, who must make another member an owner first; the
  last owner cannot lower their own role either. Coming back after leaving needs a new invitation.
- **P0** After signing in, a user lands on **My Issues** of their last workspace; a user with no workspace is asked
  to create one (pending invitations are shown first). An address of a workspace that does not exist, or that the
  person is not a member of, shows "not found" (section 3).
- **P0** On a connected machine (section 14), a person, or an agent they run there themselves, can list their workspaces
  and look at one: the same overview and the same list of members (name, email address, role, joining date) as in the
  workspace settings, in a form programs can read too. This only shows:
  creating and changing a workspace, its members and its invitations is done in the web app.
- **P1** When a member leaves, issues assigned to them are unassigned (v1 left them assigned).
- Not in v2.0: deleting a workspace, changing its key.

## 7. Projects

- **P0** Issues always belong to a project. A new workspace has no project until someone creates one.
- **P0** A project has a name (up to 80 characters), a description (up to 2,000) and a **key** of 2 to 10 capital letters
  (suggested from the name), unique in its workspace, archived projects included.
- **P0** The key **never changes**, and neither do issue keys (`WEB-1`, `WEB-2`...; numbers count per project). Keys
  are safe to quote anywhere: in comments, notifications, agent work folders.
- **P0** Issues cannot move from one project to another.
- **P0** Projects can be archived and restored. An archived project is **read only**: nothing about it changes until it is
  restored, its issues stay readable and its key stays taken. It leaves the navigation and comes last on the Projects page.
- **P0** Only owners and admins create, edit, archive and restore projects; every member sees them.
- **P0** The same actions exist as commands on a connected machine (section 14).
- **P2** Per-project roles and per-project statuses.

## 8. Issues and the board

### 8.1 Issues

- **P0** An issue has: title (one line, up to 200 characters), description, status, priority, assignee (one person, one agent, or nobody), creator,
  project, attachments, comments, and an optional attention flag.
- **P0** Priorities: Urgent, High, Medium, Low, None.
- **P0** Descriptions and comments are **formatted text (Markdown)**: headings, bold, lists, task lists, tables,
  code, links. Up to 20,000 characters.
- **P0** Formatted text is displayed safely: raw HTML is shown as text, dangerous links are dropped, links open in a
  new tab, and **images are shown as links**, so that text written by an agent can never make a reader's browser
  load an address.
- **P0** Any member can create and edit issues. Only the **creator, admins and owners** can delete an issue.
  Deleting an issue deletes its comments and files. Its key is never used again.
- **P0** Issues of an archived project can be read but not changed. Only deleting a status still moves them (8.3).
- **P0** An issue shows its **activity**: who created it, and each later change of status or assignee, by whom and when. Changes of
  title, description and priority are not listed. A change made with a command says "from the command line".
- **P0** Listing, viewing, creating and editing issues also exist as commands on a connected machine (section 14). Deleting an issue is
  done in the web app only, because it cannot be undone.
- **P0** Any status may follow any other status; there is no enforced transition order.

### 8.2 Views

- **P0** **My Issues** is the landing page and the first entry of the navigation. It shows the issues assigned to the person **or** created
  by them, so an issue handed to someone else, or to an agent, stays in sight. **All issues** shows every issue of the workspace.
  Each project also has its own issue page. (Decided 2026-12-19, changed from v1, where My Issues showed everything.)
- **P0** Issues of archived projects are left out of My Issues and All issues; the page of the project still shows them.
- **P0** **Board view:** one column per status, columns as tall as the screen and scrolling on their own; drag and
  drop to change status and order. The order is shared by everyone.
- **P0** **List view:** a table, the most recently updated issue first. A list shows at most 500 issues and says so when there are more.
- **P0** Title, priority and assignee can be changed directly on a card or row; status can be changed on a row.
- **P0** Filters: project, status, assignee (people and agents), priority. The filter choice is remembered per user
  and per browser, for each page on its own.
- **P0** There is no separate home or dashboard page (decided in v1: it was built and removed as unnecessary).

### 8.3 Statuses

- **P0** Statuses belong to the workspace. A new workspace starts with **To do, In Progress, Done**.
- **P0** Each status has a name (1 to 30 characters, unique ignoring case), one of **9 colours** (grey, blue, green,
  yellow, red, purple, orange, teal, pink) and a **category** (To do, In progress, Done). The category is what the
  workflow understands; names and colours are free.
- **P0** At most 20 statuses. Each category always keeps at least one status: the last one of a category cannot be
  deleted or moved to another category.
- **P0** Deleting a status that still has issues asks where they go; they move to the bottom of the chosen status.
- **P0** Statuses are shown by category (To do, In progress, Done) and can be reordered inside their category. Only admins
  and owners manage statuses; members see them.
- **P0** The same actions exist as commands on a connected machine (section 14).

### 8.4 Attention flags

- **P0** An issue can carry one flag:
  - **Awaiting review:** its agent has finished a run and answered.
  - **Agent failed:** its agent's last run failed.
- **P0** Any status change clears the flag. An issue in a Done status is never flagged.

## 9. Comments and mentions

- **P0** Any member comments on any issue. A comment can carry files (section 10).
- **P0** Three kinds of comments: by a person, by an agent (its answer), and by the system (for example "Claude
  Writer could not finish this run: timeout").
- **P0** A comment from a person on an issue assigned to an agent **wakes that agent** (section 11.4).
- **P0** **Mentions:** typing `@` followed by an agent's name (any case, names may contain spaces) calls that agent,
  even when the issue is not assigned to it. The comment box suggests agent names as you type. Descriptions do not
  call agents.
- **P0** Who wakes whom:
  - a person's comment wakes the assigned agent and every mentioned agent;
  - an agent's comment wakes only the agents it mentions (agents can call each other);
  - a system comment wakes nobody;
  - an agent never wakes itself.
- **P0** **Loop guard:** a chain of agents calling agents stops after **3** hops; nothing is started on an issue in a
  Done status.
- **P0** A mentioned agent that is not the assignee is a **helper**: it answers with a comment but does not change the
  issue's status or flags. Only the assignee's runs drive the workflow.
- **P0** Each agent is told the names of the other agents of the workspace (up to 30) so it knows whom it can call.
- **P1** Mentions of people (notify them in the inbox).
- **P2** Show mentions as links; let an agent refuse to be mentioned.
- Comments cannot be edited or deleted in v2.0 (see Q6).

## 10. Attachments

- **P0** People attach files to an issue or to a comment. Up to **10 MB per file**, **10 files per comment**, **100
  files per issue**.
- **P0** Files attached while writing a comment are drafts until the comment is sent; drafts are visible only to the
  person who uploaded them and are deleted after **24 hours** if never sent.
- **P0** Agents receive every file of the issue and of its comments with their work, and are told that file contents
  are **untrusted input**.
- **P0** An agent can hand back files with its answer (up to 10 per run); they are attached to its answer comment. A
  failed run attaches nothing.
- **P0** Safety: a file name is only a label; files always download (they never open inside the app); only workspace
  members can download; deleting is allowed for the uploader, admins and owners; deleting an issue deletes its files.
- **P1** Drag and drop upload; image previews.
- **P2** Storage quotas per workspace.

## 11. Agents

### 11.1 What an agent is

- **P0** An agent has: name, picture, **provider**, the **machine** it runs on, **model**, **effort**, **permission
  level**, **instructions** (free text telling it how to work) and **skills**.
- **P0** Agent names are unique among the workspace's active agents, ignoring case.
- **P0** Agents always appear in the **violet** agent colour so people can tell them apart from humans.
- **P0** An agent's picture is visible only to members of its workspace.

### 11.2 Who can do what

- **P0** Any member can create an agent, but **only on one of their own machines** (an agent spends the machine
  owner's AI subscription and runs on their machine). This holds for admins and owners too.
- **P0** The agent's creator, admins and owners can edit, archive and restore it.
- **P0** Archived agents cannot be assigned, mentioned or edited, but keep their name, picture and history.

### 11.3 Agent options (changed in v2)

- **P0** The choices offered for model, effort and permission level **come from the chosen machine**: each machine
  reports what its installed agent programs support. Nothing is hard-coded in the web app, so new models appear as
  soon as a machine reports them. A model name can also be typed by hand when the provider allows it.
- **P0** Effort: the provider's levels (for example Low, Medium, High, Extra high, Max); hidden when the provider has
  none; empty means the provider's default.
- **P0** Permission levels, the same three words for every provider:

| Level | Meaning |
| --- | --- |
| Read only | Reads files and answers. Changes nothing. |
| Edit files (default) | Edits files in its own work folder. |
| Full access | Runs any command, still inside the sandbox. |

- **P0** **Full access is allowed only when the machine's owner has enabled it on that machine.** An admin can edit
  an agent that runs on someone else's machine, so the web app alone can never grant full access. If an agent asks
  for full access on a machine that does not allow it, the run fails at once with a clear message.

### 11.4 Skills

- **P0** Skills follow the open agent-skill format: one document with a name and a description at the top, then the
  instructions. People write one in the app or upload a `.md` file.
- **P0** Up to **20 skills per agent**, up to **50,000 characters** each, names unique per agent. A skill name becomes
  a folder name on the user's machine, so only letters, digits and dashes are allowed.
- **P0** Same rights as editing the agent; members can read them; archived agents' skills are frozen.
- **P0** Each provider receives skills in the place its program reads them.
- **P1** Skills with supporting files (scripts, references), uploaded as a zip.
- **P2** Turn a skill on or off without deleting it.

## 12. The agent workflow

### 12.1 Assigning work

- **P0** Assigning an issue to an agent queues a run. The agent starts as soon as its machine is online and free.
- **P0** One waiting run per issue and agent; one active run per issue at a time (several agents on one issue take
  turns).
- **P0** If the agent's machine is offline, the issue shows that the agent is waiting for its machine.

### 12.2 What happens during a run

- **P0** When the assigned agent starts, the issue moves to the **first status of the In progress category** (it
  stays where it is if already in an In progress status) and any flag is cleared.
- **P0** While it runs, the issue shows "*Agent* is working" among the comments, with the latest step, elapsed time,
  a **live log** (text, commands, file edits, errors) and a **Cancel** button.
- **P0** When it finishes, its answer becomes an **agent comment** with the run's facts (duration, tokens, cost,
  provider, model), and the issue is flagged **Awaiting review**. The status does not change.
- **P0** When it fails, a **system comment** explains why, the issue is flagged **Agent failed**, and a **Retry**
  button is offered (not for helper runs started by a mention).
- **P0** Cancelling a run leaves the issue in its current status.
- **P0** Every run is kept in the issue's **run history** with its log.

### 12.3 Review and acceptance (decided in v1)

- **P0** There is **no Approve / Request changes box**. A person reviews the agent's answer and replies with a
  comment:
  - asking for changes wakes the agent, which continues **in the same session and the same work folder**;
  - accepting the work is also just a comment; the agent replies with a short acknowledgement and does nothing else.
- **P0** **An agent run by the daemon can never move an issue to Done.** A person finishes an issue by moving it to a Done status.
  (Decided 2026-12-19: a command on a connected machine acts as the person who connected it and may move an issue to Done, also when
  an agent that the person started themselves runs it.)

### 12.4 Work folders

- **P0** Each issue has its own work folder on the agent's machine, kept between runs of that issue so the agent
  continues where it stopped.
- **P1** A project can be linked to a code repository on a machine; each issue then works on its own branch, and the
  agent sees only that branch's files.

### 12.5 Reliability rules

- **P0** A machine silent for 90 seconds is shown offline; its active runs fail with "machine went offline" and the
  work can be retried.
- **P0** Work picked up by a machine that disappears before starting goes back to the queue.
- **P0** Stopping the Orchestragent program finishes or cancels the current run cleanly and reports it.

## 13. Agent providers (new in v2)

- **P0** Three providers: **Claude Code**, **Codex**, **Pi**. They differ in models, effort levels, how they ask for
  permission and how they store their sessions; Orchestragent hides those differences behind the options of
  section 11.3.
- **P0** Each agent uses exactly one provider, chosen with its machine. A machine can offer several providers.
- **P0** Agents use the **machine owner's own sign-in or API key** of each provider. Orchestragent never sees or
  stores provider credentials.
- **P0** Pi asks for no permission before running commands, so Pi agents **never run without the sandbox** (stricter
  than the other two).
- **P0** Adding a new agent program must not require changes to the web app: a machine that supports a new provider
  reports it and its options, and the app offers it.
- **P1** Advanced users can describe a new agent program in a small configuration file on their machine, without
  waiting for a new release.

## 14. Machines (new name for runtimes)

(Called "computers" in the first v2 drafts; the app says **Machines**.)

- **P0** A user connects a machine in three steps shown in the app: install the program, run
  `orchestragent login`, start it. The page shows "Waiting for your machine..." and then "Connected". (Changed in
  v2: no token is created or pasted.)
- **P0** `orchestragent login` shows a link with a short code already in it, and the code itself, and opens the
  browser when the machine has one (on a server without a browser, the link is opened on any other device). The
  person signs in with Google if needed and approves the machine on a screen that shows its name, system, network
  address and the code to compare with the terminal, with a warning to approve only a login they started. Opening
  the link never approves anything. The code is valid for 10 minutes and used once; typed codes ignore case and
  dashes, and wrong codes are limited per person.
- **P0** A machine stays connected as long as it is used at least once every 7 days; after that the person runs
  `orchestragent login` again. Logging in again on a machine ends its previous connection, even when the machine
  lost its stored sign-in. A temporary problem on the server never signs a machine out.
- **P0** The **Machines** page lists the person's own connected machines (name, system, connected on, last used)
  and lets them **disconnect** one: it stops working at once and has to log in again. `orchestragent logout` does
  the same from the machine itself (and still forgets the sign-in locally when the server cannot be reached).
  `orchestragent whoami` shows which account, server and machine it is signed in as, and until when.
- **P0** Actions of the web app also get commands in the Orchestragent program, so that agents can work with the app more
  easily. Each area decides which of its actions get one when it is built: workspaces can only be viewed (section 6);
  projects and statuses can also be changed, by the people who may change them in the web app (sections 7 and 8.3); issues can be
  listed, viewed, created and edited, not deleted (section 8.1). Commands ask no questions, so that a program can use them.
  Such a command acts as the person who connected the machine, with that person's rights. Approving a new machine is
  always done in the browser.
- **P0** A machine offers each installed agent program to every workspace of its owner. The **Machines** page
  shows each machine, its providers, their versions, online state, whether it is sandboxed and whether full access
  is allowed.
- **P0** A built-in check tells the user what is missing (agent program not installed, not signed in, sandbox not
  available) and how to fix it.
- **P0** Linux and macOS are supported; Windows through WSL2 (see Q2).
- **P1** A machine joins newly joined workspaces without a restart (v1 needed a restart).
- **P1** Run as a background service that starts with the machine.
- **P1** Several runs at the same time on one machine (one at a time by default).

## 15. Safety and the sandbox (new in v2)

### 15.1 The promise

Agents read text written by others (issues, comments, files, web pages) and can be tricked by it. Orchestragent
therefore assumes an agent may try anything its permission level allows, and confines every run so that it **cannot**:

- read or change files outside its own work folder (for example the user's SSH keys, cloud credentials, other
  projects);
- see the sign-in of another provider, or the machine's Orchestragent sign-in;
- leave programs running after its run ends;
- exhaust the machine (time, memory, number of processes are limited).

### 15.2 Rules

- **P0** Every run happens in a sandbox. If the machine has no usable sandbox, runs are **refused**, never started
  unconfined by surprise.
- **P0** Running without a sandbox is possible only when the machine's owner turns it on explicitly on that
  machine; the app then shows a warning on the machine and on every agent that uses it. Never for Pi.
- **P0** Agents have network access (they need it to reach their AI service); the app says so.
- **P0** Default limits per run: 60 minutes, 4 GB of memory; the machine's owner can change them.
- **P0** A built-in safety check proves the sandbox works by attempting forbidden actions, including reading the
  machine's Orchestragent sign-in (they must all fail).
- **P1** Network allow-list: agents may reach only their AI service and a list of approved sites (package
  registries, code hosting).
- **P1** A container-based sandbox for users who prefer it (and as a route for Windows).

## 16. Live updates

- **P0** Everything changes live for everyone in the workspace, without reloading: issues, board order, comments,
  statuses, projects, agent runs and their logs.
- **P0** A lost connection is detected and restored automatically.

## 17. Inbox

- **P0** Each user has an inbox with notifications:
  - an issue was assigned to you;
  - an agent finished, failed, or answered (including a helper's answer) on an issue **you created**;
  - (P1) you were mentioned.
- **P0** Unread count in the navigation; opening a notification goes to the issue and marks it read; "Mark all as
  read". Notifications are personal: nobody else sees them.

## 18. Usage

- **P0** A usage page per workspace: number of runs, success rate, time, tokens and cost, over the last 7, 30 or 90
  days, per day, per agent, per provider and per issue.
- **P0** Cost is the figure the agent program reports; providers billed by subscription may report none.

## 19. Brand and look

- **P0** Logo "Triad": three arcs around one centre, two blue (people) and one violet (the agent).
- **P0** A dense, calm work-tool look with light and dark themes; agents always in violet. Details in
  `docs/UI-SPEC.md`.
- **P0** Interface language English. **P2** Vietnamese.

## 20. Limits at a glance

| What | Limit |
| --- | --- |
| Browser session without use | 7 days |
| Machine connection without use | 7 days |
| Domain limit reaches open sessions | within 15 minutes |
| Machine connection code | 10 minutes, used once; 10 wrong codes per person per hour |
| Profile picture, workspace picture | 2 MB; PNG, JPEG, WebP |
| Workspace key | 2 to 10 letters, unique, never changes |
| Invitation | valid 7 days; 50 per workspace per day (proposal) |
| Display name, about text | 100 characters, 500 characters |
| Project key | 2 to 10 capital letters, unique in the workspace, never changes |
| Project name, project description | 80 characters, 2,000 characters |
| Status name | 1 to 30 characters, unique ignoring case |
| Statuses per workspace | 20; at least one per category |
| Issue title | 1 to 200 characters |
| Issues shown in one list | 500 |
| Description, comment | 20,000 characters |
| Attachment | 10 MB each; 10 per comment; 100 per issue; drafts kept 24 hours |
| Files an agent hands back | 10 per run |
| Skills | 20 per agent; 50,000 characters each |
| Agent chain (agents calling agents) | 3 hops |
| Agent names shown to an agent | 30 |
| Machine offline after | 90 seconds of silence |
| Run limits (default) | 60 minutes, 4 GB memory |

## 21. Open questions

- **Q1. v1 data:** start v2 with an empty database (assumed), or import v1 workspaces, issues and comments?
- **Q2. Windows:** is "WSL2 only" acceptable for v2.0?
- **Q3. Network:** open network for agents in v2.0 with the allow-list in P1 (assumed), or the allow-list from day
  one?
- **Q4. Provider sign-in inside the sandbox:** agent programs may need to refresh their sign-in while running. Allow
  each agent to update only its own provider's sign-in (assumed), or recommend API keys for machines that run
  agents?
- **Q5. My Issues:** answered on 2026-12-19: only issues assigned to or created by the person, and an "All issues" page
  (section 8.2).
- **Q6. Comments:** should people be able to edit or delete their comments in v2.0? (Deleting must also delete its
  files.)
- **Q7. Pi models:** Pi can use several AI services. Is the service chosen per agent (assumed) or per machine?
- **Q8. Mention depth:** keep 3 hops as a fixed rule, or make it a workspace setting?
