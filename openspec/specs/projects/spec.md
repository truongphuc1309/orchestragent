# projects Specification

## Purpose

Projects group the issues of a workspace under a short key that never changes. This covers creating, editing, archiving
and restoring them, in the web app and with the orchestragent program.

## Requirements

### Requirement: Admins and owners create projects
An owner or admin of a workspace SHALL be able to create a project with a name (one line, 1 to 80 characters), a key and an
optional description (up to 2,000 characters). A new workspace SHALL have no project.

#### Scenario: First project
- **GIVEN** a workspace without projects
- **WHEN** an admin creates "Website" with the key `WEB`
- **THEN** the project is listed with its name, key, creation date and 0 issues

#### Scenario: Missing name
- **WHEN** an admin creates a project with an empty name
- **THEN** it is refused, saying that the name must be 1 to 80 characters, and nothing is created

### Requirement: The project key is fixed and unique in its workspace
A project key SHALL be 2 to 10 letters from A to Z, kept in capitals and unique in its workspace, archived projects
included. No action SHALL change it. The web form SHALL suggest a key from the name until the person edits it.

#### Scenario: Key suggested from the name
- **WHEN** an admin types "Mobile App" as the name of a new project
- **THEN** the form suggests a key made of letters of the name and says that it cannot be changed later

#### Scenario: Key already taken
- **GIVEN** an archived project with the key `WEB`
- **WHEN** an admin creates a project with the key `web` in the same workspace
- **THEN** it is refused, saying that the key is already taken

#### Scenario: Same key in another workspace
- **GIVEN** Acme has a project `WEB`
- **WHEN** an owner of Studio Nine creates a project `WEB` there
- **THEN** it is created

#### Scenario: Wrong key shape
- **WHEN** an admin creates a project with the key `W1`
- **THEN** it is refused, saying that the key must be 2 to 10 letters from A to Z

### Requirement: Admins and owners edit a project
An owner or admin SHALL be able to change the name and the description of a project that is not archived. A value that is
not given SHALL stay as it is, and an empty description SHALL clear it.

#### Scenario: Change only the description
- **WHEN** an admin changes only the description of `WEB`
- **THEN** the new description is saved and the name and key stay

### Requirement: Projects are archived and restored
An owner or admin SHALL be able to archive and restore a project. An archived project SHALL stay readable, be left out of
the sidebar, and refuse edits until it is restored. Archiving an archived project or restoring an active one SHALL succeed
and change nothing.

#### Scenario: Archive
- **WHEN** an admin archives `WEB`
- **THEN** it leaves the sidebar, and the Projects page shows it after the active projects, marked "Archived"

#### Scenario: Edit while archived
- **WHEN** an admin renames an archived project
- **THEN** it is refused, saying that the project is archived and must be restored first

#### Scenario: Restore
- **WHEN** an admin restores `WEB`
- **THEN** it is back in the sidebar with the same key, name and description

### Requirement: Members only see projects
Every member of a workspace SHALL be able to see all its projects. A member who is neither owner nor admin SHALL NOT be
able to change them, whether in the web app or with a command, and the web app SHALL NOT offer it to them.

#### Scenario: Member on the Projects page
- **WHEN** a plain member opens the Projects page
- **THEN** the projects are listed, without "New project" and without a row menu

#### Scenario: Member sends a change anyway
- **WHEN** a plain member's request or command creates, edits, archives or restores a project
- **THEN** it is refused, saying that only owners and admins can do this, and nothing changes

#### Scenario: Role lowered a moment ago
- **GIVEN** an admin whose role has just been changed to member
- **WHEN** their connected machine archives a project
- **THEN** it is refused

#### Scenario: Outsider
- **WHEN** a person who is not a member of Acme asks for its projects
- **THEN** the answer is the same "not found" as for a workspace that does not exist

### Requirement: The Projects page lists the projects
The Projects page SHALL list name, key, number of issues and creation date of each project, active ones first, each group by
name. It SHALL have its own loading, empty and error states.

#### Scenario: No project yet
- **WHEN** an owner opens the Projects page of a workspace without projects
- **THEN** it says that there are none yet and offers to create one

#### Scenario: Temporary failure
- **WHEN** the projects cannot be loaded
- **THEN** the page says so and offers "Try again"

### Requirement: Each project has a page
Each project SHALL have a page at an address that contains its key, in any case, showing its name, key, description
and issues, and an "Archived" notice when it is archived.

#### Scenario: Open from the sidebar
- **WHEN** a member chooses Website in the sidebar
- **THEN** the page of `WEB` opens and the entry is marked

#### Scenario: Unknown key
- **WHEN** a member opens the address of a project that does not exist in the workspace
- **THEN** the page says that the project was not found, inside the workspace frame

#### Scenario: Issues of an archived project
- **WHEN** a member opens the page of an archived project
- **THEN** its issues are listed and can be opened, without controls that change them and without "Create issue"

### Requirement: Viewing projects from the CLI
`orchestragent project list` SHALL print key, name and state of every project of the workspace in the order of the Projects
page. `orchestragent project view <KEY>` SHALL print one project with its description, creation date and number of issues.
The key SHALL be matched ignoring case.

#### Scenario: List
- **GIVEN** Acme with `WEB` (active) and `LEG` (archived)
- **WHEN** a member runs `orchestragent project list --workspace acme`
- **THEN** it prints `WEB` as active, then `LEG` as archived

#### Scenario: Unknown project
- **WHEN** a member runs `orchestragent project view NOPE --workspace ACME`
- **THEN** it says that the project was not found and exits with an error code

### Requirement: Changing projects from the CLI
`orchestragent project create`, `edit`, `archive` and `restore` SHALL do what the web app does, with the same rules and the
role of the person who connected the machine, and print the resulting project.

#### Scenario: Agent creates a project
- **GIVEN** an admin's connected machine
- **WHEN** an agent there runs `orchestragent project create --name "Website" --key WEB --workspace ACME`
- **THEN** the project exists, the command prints it, and the admin sees it in the web app after loading the page

#### Scenario: Edit without a change
- **WHEN** `orchestragent project edit WEB --workspace ACME` runs without a name or a description
- **THEN** it explains the usage, exits with code 2 and sends nothing

### Requirement: Project commands name their workspace
The project commands SHALL take the workspace's key from `--workspace`, else from `ORCHESTRAGENT_WORKSPACE`. Without either
they SHALL explain the usage and exit with code 2. They SHALL NOT guess the workspace or remember it between commands.

#### Scenario: Option wins
- **GIVEN** `ORCHESTRAGENT_WORKSPACE=SN`
- **WHEN** a person runs `orchestragent project list --workspace ACME`
- **THEN** it lists the projects of Acme

#### Scenario: No workspace named
- **GIVEN** a person who belongs to exactly one workspace
- **WHEN** they run `orchestragent project list` without naming it
- **THEN** it explains the usage and exits with code 2

#### Scenario: Not a member
- **WHEN** a person names a workspace they do not belong to, or one that does not exist
- **THEN** both say that the workspace was not found, in the same words, and exit with an error code

### Requirement: Project commands can be used by programs
With `--json`, a project command SHALL print exactly one JSON document to standard output. Messages and errors SHALL go to
standard error, a failure SHALL exit with an error code and leave standard output empty, and no command SHALL wait for
input.

#### Scenario: Created project as JSON
- **WHEN** an agent creates a project with `--json`
- **THEN** standard output is one JSON object with the project's ID, key, name, description, state and creation date

#### Scenario: Refused change
- **WHEN** an agent of a plain member creates a project with `--json`
- **THEN** standard output is empty, standard error gives the reason, and the exit code is an error

### Requirement: A project change is sent once
A project command that changes something SHALL NOT send the change again by itself when the server gives no usable answer. It
SHALL say that the change may have been applied and how to check, exit with an error code, and keep the machine signed in.

#### Scenario: Connection lost while creating
- **WHEN** the connection breaks after `project create` sent its request
- **THEN** the request is not repeated, and the command says that the project may exist and points to `project list`
