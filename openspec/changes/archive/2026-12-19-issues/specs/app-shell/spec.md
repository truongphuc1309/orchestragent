# Spec Delta

## MODIFIED Requirements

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
