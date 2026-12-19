# Spec Delta

## MODIFIED Requirements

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
