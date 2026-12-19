# Spec Delta

## ADDED Requirements

### Requirement: Listing workspaces from the CLI
`orchestragent workspace list` SHALL print the key, name and role of every workspace the signed-in person belongs to, the
one opened last in the web app first, and no other workspace.

#### Scenario: Two workspaces
- **GIVEN** a person who owns Acme (`ACME`), is a member of Studio Nine (`SN`), and opened Studio Nine last
- **WHEN** they run `orchestragent workspace list` on a connected machine
- **THEN** it prints `SN`, Studio Nine, member, then `ACME`, Acme, owner, and exits successfully

#### Scenario: No workspace
- **WHEN** a person who belongs to no workspace runs `orchestragent workspace list`
- **THEN** it says they are not a member of any workspace and exits successfully

#### Scenario: Removed from a workspace
- **GIVEN** a person whom an owner has just removed from Acme
- **WHEN** they run `orchestragent workspace list`
- **THEN** Acme is not in the list

### Requirement: Viewing one workspace from the CLI
`orchestragent workspace view <KEY>` SHALL print the workspace's name, key, the person's role, creation date, owners, and
the counts of members, pending invitations, projects, open issues, agents and machines online. The key SHALL be matched
ignoring case. The counts SHALL equal those of Settings > Information.

#### Scenario: View by key
- **GIVEN** a member of Acme, which has 3 members and 1 pending invitation
- **WHEN** they run `orchestragent workspace view acme`
- **THEN** it prints Acme with its key `ACME`, their role, the creation date, its owners, 3 members and 1 pending invitation

#### Scenario: Not a member
- **GIVEN** Acme exists and the person is not a member, and no workspace has the key `GLOBEX`
- **WHEN** they run `orchestragent workspace view ACME` and `orchestragent workspace view GLOBEX`
- **THEN** both say that the workspace was not found, in the same words, and exit with an error code

#### Scenario: Key missing
- **WHEN** a person runs `orchestragent workspace view` without a key
- **THEN** it explains the usage and exits with an error code, without asking for a key

### Requirement: Listing the members of a workspace from the CLI
`orchestragent workspace members <KEY>` SHALL print the name, email address, role and joining date of every member of the
workspace: owners first, then admins, then members, each by joining date. Any member of the workspace SHALL be able to
list them, as in the web app. The key SHALL be matched ignoring case.

#### Scenario: Members of Acme
- **GIVEN** Acme, owned by Ada, which Lena joined later as a member
- **WHEN** Lena runs `orchestragent workspace members acme`
- **THEN** it prints Ada as owner and then Lena as member, each with email address and joining date

#### Scenario: Members as JSON
- **WHEN** an agent runs `orchestragent workspace members ACME --json`
- **THEN** standard output is a JSON array with the user ID, name, email address, role and joining date of each member

#### Scenario: Members of someone else's workspace
- **WHEN** a person who is not a member of Acme runs `orchestragent workspace members ACME`
- **THEN** it says that the workspace was not found, in the same words as for a key that does not exist, and exits with an
  error code

### Requirement: Workspace commands can be read by programs
With `--json`, the workspace commands SHALL print exactly one JSON document to standard output and nothing else there.
Messages and errors SHALL go to standard error, a failure SHALL exit with an error code, and no command SHALL wait for
input.

#### Scenario: List as JSON
- **WHEN** an agent runs `orchestragent workspace list --json`
- **THEN** standard output is a JSON array with the ID, key, name, role and creation date of each workspace

#### Scenario: No workspace as JSON
- **WHEN** a person who belongs to no workspace runs `orchestragent workspace list --json`
- **THEN** standard output is an empty JSON array

#### Scenario: Failure with JSON
- **WHEN** an agent runs `orchestragent workspace view GLOBEX --json` and there is no such workspace
- **THEN** standard output is empty, standard error says it was not found, and the exit code is an error

### Requirement: Workspace commands need a connected machine
The workspace commands SHALL use the machine's sign-in from `orchestragent login`. Without one, or when it is refused,
they SHALL print "Not signed in: run orchestragent login" and exit with an error code. A temporary server problem SHALL
NOT sign the machine out.

#### Scenario: Not signed in
- **WHEN** `orchestragent workspace list` runs on a machine without credentials
- **THEN** it prints "Not signed in: run orchestragent login" to standard error and exits with an error code

#### Scenario: Server temporarily unavailable
- **WHEN** the server keeps answering "temporarily unavailable"
- **THEN** the command tries again a few times, then fails with that reason, and the machine stays signed in

### Requirement: The CLI only views workspaces
The CLI SHALL offer no command that creates or changes a workspace, its members or its invitations, and a machine's
sign-in SHALL NOT be accepted for such a change. Viewing SHALL NOT change which workspace counts as opened last.

#### Scenario: No changing commands
- **WHEN** a person reads `orchestragent workspace --help`
- **THEN** it lists only `list`, `view` and `members`

#### Scenario: Change with a machine's sign-in
- **WHEN** a request to rename Acme carries the sign-in of a machine of Acme's owner and no browser session
- **THEN** it is refused as signed out and the name stays

#### Scenario: Landing workspace unchanged
- **GIVEN** a person who opened Studio Nine last
- **WHEN** they run `orchestragent workspace view ACME` and then open the app's root address
- **THEN** they land on Studio Nine
