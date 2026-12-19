# Spec Delta

## MODIFIED Requirements

### Requirement: Computers connect only through orchestragent login
The system SHALL give a machine its credentials only through `orchestragent login` approved in the web app. People
SHALL NOT be able to create, see or copy access tokens by hand.

#### Scenario: No token page
- **WHEN** a person looks through the app's settings
- **THEN** there is no page or action that creates an access token

#### Scenario: Computers page guide
- **WHEN** a person opens the Machines page of a workspace with no machine connected
- **THEN** the guide says to install the program, run `orchestragent login` and start it, and does not mention tokens

### Requirement: orchestragent logout
`orchestragent logout` SHALL end the machine's connection on the server, remove the stored credentials from the
machine, and remove the machine from the list. When the server cannot be reached it SHALL still remove the local
credentials and say that the server was not told.

#### Scenario: Logout
- **WHEN** a person runs `orchestragent logout`
- **THEN** the credentials stop working, the machine disappears from the Machines page, and the CLI prints that it
  is signed out

#### Scenario: Logout offline
- **WHEN** a person runs `orchestragent logout` while the server is unreachable
- **THEN** the local credentials are removed and the CLI says the machine stays listed until it is disconnected on
  the Machines page

### Requirement: Listing connected computers
The Machines page, reached from the sidebar of any workspace the person belongs to, SHALL list the person's own
connected machines with name, operating system, connected on and last used. The old address `/computers` SHALL lead
to the Machines page of the person's last opened workspace, or to the onboarding page when they have none.

#### Scenario: Own computers only
- **WHEN** a person opens the Machines page
- **THEN** they see their connected machines and none of another account's

#### Scenario: Old address
- **WHEN** a member of Acme opens `/computers`
- **THEN** the address is replaced by the Machines page of the workspace they opened last

### Requirement: Disconnecting a computer
A person SHALL be able to disconnect any of their machines from the Machines page. Its credentials SHALL stop
working at once, and the CLI SHALL then tell the user that it is no longer signed in and that `orchestragent login`
connects it again.

#### Scenario: Disconnected while running
- **WHEN** a person disconnects a machine whose daemon is running
- **THEN** its next call is refused, and the daemon stops claiming work and prints that it is signed out

#### Scenario: Another account's computer
- **WHEN** a person tries to disconnect a machine of another account
- **THEN** the system answers as if the machine did not exist
