# app-shell Specification

## Purpose

Gives every workspace page the same frame: a sidebar to move between areas and workspaces, a top bar with the account
menu, and the states of that frame (collapsed, on a phone, loading), so people always know where they are and who they
are signed in as.

## Requirements

### Requirement: Workspace pages share one frame
Every page of a workspace SHALL show a sidebar and a top bar around the page. Only the page area SHALL scroll; the
sidebar SHALL scroll on its own; the browser window itself SHALL NOT scroll.

#### Scenario: Long page
- **WHEN** a page is taller than the window
- **THEN** the page area scrolls while the sidebar and the top bar stay in place

### Requirement: The sidebar lists the areas of the workspace
The sidebar SHALL show, in this order: the workspace switcher; My Issues, All issues, Inbox, Projects, Agents; a "Workspace" group
with Machines, Usage and Settings. Under Projects it SHALL list the active projects by name, each with its key; this list
can be folded. The entry of the current page SHALL be marked. Entries whose page does not exist yet SHALL be shown disabled
with a tooltip that says they are coming soon.

#### Scenario: Current page marked
- **WHEN** a person opens Settings > Members
- **THEN** "Settings" is marked in the sidebar

#### Scenario: Area not built yet
- **WHEN** a person points at or focuses "Inbox" before the inbox exists
- **THEN** the entry cannot be opened and its tooltip says it is coming soon

#### Scenario: Projects in the sidebar
- **GIVEN** Acme with the active projects Website (`WEB`) and Operations (`OPS`) and one archived project
- **WHEN** a member opens any page of Acme
- **THEN** Operations `OPS` and Website `WEB` are listed under Projects, and the archived one is not

#### Scenario: Project list folded
- **WHEN** a person folds the list under Projects and loads the page again
- **THEN** the list is still folded, and "Projects" still opens the Projects page

#### Scenario: Collapsed sidebar
- **WHEN** the sidebar is collapsed
- **THEN** only the icon of Projects shows, without the list

#### Scenario: Two lists of issues
- **WHEN** a person opens All issues
- **THEN** "All issues" is marked in the sidebar and "My Issues" is not

### Requirement: The workspace switcher changes and creates workspaces
The switcher SHALL show the current workspace's picture and name. Its menu SHALL list every workspace of the person,
with a tick on the current one, and "Create workspace". Choosing a workspace SHALL open its My Issues and make it the
last opened workspace.

#### Scenario: Switch
- **WHEN** a member of Acme and Studio Nine chooses Studio Nine in the switcher while on Acme
- **THEN** My Issues of Studio Nine opens and the switcher shows Studio Nine

#### Scenario: Create from the switcher
- **WHEN** a person chooses "Create workspace"
- **THEN** a dialog asks for the name and the key, with the same rules as on the onboarding page

### Requirement: The sidebar can be collapsed
A "Collapse sidebar" button SHALL shrink the sidebar to icons only; each icon SHALL keep its name as a tooltip and as
its accessible name, and the inbox count SHALL stay visible as a badge. The browser SHALL remember the choice.

#### Scenario: Collapse and reload
- **WHEN** a person collapses the sidebar and reloads the page
- **THEN** the sidebar is still collapsed, and "Expand sidebar" opens it again

### Requirement: The sidebar invites to connect a machine
When the workspace has no online machine, the bottom of the sidebar SHALL show "No machine online" with a "Connect a
machine" link to the Machines page.

#### Scenario: No machine online
- **WHEN** a member opens a workspace in which no machine is online
- **THEN** the sidebar shows "Connect a machine", which opens the Machines page with the connection guide

### Requirement: The top bar shows where the person is
The top bar SHALL show the page's breadcrumb, a search field and a "Create issue" button, a theme switch and the
account menu. The search field SHALL be shown disabled until searching exists.

#### Scenario: Disabled until available
- **WHEN** a person points at the disabled search field
- **THEN** nothing opens, and a tooltip says that search is coming soon

#### Scenario: Create issue
- **WHEN** a person chooses "Create issue" on any page of the workspace
- **THEN** the dialog for a new issue opens over that page

#### Scenario: Theme switch
- **WHEN** a person chooses the theme switch
- **THEN** the app switches between light and dark at once and keeps the choice after a reload

### Requirement: The account menu says who is signed in
Choosing the avatar in the top bar SHALL open a menu with the person's picture, name and email, their role and the
current workspace's name, and the entries Profile, Settings, Dark theme or Light theme, and Sign out. It SHALL work
with the keyboard.

#### Scenario: Account menu
- **WHEN** Ana, owner of Acme, opens the account menu
- **THEN** it shows "Ana Silva", "ana@acme.dev", "Owner" and "Acme workspace", then Profile, Settings, Dark theme and
  Sign out

#### Scenario: Keyboard
- **WHEN** a person focuses the avatar, presses Enter, then the arrow keys and Enter on "Sign out"
- **THEN** the person is signed out, without using a mouse

### Requirement: The frame works on a phone
Below 768 pixels wide the sidebar SHALL be hidden and SHALL open as a drawer over the page from a menu button in the top
bar; the drawer SHALL close with its close button, the Escape key, a tap outside it, or when a page is chosen.

#### Scenario: Drawer
- **WHEN** a person on a 390 pixel wide screen taps the menu button and then "Machines"
- **THEN** the drawer opens over the page, then closes and the Machines page shows

### Requirement: The frame shows loading and errors without blanks
While the workspace is loading, the sidebar, the top bar and the page SHALL show placeholders. If the workspace cannot
be loaded because of a temporary problem, the page SHALL say so with "Try again" and SHALL NOT sign the person out.

#### Scenario: Temporary failure
- **WHEN** the server answers that it is temporarily unavailable while a workspace opens
- **THEN** the page shows an error with "Try again", and the person stays signed in
