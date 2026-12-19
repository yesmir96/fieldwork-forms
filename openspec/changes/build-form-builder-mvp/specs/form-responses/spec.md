# Form responses

## Purpose

Let visitors answer published forms and let the owner review the submitted answers later.

## ADDED Requirements

### Requirement: Validate and record a public submission

The system SHALL accept valid responses from signed-out visitors for published forms, confirm success after recording the response, and enforce required answers and valid single-choice options on submission.

#### Scenario: Required answer is missing

- **WHEN** a respondent submits without a required answer
- **THEN** the system records no response, shows one actionable message by the field in error, and preserves other entered answers

#### Scenario: Valid response

- **WHEN** a respondent submits valid answers to a published form
- **THEN** the system records the response and displays a confirmation

### Requirement: Owner response history

The owner SHALL be able to open a dated list of responses and inspect answers as submitted, including after a form is updated or unpublished. The view SHALL explain when no responses have been received.

#### Scenario: Review answers after a question changes

- **WHEN** an owner opens a response submitted before a question was renamed or removed
- **THEN** the response shows the original question label and its submitted answer
