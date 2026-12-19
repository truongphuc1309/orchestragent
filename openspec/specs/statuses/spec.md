# statuses Specification

## Purpose

Statuses are the steps an issue moves through. Each workspace names, colours and orders its own, and a category tells the
workflow what each one means. This covers managing them in the web app and with the orchestragent program.

## Requirements

### Requirement: A workspace starts with three statuses
Every workspace SHALL have statuses from its first use: To do (grey, category To do), In Progress (blue, category In
progress) and Done (green, category Done), until its admins change them. This SHALL include workspaces created before
statuses existed.

#### Scenario: First look
- **WHEN** a member opens Settings > Statuses of a workspace whose statuses nobody has changed
- **THEN** it shows To do, In Progress and Done, each in its category

#### Scenario: Two people at the same moment
- **WHEN** two members ask for the statuses of a new workspace at the same time
- **THEN** both get the same three statuses, and there is one of each

### Requirement: A status has a name, a colour and a category
A status SHALL have a name (one line, 1 to 30 characters, unique in the workspace ignoring case), one of nine colours (grey,
blue, green, yellow, red, purple, orange, teal, pink) and one category (To do, In progress, Done).

#### Scenario: Name already used
- **WHEN** an admin creates a status "in progress" while "In Progress" exists
- **THEN** it is refused, saying that the name is already used

#### Scenario: Two admins, one name
- **WHEN** two admins create a status "Code review" at the same moment
- **THEN** one status is created and the other request is refused, saying that the name is already used

#### Scenario: Change only the case
- **WHEN** an admin renames "Code review" to "Code Review"
- **THEN** the new name is saved

### Requirement: Admins and owners create and edit statuses
An owner or admin SHALL be able to create a status, and to change the name, colour and category of one. A new status, and one
that changes category, SHALL be placed last in its category. A workspace SHALL have at most 20 statuses.

#### Scenario: Add a status
- **WHEN** an admin adds "Code review", purple, to the category In progress
- **THEN** it is listed after In Progress

#### Scenario: Too many
- **GIVEN** a workspace with 20 statuses
- **WHEN** an admin adds one more
- **THEN** it is refused, saying that a workspace can have at most 20 statuses

### Requirement: Every category keeps a status
The last status of a category SHALL NOT be deleted or moved to another category, also when two people change statuses at the
same moment.

#### Scenario: Delete the last one
- **WHEN** an admin deletes Done while it is the only status in the category Done
- **THEN** it is refused, saying that every category needs at least one status

#### Scenario: Move the last one to another category
- **WHEN** an admin changes the category of the only status in To do
- **THEN** it is refused for the same reason

#### Scenario: Two deletes at once
- **GIVEN** exactly two statuses in the category In progress
- **WHEN** two admins each delete a different one at the same moment
- **THEN** one is deleted and the other delete is refused

### Requirement: Statuses are ordered inside their category
Statuses SHALL be ordered by category (To do, In progress, Done) and then by their place in it. An owner or admin SHALL be able
to move a status one place up or down inside its category. Moving the first one up or the last one down SHALL change nothing.

#### Scenario: Move up
- **GIVEN** In Progress, then Code review, in the category In progress
- **WHEN** an admin moves Code review up
- **THEN** everyone who loads the statuses sees Code review before In Progress

#### Scenario: Edge of the category
- **WHEN** an admin moves the first status of Done up
- **THEN** it stays the first of Done, and does not enter In progress

### Requirement: Statuses can be deleted
An owner or admin SHALL be able to delete a status that is not the last of its category. The web app SHALL ask for
confirmation first and, when the status has issues, for another status of the workspace that they move to. Without one the
deletion SHALL be refused. Issues of archived projects SHALL move too.

#### Scenario: Delete
- **WHEN** an admin deletes "Code review" and confirms
- **THEN** it is gone and the order of the others stays

#### Scenario: Delete a status that has issues
- **GIVEN** "Code review" has 4 issues
- **WHEN** an admin deletes it and chooses In Progress for its issues
- **THEN** "Code review" is gone and the 4 issues are in In Progress

#### Scenario: No choice made
- **WHEN** a request deletes a status that has issues without naming another one
- **THEN** it is refused, saying that the status still has issues, and nothing changes

#### Scenario: Issue created at the same moment
- **WHEN** an admin deletes a status while a member creates an issue in it
- **THEN** either the issue moves to the chosen status, or its creation is refused because the status was not found

### Requirement: Members only see statuses
Every member of a workspace SHALL be able to see its statuses. A member who is neither owner nor admin SHALL NOT be able to
change them, whether in the web app or with a command, and the web app SHALL NOT offer it to them.

#### Scenario: Member in the settings
- **WHEN** a plain member opens Settings > Statuses
- **THEN** the statuses are listed without buttons that change them, with a note that owners and admins manage them

#### Scenario: Member sends a change anyway
- **WHEN** a plain member's request or command creates, edits, moves or deletes a status
- **THEN** it is refused, saying that only owners and admins can do this, and nothing changes

#### Scenario: Outsider
- **WHEN** a person who is not a member of Acme asks for its statuses
- **THEN** the answer is the same "not found" as for a workspace that does not exist

### Requirement: The Statuses page explains categories
Settings > Statuses SHALL show the statuses grouped by category with colour, name and number of issues, and SHALL explain what
each category means. It SHALL have its own loading and error states.

#### Scenario: Colour not the only sign
- **WHEN** a person chooses a colour with the keyboard or a screen reader
- **THEN** each of the nine colours has a name and the chosen one is announced

### Requirement: Viewing statuses from the CLI
`orchestragent status list` SHALL print name, category, colour and number of issues of every status of the workspace, in the
order of the Statuses page.

#### Scenario: List
- **WHEN** a member runs `orchestragent status list --workspace ACME` in a workspace with the starting statuses
- **THEN** it prints To do, In Progress and Done, in this order

### Requirement: Changing statuses from the CLI
`orchestragent status create`, `edit`, `move` and `delete` SHALL do what the web app does, with the same rules and the role of
the person who connected the machine, and print the result. They SHALL find a status by its name, ignoring case, and `delete`
SHALL NOT ask for confirmation.

#### Scenario: Agent adds a status and moves it
- **GIVEN** an admin's connected machine and `ORCHESTRAGENT_WORKSPACE=ACME`
- **WHEN** an agent runs `orchestragent status create --name "Code review" --color purple --category in_progress` and then
  `orchestragent status move "code review" up`
- **THEN** Code review is before In Progress, in the web app too

#### Scenario: Unknown colour
- **WHEN** an agent creates a status with `--color magenta`
- **THEN** the command lists the nine colours, exits with code 2 and sends nothing

#### Scenario: Unknown name
- **WHEN** an agent deletes a status whose name does not exist
- **THEN** it says that the status was not found and exits with an error code

### Requirement: Status commands name their workspace
The status commands SHALL take the workspace's key from `--workspace`, else from `ORCHESTRAGENT_WORKSPACE`. Without either they
SHALL explain the usage and exit with code 2. They SHALL NOT guess the workspace or remember it between commands.

#### Scenario: No workspace named
- **WHEN** a person runs `orchestragent status list` without naming a workspace
- **THEN** it explains the usage and exits with code 2

### Requirement: Status commands can be used by programs
With `--json`, a status command SHALL print exactly one JSON document to standard output. Messages and errors SHALL go to
standard error, a failure SHALL exit with an error code and leave standard output empty, and no command SHALL wait for
input.

#### Scenario: List as JSON
- **WHEN** an agent runs `orchestragent status list --json --workspace ACME`
- **THEN** standard output is a JSON array with ID, name, colour, category and number of issues of each status, in order

### Requirement: A status change is sent once
A status command that changes something SHALL NOT send the change again by itself when the server gives no usable answer. It
SHALL say that the change may have been applied and how to check, exit with an error code, and keep the machine signed in.

#### Scenario: No answer to a move
- **WHEN** the connection breaks after `status move` sent its request
- **THEN** the status is not moved a second time, and the command points to `status list`

### Requirement: The CLI does not delete a status that has issues
`orchestragent status delete` SHALL delete only a status without issues. For one that has issues it SHALL change nothing, say that the
status still has issues, and exit with an error code.

#### Scenario: Status in use
- **GIVEN** "Code review" has 4 issues
- **WHEN** an agent runs `orchestragent status delete "Code review" --workspace ACME`
- **THEN** nothing changes, standard error says that the status still has issues, and the exit code is an error
