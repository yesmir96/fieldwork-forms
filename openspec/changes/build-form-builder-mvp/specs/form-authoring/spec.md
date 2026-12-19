# Form authoring

## Purpose

Let creators build a form, save it as a draft, and check what respondents will see while editing.

## ADDED Requirements

### Requirement: Create and edit drafts

An owner SHALL be able to create and reopen a draft, edit its title and description, and add, edit, move, or remove short text, long text, and single-choice questions with visible labels and configurable required settings.

#### Scenario: Create and reopen a form

- **WHEN** an owner saves a titled form with one required single-choice question and one optional long-text question
- **THEN** reopening it from Forms shows the saved details, options, field order, and required settings

### Requirement: Draft save feedback

The editor SHALL report save progress and failures and preserve unsaved edits for retry while the editing session remains open.

#### Scenario: Save fails

- **WHEN** the draft save fails
- **THEN** the editor displays a retryable error and keeps the current edits available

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

#### Scenario: Move a question using the keyboard

- **WHEN** an owner focuses and activates a question’s move control with the keyboard
- **THEN** the question moves and the owner can continue editing with visible focus
