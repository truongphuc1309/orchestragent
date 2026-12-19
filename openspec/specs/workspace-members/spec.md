# workspace-members Specification

## Purpose

Decides who belongs to a workspace and with which role: role changes, removals, leaving, the rule that a workspace
always keeps an owner, and invitations by email from sending to joining, including the onboarding page.

## Requirements

### Requirement: Roles decide who manages whom
Each member SHALL have one role: owner, admin or member. Owners SHALL manage anyone, admins SHALL manage members only,
members SHALL manage nobody. "Manage" means change the role of and remove. Only an owner SHALL be able to make someone
an owner or an admin.

#### Scenario: Owner promotes a member
- **WHEN** an owner changes Lena's role from Member to Admin in the role menu
- **THEN** Lena is an admin, and the members list shows it without a reload

#### Scenario: Admin cannot touch another admin
- **WHEN** an admin tries to change the role of, or remove, another admin or an owner
- **THEN** the menu does not offer it, and a request to do so is refused with "forbidden"

#### Scenario: Admin cannot promote
- **WHEN** an admin tries to make a member an admin or an owner
- **THEN** it is refused with "forbidden"

#### Scenario: Member sees the list read only
- **WHEN** a member opens Settings > Members
- **THEN** they see members with their roles and no role menu, Remove button, invite form or pending invitations, and a
  note that only owners and admins can invite people, change roles and remove members

### Requirement: A workspace always keeps an owner
The system SHALL refuse any change that would leave a workspace without an owner: the last owner SHALL NOT be removed,
lower their own role, or leave. Two changes at the same moment SHALL NOT together remove the last owner.

#### Scenario: Last owner tries to leave
- **WHEN** the only owner of Acme chooses "Leave workspace"
- **THEN** the dialog says "You are the only owner of Acme. Make another member an owner first, then leave." and its
  Leave button is disabled, and a request to leave is refused

#### Scenario: Two owners demote each other at once
- **GIVEN** a workspace with exactly two owners
- **WHEN** each makes the other a member at the same moment
- **THEN** one change succeeds and the other is refused, and one owner remains

### Requirement: Removing a member ends their access at once
Owners and admins SHALL be able to remove members they manage, after a confirmation naming the person and the
workspace. The removed person SHALL lose access at once. Their issues, comments and agents SHALL stay, and issues
assigned to them SHALL stay assigned.

#### Scenario: Remove with confirmation
- **WHEN** an owner chooses Remove on Lena's row
- **THEN** a dialog asks "Remove Lena Kowalski from Acme?", and only "Remove member" removes her

#### Scenario: Removed person keeps no access
- **WHEN** Lena, just removed, opens `/w/acme`
- **THEN** she sees "Workspace not found"

### Requirement: Any member can leave a workspace
Every member except the last owner SHALL be able to leave a workspace from Settings > Members after a confirmation.
Coming back SHALL need a new invitation.

#### Scenario: Member leaves
- **WHEN** Lena chooses "Leave workspace" and confirms
- **THEN** she is no longer a member, Acme disappears from her switcher, and she lands on her next workspace or on the
  onboarding page

### Requirement: Owners and admins invite people by email
Owners SHALL be able to invite an email address as admin or member, admins only as member. The invited address SHALL
receive an email with a link to the invitation page, naming the workspace, the inviter, the role, the address to sign
in with and the expiry date.

#### Scenario: Invitation sent
- **WHEN** an owner invites `Sam@Acme.dev` as Member
- **THEN** the pending invitations list shows `sam@acme.dev`, Member, "Sent just now", and an email with the
  invitation link reaches that address

#### Scenario: Wrong address
- **WHEN** someone invites `sam@`
- **THEN** nothing is sent and the field says "Enter a valid email address."

#### Scenario: Already a member
- **WHEN** an owner invites the email of an existing member, ignoring case
- **THEN** nothing is sent and the field says that this person is already a member of the workspace

#### Scenario: Already invited
- **GIVEN** a pending invitation for `sam@acme.dev` in Acme
- **WHEN** someone invites `sam@acme.dev` to Acme again
- **THEN** no second invitation is created and the field says to resend the existing one

#### Scenario: Mail server down
- **WHEN** an invitation is created while the mail server cannot be reached
- **THEN** the invitation is still listed, and the email is sent once the mail server is back

### Requirement: Invitations are valid for 7 days
An invitation SHALL be valid for 7 days after it was last sent. Resending SHALL send the email again and start the 7 days
again. Revoking, after a confirmation, SHALL make the invitation unusable. An expired invitation SHALL stay in the
pending list marked "Expired" until it is resent or revoked.

#### Scenario: Expired invitation in the list
- **WHEN** an owner opens Members 8 days after inviting `jo@acme.dev`
- **THEN** the invitation shows "Expired" with Resend and Revoke

#### Scenario: Resend
- **WHEN** an owner resends the invitation of `sam@acme.dev`
- **THEN** a new email is sent, the list shows "Sent just now" and a message says the invitation was sent again

#### Scenario: Revoked link
- **WHEN** `sam@acme.dev` opens the link of an invitation that was revoked
- **THEN** the page says the invitation was revoked and who to ask, and offers no Join button

### Requirement: Invitations per workspace are limited per day
A workspace SHALL send at most 50 invitation emails (new or resent) per 24 hours. Over the limit nothing SHALL be
sent and the person SHALL be told to try again later.

#### Scenario: Limit reached
- **GIVEN** a workspace that has sent 50 invitation emails in the current 24 hours
- **WHEN** an admin invites another address
- **THEN** nothing is created or sent, and the field says "Too many invitations today. Try again tomorrow."

### Requirement: Only the invited account can join
A person SHALL be able to join with an invitation only while it is valid and only when their account's email equals the
invited address ignoring case. Joining SHALL make them a member with the invited role and use up the invitation.

#### Scenario: Join from the email link
- **WHEN** Lena, signed in as `lena@acme.dev`, opens her invitation link and chooses "Join Acme"
- **THEN** she is a member with the invited role and lands on My Issues of Acme

#### Scenario: Signed in with another account
- **WHEN** a person signed in as `an.personal@gmail.com` opens an invitation for `an@company.com`
- **THEN** the page says "This invitation is for an@company.com. You are signed in as an.personal@gmail.com.", offers
  Sign out, offers no Join button, and a join request is refused

#### Scenario: Link opened while signed out
- **WHEN** a signed-out person opens an invitation link
- **THEN** they sign in with Google and come back to the invitation page

#### Scenario: Expired link
- **WHEN** the invited person opens the link 8 days after it was sent
- **THEN** the page says the invitation has expired and who to ask for a new one, and offers no Join button

#### Scenario: Used invitation
- **WHEN** a person who already joined opens the same link again
- **THEN** they land in the workspace

### Requirement: Onboarding offers invitations and a first workspace
A signed-in person with no workspace SHALL see an onboarding page that always shows the email they are signed in with
and Sign out. With pending invitations it SHALL list them first and let the person join one or several at once; it
SHALL always offer to create a workspace.

#### Scenario: Two invitations
- **GIVEN** valid invitations to Acme and Studio Nine for the person's email
- **WHEN** they select both and choose "Join 2 workspaces"
- **THEN** they are a member of both and can go to a workspace

#### Scenario: No invitation
- **WHEN** a person with no invitation and no workspace signs in
- **THEN** they see "Create your workspace" and "Signed in as" with their email

### Requirement: Creating a workspace offers to invite people
After creating a workspace on the onboarding page, the person SHALL be offered to invite people (several addresses, each
with a role) or to skip that step. The rules of inviting SHALL apply to each address.

#### Scenario: Invite two people
- **WHEN** the new owner of Acme enters two addresses and chooses "Send 2 invitations"
- **THEN** both are invited and the page says "Workspace Acme is ready" with "2 invitations sent"

#### Scenario: Skip
- **WHEN** the new owner chooses "Skip for now"
- **THEN** no invitation is sent and they can go to the workspace
