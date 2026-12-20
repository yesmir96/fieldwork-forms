# Form publishing

## Purpose

Give owners control over which form version is publicly available and when responses stop.

## ADDED Requirements

### Requirement: Publish and share

The system SHALL publish a valid draft at a public URL and group Copy link, Open form, and Unpublish in a menu beneath Publish or Publish changes. Copy link and Open form SHALL use the same public URL. Publishing SHALL require a title, at least one labeled question, and at least two distinct nonempty options for each single-choice or multiple-choice question.

#### Scenario: Publish and copy

- **WHEN** the owner publishes a valid draft and selects Copy link from the menu beneath the publish button
- **THEN** the system copies the public URL and confirms the copy
- **AND** the link works for a signed-out respondent

#### Scenario: Clipboard is unavailable

- **WHEN** the owner selects Copy link and clipboard access fails
- **THEN** the system shows the URL in a selectable field

#### Scenario: Draft is incomplete

- **WHEN** the owner tries to publish a draft with no questions or invalid question settings
- **THEN** the editor identifies the issues and preserves the draft for correction

### Requirement: Publish changes

The system SHALL serve the last published version at the public URL while the owner edits the draft and update that URL when the owner selects Publish changes.

#### Scenario: Draft differs from the published version

- **WHEN** the owner edits a question in a published form and the draft autosaves
- **THEN** the public URL continues showing the previously published question until Publish changes succeeds
- **AND** the sharing menu beneath Publish changes opens after success

### Requirement: Unpublish a form

The system SHALL allow an owner to confirm Unpublish. Once complete, the public URL SHALL display a closed state and the system SHALL reject new submissions. Draft data and previous responses SHALL remain available to the owner.

#### Scenario: Respondent has the form open when it closes

- **WHEN** an owner confirms Unpublish and a respondent submits from a tab opened before closure
- **THEN** the system rejects the submission and tells the respondent the form is closed
- **AND** revisiting the URL shows the closed state
