# user-profile Specification

## Purpose

Lets a signed-in person decide how other people see them in Orchestragent (name, about text, picture), and defines how
a person without a picture is shown and who may load a person's picture.

## Requirements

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

### Requirement: A person can change their name
The system SHALL let a person change their name. A name SHALL be one line of 1 to 100 characters after spaces at both
ends are removed, without control characters.

#### Scenario: New name saved
- **WHEN** a person changes their name to "Ana Silva" and saves
- **THEN** the page confirms that the profile was saved, and the account menu shows "Ana Silva" without a reload

#### Scenario: Empty name
- **WHEN** a person clears the name, or leaves only spaces, and saves
- **THEN** the field shows "Name is required." and nothing is saved

#### Scenario: Name too long
- **WHEN** a name of 101 characters reaches the server
- **THEN** it is refused with a reason, and the old name stays

### Requirement: A person can write an about text
The system SHALL let a person write, change and clear an optional about text of at most 500 characters. Line breaks
SHALL be kept, and the text SHALL be treated as plain text.

#### Scenario: Text with several lines
- **WHEN** a person saves an about text of two lines and opens the page again
- **THEN** the text shows the same two lines

#### Scenario: Clearing the text
- **WHEN** a person clears the about text and saves
- **THEN** the about text is empty when the page is opened again

#### Scenario: Text too long
- **WHEN** an about text of 501 characters reaches the server
- **THEN** it is refused with a reason, and the old text stays

### Requirement: The email is shown but cannot be changed
The Profile page SHALL show the account's email as read-only, with a note that it comes from Google. The system SHALL
NOT offer any way to change it in the app.

#### Scenario: Email on the page
- **WHEN** a person opens their profile
- **THEN** their email is visible and cannot be edited

#### Scenario: Request that tries to change the email
- **WHEN** a profile change sent to the server also carries an email
- **THEN** the account's email stays the same

### Requirement: Signing in keeps the chosen name
The system SHALL take the name from Google only when the account is created. A later sign-in SHALL NOT change the
person's name, about text or picture.

#### Scenario: Signing in again after changing the name
- **GIVEN** an account created with the Google name "Ada Lovelace" whose owner changed the name to "Countess"
- **WHEN** that person signs out and signs in with Google again
- **THEN** their name is still "Countess", and their about text and picture are unchanged

#### Scenario: Email changed on Google's side
- **GIVEN** a person who changed their name
- **WHEN** they sign in and Google reports a new email
- **THEN** the email is updated and the name stays as they chose it

### Requirement: A person without a picture is shown by letters on a colour
When a person has no uploaded picture, the web app SHALL show two capital letters of their name on a background colour:
the first letters of the first and last word, or the first two letters of a one-word name. The same name SHALL always
give the same letters and colour. The Google account's picture SHALL NOT be used.

#### Scenario: Name of several words
- **WHEN** "Lena Maria Kowalski" has no picture
- **THEN** her avatar shows "LK" on a colour

#### Scenario: One-word name
- **WHEN** "minh" has no picture
- **THEN** the avatar shows "MI"

#### Scenario: One-letter name
- **WHEN** a person is named "A" and has no picture
- **THEN** the avatar shows "A"

#### Scenario: Picture cannot be loaded
- **WHEN** a person has a picture but it cannot be loaded
- **THEN** the letters on a colour are shown instead of a broken image

### Requirement: A person can upload a picture
The system SHALL let a person upload a PNG, JPEG or WebP picture of at most 2 MB. The new picture SHALL replace the old
one at once, without pressing "Save changes".

#### Scenario: First picture
- **WHEN** a person chooses a 1 MB JPEG, confirms it in the "Edit avatar" dialog and the upload succeeds
- **THEN** the Profile page and the account menu show the new picture without a reload

#### Scenario: Changing the picture keeps unsaved text
- **GIVEN** a person typed a new name but has not saved it
- **WHEN** they upload a picture
- **THEN** the typed name is still in the field and is still not saved

#### Scenario: File too large
- **WHEN** a person chooses a file larger than 2 MB
- **THEN** they are told about the limit, the dialog does not open and nothing is uploaded

#### Scenario: Storage not available
- **WHEN** the picture cannot be stored because file storage is down
- **THEN** the person is told to try again, the old picture stays, and the rest of the profile still works

### Requirement: The real type of a picture is checked
The server SHALL decide the type of an uploaded picture from its content, never from its name or the type the sender
declares. It SHALL refuse everything that is not PNG, JPEG or WebP, and everything larger than 2 MB, whatever the web
app checked before.

#### Scenario: Renamed file
- **WHEN** an SVG file renamed to `photo.png` is sent to the server
- **THEN** it is refused with a reason and the old picture stays

#### Scenario: GIF
- **WHEN** a GIF is sent to the server
- **THEN** it is refused with a reason

#### Scenario: Too large for the server
- **WHEN** a file of 2 MB and one byte is sent to the server directly
- **THEN** it is refused with a reason and nothing is stored

### Requirement: A person positions the picture before it is saved
After a file is chosen, the system SHALL show an "Edit avatar" dialog where the person can move, zoom and rotate the
picture by quarter turns behind a round frame. The picture SHALL always fill the frame. What is inside the frame SHALL
be the person's picture.

#### Scenario: Moving and zooming
- **WHEN** a person zooms in, moves the picture and saves
- **THEN** the saved picture shows what was inside the frame

#### Scenario: Picture always fills the frame
- **WHEN** a person moves or rotates the picture as far as they can
- **THEN** no empty area appears inside the frame

#### Scenario: Reset
- **WHEN** a person presses "Reset" after moving, zooming or rotating
- **THEN** the picture is back in its first position

#### Scenario: Cancel
- **WHEN** a person closes the dialog with "Cancel", the close button or Escape
- **THEN** nothing is uploaded and the old picture stays

#### Scenario: Keyboard only
- **WHEN** a person uses only the keyboard
- **THEN** they can move, zoom, rotate, reset, cancel and save

#### Scenario: File that is not a picture
- **WHEN** the chosen file cannot be read as a picture
- **THEN** the person is told so and nothing is uploaded

### Requirement: A person can remove their picture
The system SHALL let a person remove their uploaded picture at once; their avatar then shows the letters on a colour.
"Remove" SHALL be offered only when there is an uploaded picture.

#### Scenario: Removing
- **WHEN** a person with a picture presses "Remove"
- **THEN** the Profile page and the account menu show their letters on a colour

#### Scenario: Nothing to remove
- **WHEN** a person without an uploaded picture opens their profile
- **THEN** no "Remove" action is offered

### Requirement: A replaced or removed picture is gone
After a picture is replaced or removed, its old address SHALL stop answering with the picture, and the system SHALL
delete the stored file.

#### Scenario: Old address after a new upload
- **GIVEN** the address of a person's picture
- **WHEN** that person uploads another picture
- **THEN** the server answers "not found" for the old address, and the old file is no longer stored

### Requirement: Pictures are for signed-in people only
The system SHALL give a person's current picture to anyone who is signed in to the web app, and to nobody else. The
answer SHALL be such that a browser treats it only as an image of the checked type.

#### Scenario: Another signed-in person
- **WHEN** a signed-in person loads the picture of another person
- **THEN** they get the picture

#### Scenario: Not signed in
- **WHEN** somebody without a session asks for a picture's address
- **THEN** the request is refused

#### Scenario: Unknown picture
- **WHEN** a signed-in person asks for a picture that does not exist
- **THEN** the server answers "not found", whether or not the person exists

### Requirement: Account deletion is shown as not available
The Profile page SHALL show a "Dangerous Section" with a "Delete Account" button that is disabled, and SHALL say that
deleting an account is not available yet. The system SHALL NOT offer any other way to delete an account.

#### Scenario: Disabled button
- **WHEN** a person opens their profile
- **THEN** "Delete Account" is visible, cannot be activated by mouse or keyboard, and a visible text says that it is not
  available yet
