# Spec Delta

## MODIFIED Requirements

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

## ADDED Requirements

### Requirement: The CLI does not delete a status that has issues
`orchestragent status delete` SHALL delete only a status without issues. For one that has issues it SHALL change nothing, say that the
status still has issues, and exit with an error code.

#### Scenario: Status in use
- **GIVEN** "Code review" has 4 issues
- **WHEN** an agent runs `orchestragent status delete "Code review" --workspace ACME`
- **THEN** nothing changes, standard error says that the status still has issues, and the exit code is an error
