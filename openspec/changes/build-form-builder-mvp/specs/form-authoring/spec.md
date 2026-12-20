# Form authoring

## Purpose

Let creators build a form, save it as a draft, and check what respondents will see while editing.

## ADDED Requirements

### Requirement: Create and edit drafts

An owner SHALL be able to create and reopen a draft, edit its title and description, and add, edit, move, or remove free-text, single-choice, and multiple-choice questions with visible labels and configurable required settings.

#### Scenario: Create and reopen a form

- **WHEN** autosave completes for a titled form with free-text, single-choice, and multiple-choice questions
- **THEN** reopening it from Forms shows the saved details, options, field order, and required settings

### Requirement: Sort and filter forms

The Forms list SHALL default to All forms sorted by Last edited. The owner SHALL be able to filter the list to Draft or Published and sort it by A–Z, Last edited, or Last created.

#### Scenario: Sort a filtered list by creation date

- **WHEN** the owner selects Draft and sorts by Last created
- **THEN** the list shows only drafts, with the newest creation dates first and forms with unknown creation dates at the end

### Requirement: Delete a form

An owner SHALL be able to permanently delete a form from the Forms list after confirming the form name and the effect on its responses and public link. The system SHALL allow only the owner to delete the form.

#### Scenario: Cancel form deletion

- **WHEN** the owner cancels the confirmation
- **THEN** the form remains available with its existing draft, responses, and publication

#### Scenario: Delete a published form

- **WHEN** the owner confirms deletion of a published form
- **THEN** the system removes the form and its responses, removes it from the Forms list, and rejects access and submissions at its former public URL

### Requirement: Automatic draft saving

The editor SHALL save draft edits automatically after a short pause and report save status beside the publishing controls. The editor SHALL preserve unsaved edits for retry while the editing session remains open.

#### Scenario: Save succeeds

- **WHEN** the latest draft saves successfully
- **THEN** the editor shows Saved beside the publishing controls

#### Scenario: Edit while saving

- **WHEN** the owner makes another edit before an autosave finishes
- **THEN** the editor saves the newest draft after the earlier request completes

#### Scenario: Save fails

- **WHEN** the draft save fails
- **THEN** the editor displays a retryable error and keeps the current edits available

#### Scenario: Another tab saved a newer draft

- **WHEN** the editor discovers that its base version has changed
- **THEN** the owner can recover unsaved edits on reload in the same tab and compare them with the saved draft
- **AND** the editor writes a replacement only if the owner chooses to replace the version they reviewed

### Requirement: Confirm draft removals

The editor SHALL ask for confirmation before removing a question or choice option.

#### Scenario: Cancel removal

- **WHEN** the owner cancels the removal prompt
- **THEN** the question or option remains in the draft

#### Scenario: Confirm removal

- **WHEN** the owner confirms removal
- **THEN** the question or option is removed from the draft and the live preview updates

### Requirement: Undo and redo draft edits

The editor SHALL allow Undo and Redo for draft changes while it remains open. Undo and Redo SHALL update the live preview and autosave the resulting draft. The published version SHALL update when the owner publishes the draft.

#### Scenario: Undo a confirmed removal

- **WHEN** the owner removes a question or option and selects Undo
- **THEN** the removed item returns in its original position
- **AND** Redo removes it again

#### Scenario: Edit after undoing

- **WHEN** the owner makes a new draft edit after using Undo
- **THEN** the earlier redo choices become unavailable

### Requirement: Responsive live preview

At widths of 1024 px and above, the editor SHALL place question editing controls on the left and the persistent live preview on the right. Below 1024 px, it SHALL offer separate Edit and Preview views and preserve draft edits while switching views. Preview submissions SHALL create no response records.

#### Scenario: Edit on desktop

- **WHEN** an owner changes a question on a desktop viewport
- **THEN** the visible preview reflects the change without opening another screen

#### Scenario: Edit on mobile

- **WHEN** an owner edits a question at a 390 px viewport and switches to Preview and back
- **THEN** the preview shows the edit and the editor retains it without horizontal scrolling

### Requirement: Contextual editing controls and feedback

The editor SHALL give each editing action one visible location and place validation messages beside the affected field. Action failures SHALL appear near the action with recovery guidance.

#### Scenario: Publish with an empty question label

- **WHEN** an owner attempts to publish a draft with an empty question label
- **THEN** the editor shows one message beside that question explaining what to enter
- **AND** the message clears when the label is corrected

### Requirement: Keyboard operation

The editor and respondent form SHALL support keyboard navigation and operation with visible focus, accessible labels, and written validation feedback.

#### Scenario: Reorder a question with its handle

- **WHEN** an owner reorders a question with its six-dot handle using a pointer, touch or the keyboard
- **THEN** the question order changes, the live preview follows, and Undo can restore the prior order

### Requirement: Customize the thank-you screen

The Thank you view SHALL let owners edit and preview the title and message shown after successful submission. Empty fields and forms created before this feature SHALL use the default text.

#### Scenario: Publish a custom confirmation message

- **WHEN** the owner publishes a thank-you title and message and a respondent submits the published form
- **THEN** the respondent sees the published confirmation text
- **AND** subsequent draft edits appear to respondents only after Publish changes succeeds
