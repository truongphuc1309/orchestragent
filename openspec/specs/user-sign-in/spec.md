# user-sign-in Specification

## Purpose

Lets people sign in to the Orchestragent web app with their Google account, decides who may sign in, ties each
Orchestragent account to one Google account, and defines how long a browser session lasts and how it ends.

## Requirements

### Requirement: Google is the only way to sign in
The system SHALL let people sign in only with a Google account. It SHALL NOT offer passwords, email-code sign-in or
any other sign-in method, in any environment that serves real users.

#### Scenario: Sign-in page offers only Google
- **WHEN** a signed-out person opens the app
- **THEN** the sign-in page shows a single "Sign in with Google" action and no email or password field

#### Scenario: Cancelled Google consent
- **WHEN** the person cancels on Google's page or Google returns an error
- **THEN** the person is back on the sign-in page with a message that sign-in did not complete, and no account or
  session is created

### Requirement: A completed Google sign-in starts a session
When Google confirms the person's identity and every check of this capability passes, the system SHALL start the
session at once, on any browser, without a confirmation code, an email or a device check.

#### Scenario: Sign-in on a browser never used before
- **WHEN** a person completes Google sign-in on a browser that never signed in to the app
- **THEN** they are signed in and no email is sent

#### Scenario: Signing in sends no email
- **WHEN** any sign-in completes or fails
- **THEN** the system sends no email about it

### Requirement: An account belongs to one Google account
The system SHALL identify an account by the Google account's stable identifier, not by its email address. The first
completed sign-in with a Google account SHALL create the account, with the email and display name Google gives.

#### Scenario: First sign-in creates the account
- **WHEN** a Google account that has never signed in completes sign-in
- **THEN** a new account exists with that Google account's email and name

#### Scenario: Email changed on Google's side
- **GIVEN** an account created with Google account G and email `old@example.com`
- **WHEN** G signs in again and Google now reports `new@example.com`
- **THEN** the person enters the same account, and the account's email becomes `new@example.com`

#### Scenario: Same email, different Google account
- **GIVEN** an account created with Google account G
- **WHEN** a different Google account H with the same email address signs in
- **THEN** H gets its own account and cannot enter G's account

### Requirement: Only verified Google emails are accepted
The system SHALL refuse a sign-in when Google does not report the account's email as verified.

#### Scenario: Unverified email
- **WHEN** Google returns an identity whose email is not verified
- **THEN** sign-in is refused with a message, and no account or session is created

### Requirement: Optional limit on email domains
When the allowed-domains setting is not empty, the system SHALL accept only accounts whose email domain is in the
list, compared without regard to case, at sign-in and at every session renewal. When it is empty, any Google account
SHALL be accepted.

#### Scenario: Domain not allowed
- **GIVEN** the allowed domains are `company.com`
- **WHEN** a person signs in with `someone@gmail.com`
- **THEN** sign-in is refused with a message saying that this address is not allowed

#### Scenario: No limit configured
- **GIVEN** the allowed-domains setting is empty
- **WHEN** people sign in with `a@gmail.com` and `b@company.com`
- **THEN** both are signed in

#### Scenario: Limit added while a session is open
- **GIVEN** a person signed in as `a@gmail.com` and the allowed domains then set to `company.com`
- **WHEN** that person's session next needs renewal, at the latest 15 minutes later
- **THEN** the renewal is refused and the person is signed out

### Requirement: A session lasts while it is used
A browser session SHALL stay valid as long as the person uses the app at least once every 7 days, renewing itself
without the person noticing. After 7 days without use the person SHALL sign in with Google again.

#### Scenario: Daily use
- **WHEN** a person uses the app every day for a month
- **THEN** they are never asked to sign in again

#### Scenario: Away for more than 7 days
- **WHEN** a person comes back after 8 days without opening the app
- **THEN** they are asked to sign in with Google, and are brought back to the page they opened

#### Scenario: Short renewal period
- **WHEN** a person keeps a tab open and idle for 20 minutes and then clicks
- **THEN** the click succeeds without a sign-in prompt

### Requirement: Signing out ends the session at once
Signing out SHALL make the browser's session unusable at once, even for a copy of its tokens taken before. It SHALL
NOT sign the person out of Google and SHALL NOT disconnect their computers.

#### Scenario: Sign out
- **WHEN** a person signs out
- **THEN** every request of that browser for workspace or account data is refused as signed out, and the person's
  connected computers keep working

#### Scenario: Copied session after sign-out
- **GIVEN** a copy of a browser's session taken before the person signed out
- **WHEN** the copy is used after the sign-out
- **THEN** it is refused as signed out

### Requirement: A stolen session is cut off when it is replayed
Each renewal SHALL replace the renewal credential. When a renewal credential that was already replaced is presented
again (outside a few seconds' allowance for requests sent at the same time), the system SHALL end every session
that came from that sign-in.

#### Scenario: Replayed renewal credential
- **GIVEN** an attacker copied a browser's renewal credential and the browser has renewed since
- **WHEN** the attacker uses the copy
- **THEN** the attacker is refused, and the person's browser is signed out too and must sign in again

#### Scenario: Two tabs renewing together
- **WHEN** two tabs of the same browser renew the session within the same second
- **THEN** both keep working and nobody is signed out

### Requirement: The service refuses rather than guesses
When the system cannot check whether a session was revoked, it SHALL refuse the request as temporarily unavailable,
and SHALL NOT treat the person as signed out.

#### Scenario: Revocation check unavailable
- **WHEN** the revocation list cannot be reached
- **THEN** requests fail with a "temporarily unavailable" error and the browser keeps its session for a later retry

### Requirement: Return to the requested page
The system SHALL bring the person back to the page they asked for before signing in, but only to a page of the app
itself.

#### Scenario: Deep link
- **WHEN** a signed-out person opens an issue link and signs in
- **THEN** they land on that issue

#### Scenario: Foreign return address
- **WHEN** the return address points to another site
- **THEN** the person lands on the app's default page instead

### Requirement: Invitations match the account's email
A workspace invitation SHALL be offered to the account whose current email equals the invited address, compared
without regard to case. The system SHALL tell a person with no matching invitation which email they are signed in
with.

#### Scenario: Matching invitation
- **GIVEN** an invitation for `An@Company.com`
- **WHEN** a person signs in with a Google account whose email is `an@company.com`
- **THEN** they see the invitation and can join

#### Scenario: Different Google account
- **GIVEN** an invitation for `an@company.com`
- **WHEN** the person signs in with `an.personal@gmail.com`
- **THEN** they do not see the invitation, and the onboarding page shows the email they are signed in with
