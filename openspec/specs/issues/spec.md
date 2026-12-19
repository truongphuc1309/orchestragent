# issues Specification

## Purpose

Issues are the pieces of work that people, and later agents, share in a project. This covers creating, reading, changing and
deleting them, the lists that show them, their page with its activity, and the formatted text of their descriptions.

## Requirements

### Requirement: Members create issues
Every member of a workspace SHALL be able to create an issue in an active project with a title (one line, 1 to 200 characters).
Description (up to 20,000 characters), status, priority and assignee SHALL be optional: without them the issue has no description,
the first status of the category To do, the priority None and no assignee.

#### Scenario: Only a title
- **GIVEN** Acme with the project `WEB` and the starting statuses
- **WHEN** a plain member creates "Document pagination" in `WEB`
- **THEN** the issue exists in To do, with priority None, no assignee, and the member as its creator

#### Scenario: Missing title
- **WHEN** a member creates an issue whose title is empty or only spaces
- **THEN** it is refused, saying that the title must be 1 to 200 characters, and nothing is created

#### Scenario: First use of the workspace's statuses
- **GIVEN** a workspace whose statuses nobody has looked at yet
- **WHEN** a member creates its first issue
- **THEN** the issue is in To do, and the workspace has its three starting statuses

### Requirement: The issue key is fixed
An issue SHALL get the key of its project and the next number of that project, starting at 1 (`WEB-1`, `WEB-2`). The key SHALL never
change and never be used again, also after the issue is deleted. An issue SHALL NOT move to another project.

#### Scenario: Numbers count per project
- **GIVEN** `WEB` has `WEB-1` and `WEB-2`, and `API` has no issue
- **WHEN** a member creates an issue in each
- **THEN** their keys are `WEB-3` and `API-1`

#### Scenario: Two people at the same moment
- **WHEN** two members create an issue in `WEB` at the same moment
- **THEN** both are created, with different numbers

#### Scenario: Number of a deleted issue
- **GIVEN** `WEB-3` is the newest issue of `WEB` and is deleted
- **WHEN** a member creates another issue in `WEB`
- **THEN** its key is `WEB-4`

### Requirement: Members edit issues
Every member SHALL be able to change the title, description, status, priority (Urgent, High, Medium, Low, None) and assignee of an
issue of an active project. Any status SHALL be able to follow any other. A value that is not given SHALL stay as it is.

#### Scenario: Change one thing
- **WHEN** a member changes only the priority of `WEB-12` to High
- **THEN** the priority is High and everything else stays

#### Scenario: Back from Done
- **WHEN** a member moves an issue from Done to To do
- **THEN** it is saved

#### Scenario: Two people change different things
- **WHEN** one member changes the title and another the status of the same issue at the same moment
- **THEN** both changes are kept

#### Scenario: Status of another workspace
- **WHEN** a request gives an issue a status that does not belong to its workspace
- **THEN** it is refused, saying that the status was not found

### Requirement: Issues are assigned to members
An issue SHALL have one assignee or none. A person SHALL be assignable only while they are a member of the workspace. An issue
SHALL keep showing its assignee and its creator by name after they leave the workspace.

#### Scenario: Unassign
- **WHEN** a member chooses "Unassigned" as the assignee
- **THEN** the issue has no assignee, and its other values stay

#### Scenario: Not a member
- **WHEN** a request assigns an issue to a person who is not a member of the workspace
- **THEN** it is refused, saying that the member was not found

### Requirement: Creators, admins and owners delete issues
The creator of an issue, and the admins and owners of the workspace, SHALL be able to delete it. Nobody else SHALL, and the web app
SHALL NOT offer it to them. The web app SHALL ask for confirmation, naming the key.

#### Scenario: Creator deletes
- **WHEN** a plain member deletes an issue they created and confirms "Delete WEB-12?"
- **THEN** it is gone from every list, and its address says that the issue was not found

#### Scenario: Someone else's issue
- **WHEN** a plain member's request deletes an issue that another person created
- **THEN** it is refused, saying who can delete an issue, and the issue stays

### Requirement: Issues of an archived project are read only
Issues of an archived project SHALL stay readable on the project page and at their own address. Creating, changing and deleting them
SHALL be refused until the project is restored, except that deleting a status still moves its issues.

#### Scenario: Open an issue of an archived project
- **WHEN** a member opens `LEG-4` of an archived project
- **THEN** it shows with a notice that the project is archived, and without controls that change it

#### Scenario: Change it anyway
- **WHEN** a request changes, deletes or adds an issue in an archived project
- **THEN** it is refused, saying that the project is archived

### Requirement: Only members reach issues
A person who is not a member of the workspace SHALL get the same "not found" for its issues as for a workspace that does not exist.

#### Scenario: Outsider
- **WHEN** a person who is not a member of Acme asks for its issues or opens `WEB-12`
- **THEN** the answer does not tell that the workspace or the issue exists

### Requirement: My Issues shows the person's own issues
My Issues SHALL show the issues of active projects that are assigned to the person **or** were created by them, also those they gave
to someone else. It SHALL be the page a person lands on in a workspace.

#### Scenario: Created and handed over
- **GIVEN** Ana created `WEB-12` and assigned it to Minh
- **WHEN** Ana and Minh each open My Issues
- **THEN** both see `WEB-12`

#### Scenario: Nothing to do with the person
- **GIVEN** Lena neither created `WEB-12` nor is assigned to it
- **WHEN** Lena opens My Issues
- **THEN** `WEB-12` is not listed

#### Scenario: Nothing yet
- **WHEN** a new member opens My Issues of a workspace that has issues of others
- **THEN** it says that none are theirs yet and leads to All issues

### Requirement: All issues shows the whole workspace
All issues SHALL show every issue of the active projects of the workspace to every member.

#### Scenario: Archived project left out
- **GIVEN** the project `LEG` is archived
- **WHEN** a member opens All issues
- **THEN** the issues of `LEG` are not listed, and come back when it is restored

### Requirement: Lists show issues as a table
A list SHALL show key, title, project, status, priority, assignee and last update of each issue, the most recently updated first. On a
project page the project is left out. Title, status, priority and assignee SHALL be changeable in the row.

#### Scenario: Change in the row
- **WHEN** a member changes the status of `API-9` in the list
- **THEN** the new status shows once the server has saved it, without leaving the list

#### Scenario: Change refused
- **WHEN** the server cannot save a change made in a row
- **THEN** the old value stays and a message says why

#### Scenario: Escape
- **WHEN** a member edits a title in the row and presses Escape
- **THEN** the old title stays and nothing is sent

### Requirement: Lists are limited
A list SHALL show at most 500 issues, the most recently updated ones that match the filters, and SHALL say so when there are more.

#### Scenario: More than the limit
- **GIVEN** a workspace with 620 issues
- **WHEN** a member opens All issues
- **THEN** 500 are listed, with a note that filters show the others

### Requirement: Lists can be filtered
A list SHALL offer filters for project (not on a project page), status, assignee ("Unassigned" included) and priority. Several values of
one filter SHALL widen it, several filters SHALL narrow it. The browser SHALL remember the choice for each person, workspace and
page.

#### Scenario: Combine
- **WHEN** a member filters by the priorities Urgent and High and by the assignee Minh
- **THEN** the list shows Minh's issues that are Urgent or High

#### Scenario: Remembered for each page
- **GIVEN** a filter set on All issues
- **WHEN** the person opens My Issues, then All issues again after a reload
- **THEN** My Issues is not filtered, and All issues still is

#### Scenario: No match
- **WHEN** no issue matches the filters
- **THEN** the list says so and offers "Clear filters"

#### Scenario: Filtered status deleted
- **GIVEN** a remembered filter on a status that has been deleted
- **WHEN** the person opens the page
- **THEN** that value is dropped and the list shows as if it had not been chosen

### Requirement: Each issue has a page
Each issue SHALL have a page at an address that contains its key, in any case. It SHALL show title, description, activity, and a panel
with status, assignee, priority, project, creator, creation date and last update. Title, description, status, assignee and priority
SHALL be changeable there.

#### Scenario: Share the address
- **WHEN** a member chooses "Copy link" on `WEB-12` and another member opens that link
- **THEN** the same issue opens

#### Scenario: Unknown key
- **WHEN** a member opens the address of an issue that does not exist in the workspace
- **THEN** the page says that the issue was not found, inside the workspace frame, with a way to All issues

#### Scenario: Saving the description fails
- **WHEN** a member saves a new description and the server is temporarily unavailable
- **THEN** the page says so and the text they typed is still in the editor

### Requirement: An issue shows its activity
The issue page SHALL list, oldest first, who created the issue, and each later change of its status or assignee: who, what it was
before and after, and when. Status names SHALL be those used at the time of the change. Changes of title, description and priority
SHALL NOT be listed.

#### Scenario: Moved and assigned
- **GIVEN** Ana created `WEB-12`
- **WHEN** Ana assigns it to Minh and Minh moves it from To do to In Progress
- **THEN** the activity reads that Ana created it, Ana assigned it to Minh, and Minh moved it from To do to In Progress, each with its time

#### Scenario: Status renamed later
- **GIVEN** an issue was moved to "Code review"
- **WHEN** an admin renames that status to "Review"
- **THEN** the activity still says "Code review"

#### Scenario: Same value again
- **WHEN** a change sets the status or assignee that the issue already has
- **THEN** no line is added

#### Scenario: Moved because its status was deleted
- **WHEN** an admin deletes the status of an issue and chooses Done for its issues
- **THEN** the activity says that the admin moved the issue from the deleted status to Done

### Requirement: Formatted text is safe to show
Descriptions SHALL be shown as formatted text: headings, bold, italic, lists, task lists, tables, code, quotes and links, a single line
break staying a line break. Raw HTML SHALL be shown as text, links with a dangerous address SHALL lose it, links SHALL open in a new tab,
and images SHALL be shown as links, so that reading never loads an address that the text names.

#### Scenario: Script in a description
- **WHEN** a description contains `<script>alert(1)</script>`
- **THEN** the reader sees that text, and nothing runs

#### Scenario: Dangerous link
- **WHEN** a description contains a link to a `javascript:` address
- **THEN** its text shows and choosing it does nothing

#### Scenario: Image
- **WHEN** a description contains an image from another site
- **THEN** a link with the image's text shows, and the browser loads nothing from that site

### Requirement: The editor helps to write formatted text
Formatted text SHALL be written in an editor with a Write and a Preview tab, buttons for the common formats, Ctrl or Cmd with B, I and K
for bold, italic and link, and Ctrl or Cmd with Enter to save.

#### Scenario: Preview
- **WHEN** a person writes `**done**` and opens Preview
- **THEN** "done" shows in bold, as readers will see it

#### Scenario: Keyboard
- **WHEN** a person selects a word and presses Ctrl+B twice
- **THEN** it becomes bold and then plain again, and stays selected

### Requirement: Issues are created from anywhere in the workspace
"Create issue" SHALL open a dialog with project, title, description, status, priority and assignee. It SHALL be in the top bar, on the
issue lists, and on the key C while no text is being typed and no dialog is open. On the page of an active project that project SHALL
be chosen.

#### Scenario: Several in a row
- **GIVEN** "Create another" is ticked
- **WHEN** the person creates an issue
- **THEN** a message names its key with a link, and the dialog stays open with an empty title and description and the same project

#### Scenario: Typing a C
- **WHEN** a person types the letter c in a text field
- **THEN** the dialog does not open

#### Scenario: No project to create in
- **WHEN** a person opens the dialog in a workspace without an active project
- **THEN** it says that a project is needed first, with a way to the Projects page for owners and admins

#### Scenario: Temporary failure
- **WHEN** the server does not answer while an issue is being created
- **THEN** the dialog stays open with what was typed and says that the issue may have been created

### Requirement: Issue pages show loading and errors
The lists and the issue page SHALL show placeholders while loading. On a temporary problem they SHALL say so and offer "Try again"
without signing the person out.

#### Scenario: Temporary failure
- **WHEN** the issues cannot be loaded
- **THEN** the page says so and offers "Try again"

#### Scenario: Empty workspace
- **WHEN** a member opens All issues of a workspace without issues
- **THEN** it says that there are none yet and offers "Create issue"
