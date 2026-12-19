# computer-connection Specification

## Purpose

Lets a person connect a computer that runs the Orchestragent CLI to their account by signing in through the web
app, so that no access token is ever created or pasted by hand, keeps that connection alive while it is used, and
lets the person see, check and end their computers' connections.

## Requirements

### Requirement: Computers connect only through orchestragent login
The system SHALL give a machine its credentials only through `orchestragent login` approved in the web app. People
SHALL NOT be able to create, see or copy access tokens by hand.

#### Scenario: No token page
- **WHEN** a person looks through the app's settings
- **THEN** there is no page or action that creates an access token

#### Scenario: Computers page guide
- **WHEN** a person opens the Machines page of a workspace with no machine connected
- **THEN** the guide says to install the program, run `orchestragent login` and start it, and does not mention tokens

### Requirement: Starting a connection request
`orchestragent login` SHALL obtain a connection code valid for 10 minutes and show a link to the app's device page
with the code already in it, plus the code itself. When the computer can open a browser, the CLI SHALL open it.

#### Scenario: Computer with a browser
- **WHEN** a person runs `orchestragent login` on a laptop
- **THEN** the browser opens the device page with the code filled in, and the terminal shows the link, the code and
  "Waiting for approval..."

#### Scenario: Computer without a browser
- **WHEN** a person runs `orchestragent login` over SSH on a server without a browser
- **THEN** the terminal shows the link with the code in it and the code, and waits

### Requirement: Connection codes are hard to mistype and to guess
A connection code SHALL be 8 characters from an alphabet without look-alike characters, shown as two groups of
four, used once. Typed codes SHALL ignore case and the dash, and wrong entries SHALL be limited per account.

#### Scenario: Code typed by hand
- **WHEN** a person types `wdjbmjht` for the code `WDJB-MJHT`
- **THEN** the request is found

#### Scenario: Guessing codes
- **WHEN** a signed-in account enters more wrong connection codes than the limit allows
- **THEN** further entries are refused for a while, even correct ones

### Requirement: The approval screen is always shown
Approving SHALL require a signed-in person and an explicit Approve on a screen showing the computer's name,
operating system, CLI version, network address, the code to compare with the terminal, and a warning to approve only
a login the person started. Opening the link SHALL NOT approve anything.

#### Scenario: Signed-out person opens the link
- **WHEN** a signed-out person opens the device link
- **THEN** they sign in with Google and then see the approval screen for that code

#### Scenario: Signed-in person opens the link
- **WHEN** a signed-in person opens the device link
- **THEN** the approval screen is shown and nothing is approved until they press Approve

#### Scenario: Someone else's computer
- **GIVEN** an attacker ran `orchestragent login` and sent the link to a victim
- **WHEN** the victim opens it
- **THEN** the approval screen shows the attacker's computer name and network address and the warning, and nothing
  is connected without the victim's Approve

#### Scenario: Deny
- **WHEN** the person presses Deny
- **THEN** the request ends and the CLI reports that the request was denied

### Requirement: Approval connects the computer at once
Pressing Approve SHALL connect the computer without any further step: no code, no email.

#### Scenario: Approve
- **WHEN** a signed-in person presses Approve for a pending request
- **THEN** the page says the computer is connected, and no email is sent

### Requirement: The CLI receives its credentials once
After approval, the CLI SHALL receive the computer's credentials exactly once, store them in the system keyring or a
file readable only by the user, and print the account it is signed in as. The browser SHALL never show them.

#### Scenario: Successful login
- **WHEN** the person approves the request
- **THEN** the CLI prints "Signed in as" with the account email and exits successfully

#### Scenario: Second exchange of the same request
- **WHEN** the same connection request is exchanged a second time
- **THEN** the system refuses it and issues no credentials

#### Scenario: Credentials never shown in the browser
- **WHEN** the person approves the request
- **THEN** the approval page does not show any credential

### Requirement: Failure cases of a connection request
The CLI SHALL stop with a clear message when the request expires or is denied, SHALL slow down when told it asks too
often, and SHALL keep waiting through short network errors until the request expires.

#### Scenario: Expired request
- **WHEN** nobody approves the request within 10 minutes
- **THEN** the CLI says the code expired and to run `orchestragent login` again

#### Scenario: Approving an expired request
- **WHEN** a person presses Approve after the request expired
- **THEN** the page says the code expired and nothing is connected

#### Scenario: Asking too often
- **WHEN** the CLI asks for the result faster than allowed
- **THEN** the system tells it to slow down and the CLI waits longer between requests

### Requirement: A computer stays connected while it is used
A computer's connection SHALL renew itself while the CLI uses it at least once every 7 days. After 7 days without
use, the person SHALL run `orchestragent login` again. The domain limit of `user-sign-in` applies at each renewal.

#### Scenario: Daemon running for weeks
- **WHEN** `orchestragent start` runs without stopping for a month
- **THEN** it keeps working without a new login

#### Scenario: Computer off for more than 7 days
- **WHEN** a computer is switched on again 8 days after its last use and `orchestragent start` runs
- **THEN** the CLI says it is signed out and that `orchestragent login` connects it again

#### Scenario: Replayed credentials of a computer
- **GIVEN** someone copied a computer's credentials and the computer has renewed them since
- **WHEN** the copy is used
- **THEN** it is refused, and the computer itself is signed out and must log in again

### Requirement: Logging in again replaces the computer's credentials
A computer SHALL hold at most one working connection per account. Logging in again on a computer SHALL make its
previous credentials stop working, even when the CLI no longer has them.

#### Scenario: Login twice on one computer
- **WHEN** a person runs `orchestragent login` again on a connected computer and approves it
- **THEN** the new credentials work, the previous ones are refused, and the computer appears once in the list

#### Scenario: Credentials lost on the computer
- **GIVEN** a computer whose stored credentials were deleted, keeping its machine identity
- **WHEN** the person runs `orchestragent login` there and approves it
- **THEN** the credentials issued to that computer before are refused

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

### Requirement: orchestragent whoami
`orchestragent whoami` SHALL check the stored credentials with the server and print the account email and name, the
server address, the computer name and when the connection expires without use.

#### Scenario: Signed in
- **WHEN** a connected computer runs `orchestragent whoami`
- **THEN** it prints the account, server, computer and expiry

#### Scenario: Not signed in
- **WHEN** a computer without credentials, or with revoked ones, runs `orchestragent whoami`
- **THEN** it prints "Not signed in: run orchestragent login" and exits with an error code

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

### Requirement: Computer credentials and web sessions stay separate
A computer's credentials SHALL NOT open the web app, and a web session SHALL NOT call the endpoints reserved for
computers.

#### Scenario: Credential on the web API
- **WHEN** a request to the web API carries a computer's credentials and no browser session
- **THEN** it is refused as signed out

#### Scenario: Session on the computer API
- **WHEN** a request to the computer API carries a browser session and no computer credentials
- **THEN** it is refused as signed out

### Requirement: Temporary server problems do not sign a computer out
When the server answers that it is temporarily unavailable, the CLI SHALL keep its credentials and retry; only a
refusal of the credentials themselves SHALL sign it out.

#### Scenario: Revocation check unavailable
- **WHEN** the server answers "temporarily unavailable" to a running daemon
- **THEN** the daemon keeps its credentials and retries later

### Requirement: Credentials stay out of reach
Computer credentials SHALL never appear in logs or error responses, the server SHALL NOT keep a copy of them, and an
agent running in the sandbox SHALL NOT be able to read them; `orchestragent sandbox check` SHALL verify the latter.

#### Scenario: Logs after a login
- **WHEN** `orchestragent login` completes
- **THEN** no credential appears in the server's or the CLI's logs, and the server's stored records hold no credential

#### Scenario: Sandbox check
- **WHEN** `orchestragent sandbox check` runs
- **THEN** its attempt to read the computer's credentials from inside the sandbox fails, or the check reports the
  sandbox as unsafe
