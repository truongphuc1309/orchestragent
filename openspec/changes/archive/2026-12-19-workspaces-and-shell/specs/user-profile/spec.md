# Spec Delta

## MODIFIED Requirements

### Requirement: A person can open their profile
The system SHALL give every signed-in person a Profile page, reachable from the account menu and from Settings > Profile
of any workspace they belong to, showing their picture, name, about text and email. It SHALL show only the profile of
the person who is signed in. The old address `/profile` SHALL lead to Settings > Profile of the person's last opened
workspace, or to the onboarding page when they have none.

#### Scenario: Opening the profile from the account menu
- **WHEN** a signed-in person chooses "Profile" in the account menu
- **THEN** the Profile page shows their current picture, name, about text and email

#### Scenario: Opening the profile from the settings
- **WHEN** a member of Acme opens Settings and chooses Profile
- **THEN** the same Profile page shows, with Profile marked in the settings menu

#### Scenario: Not signed in
- **WHEN** a signed-out person opens the address of the Profile page
- **THEN** they are asked to sign in, and land on the Profile page afterwards

#### Scenario: Old address
- **WHEN** a member of Acme opens `/profile`
- **THEN** the address is replaced by Settings > Profile of the workspace they opened last

#### Scenario: Profile cannot be loaded
- **WHEN** the profile cannot be loaded because the server cannot be reached
- **THEN** the page shows an error with a way to try again, and no empty form that could be saved
