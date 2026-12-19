# Spec Delta

## MODIFIED Requirements

### Requirement: The Information page describes the workspace
Settings > Information SHALL show the picture, name and key, an overview (members and pending invitations, projects,
open issues, agents, machines, each with a short detail) and details (owner, creation date, key, address). The number of
projects SHALL count the active ones, with the archived ones as its detail. Counts of areas that do not exist yet SHALL
show 0.

#### Scenario: Overview of a new workspace
- **WHEN** the owner of a workspace created a minute ago with one pending invitation opens Settings > Information
- **THEN** the overview shows 1 member with "1 invitation pending", and 0 for projects, issues, agents and machines

#### Scenario: Active and archived projects
- **GIVEN** a workspace with 3 active projects and 1 archived project
- **WHEN** a member opens Settings > Information
- **THEN** the overview shows 3 projects with "1 archived"
