# workspaces Specification

## Purpose

Lets a team have its own space in Orchestragent: creating a workspace with a fixed key that is its address, editing its
name and picture, landing on the last workspace opened, and hiding a workspace completely from people outside it.

## Requirements

### Requirement: Anyone signed in can create a workspace
The system SHALL let any signed-in person create a workspace with a name (1 to 100 characters) and a key. The person
who creates it SHALL become its only owner.

#### Scenario: First workspace
- **WHEN** a signed-in person with no workspace creates "Acme" with the key `ACME`
- **THEN** the workspace exists, the person is its owner, and they can open it at `/w/acme`

#### Scenario: Another workspace from the switcher
- **GIVEN** a person who is already a member of a workspace
- **WHEN** they choose "Create workspace" in the workspace switcher and create "Studio Nine"
- **THEN** they own both workspaces and the app opens Studio Nine

#### Scenario: Missing name
- **WHEN** a person tries to create a workspace without a name
- **THEN** nothing is created and the form says "Workspace name is required."

### Requirement: The workspace key is a fixed, unique address
A workspace key SHALL be 2 to 10 letters A to Z, unique among all workspaces ignoring case, and SHALL never change. The
key SHALL be the workspace's address (`/w/<key in lower case>`). The key SHALL NOT be used in issue IDs.

#### Scenario: Key suggested from the name
- **WHEN** a person types the name "Studio Nine" and has not edited the key
- **THEN** the key field shows `SN`, and the person can still change it before creating

#### Scenario: Key already taken
- **GIVEN** a workspace with the key `ACME`
- **WHEN** someone creates a workspace with the key `acme`
- **THEN** nothing is created and the form says "This key is already taken."

#### Scenario: Wrong key shape
- **WHEN** someone sends the key `A`, `ACME1`, `ÉCOLE` or a key of 11 letters
- **THEN** nothing is created and the answer says the key must be 2 to 10 capital letters

#### Scenario: Key cannot be edited
- **WHEN** an owner opens Settings > Information
- **THEN** the key is shown read only with the workspace address, and no request can change it

### Requirement: Owners and admins edit the workspace name and picture
Owners and admins SHALL be able to change the workspace name and set or remove its picture (PNG, JPEG or WebP, at most
2 MB, real type checked). Members SHALL see the same information read only. Without a picture the workspace SHALL be
shown by the first letter of its name on the primary colour.

#### Scenario: Rename
- **WHEN** an admin renames "Acme" to "Acme Labs" and saves
- **THEN** the switcher, the account menu and the Information page show "Acme Labs" without a reload, and the address
  stays `/w/acme`

#### Scenario: Member cannot edit
- **WHEN** a member opens Settings > Information, or sends a rename request
- **THEN** the page shows the fields read only, and the request is refused with "forbidden"

#### Scenario: Picture of the wrong type
- **WHEN** an owner uploads an SVG file renamed to `logo.png`
- **THEN** it is refused and the previous picture stays

#### Scenario: Picture only for members
- **WHEN** a person who is not a member of Acme requests the address of Acme's picture
- **THEN** the answer is "not found"

### Requirement: The Information page describes the workspace
Settings > Information SHALL show the picture, name and key, an overview (members and pending invitations, projects,
open issues, agents, machines, each with a short detail) and details (owner, creation date, key, address). Counts of
areas that do not exist yet SHALL show 0.

#### Scenario: Overview of a new workspace
- **WHEN** the owner of a workspace created a minute ago with one pending invitation opens Settings > Information
- **THEN** the overview shows 1 member with "1 invitation pending", and 0 for projects, issues, agents and machines

### Requirement: Outsiders cannot tell that a workspace exists
Every page and request of a workspace SHALL answer "not found" to a signed-in person who is not a member, exactly as for
a key that does not exist. Membership SHALL be checked on every request, so a removed member loses access at once.

#### Scenario: Outsider opens the address
- **WHEN** a signed-in person who is not a member opens `/w/acme`
- **THEN** they see "Workspace not found" with a button to go to their own workspace, the same page as for `/w/globex`
  that does not exist

#### Scenario: Outsider calls the API
- **WHEN** a non-member requests the members of Acme or renames it
- **THEN** the answer is "not found", never "forbidden"

#### Scenario: Removed while the page is open
- **GIVEN** a member who has Acme open in the browser
- **WHEN** an owner removes them and they click anything in Acme
- **THEN** the request is refused as "not found" and they see "Workspace not found"

### Requirement: People land on the workspace they opened last
After signing in, and when opening the app's root address, a person with workspaces SHALL land on My Issues of the
workspace they opened last, on any browser. A person with no workspace SHALL land on the onboarding page.

#### Scenario: Two workspaces
- **GIVEN** a person who opened Studio Nine after Acme
- **WHEN** they sign in on another browser
- **THEN** they land on `/w/sn/issues`

#### Scenario: Last workspace left
- **GIVEN** a person whose last opened workspace removed them, and who is still a member of Acme
- **WHEN** they open the app's root address
- **THEN** they land on My Issues of Acme

#### Scenario: No workspace
- **WHEN** a signed-in person who belongs to no workspace opens the app's root address
- **THEN** they land on the onboarding page

#### Scenario: Workspace address without a page
- **WHEN** a member opens `/w/acme`
- **THEN** the address is replaced by `/w/acme/issues`
