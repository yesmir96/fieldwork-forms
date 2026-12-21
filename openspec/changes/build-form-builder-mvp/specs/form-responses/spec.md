# Form responses

## Purpose

Let visitors answer published forms and let the owner review the submitted answers later.

## ADDED Requirements

### Requirement: Validate and record a public submission

The system SHALL accept valid responses from signed-out visitors for published forms, confirm success after recording the response, and enforce required answers and valid options for both choice types. Single choice allows one selected option. Multiple choice allows more than one selected option.

#### Scenario: Required answer is missing

- **WHEN** a respondent submits without a required answer
- **THEN** the system records no response, shows one actionable message by the field in error, and preserves other entered answers

#### Scenario: Valid response

- **WHEN** a respondent submits valid answers to a published form
- **THEN** the system records the response and displays a confirmation

#### Scenario: Respond with multiple options

- **WHEN** a respondent selects and submits two options for a multiple-choice question
- **THEN** the owner can see both selected options in the recorded response

#### Scenario: Retry after a successful submission loses confirmation

- **WHEN** a respondent retries a submission after its response was stored and its confirmation was lost
- **THEN** the system confirms the existing response and records a single entry for that submission

### Requirement: Respondent answer review

After a successful submission, the confirmation SHALL offer a collapsed **View my answers** control that reveals a read-only summary of the current submission. The summary SHALL be available on the confirmation page for that visit only.

#### Scenario: Review a submitted response

- **WHEN** a respondent opens **View my answers** on the confirmation page
- **THEN** the confirmation message stays visible and the summary shows the questions in form order with the answers the respondent just submitted
- **AND** a skipped question displays **No answer**

### Requirement: Limit bursts of public submissions

The system SHALL limit new valid responses from the same network address to 10 per form per minute. The limit SHALL apply across server instances and SHALL leave confirmations for already saved responses available.

#### Scenario: Public submission limit is reached

- **WHEN** the same network address submits another new response for a form after reaching the limit
- **THEN** the system returns HTTP 429 with a Retry-After header, records no additional response, and preserves the entered answers in the form

### Requirement: Owner response history

The owner SHALL be able to open a dated list of responses and inspect answers as submitted, including after a form is updated or unpublished. The view SHALL explain when no responses have been received.

#### Scenario: Review answers after a question changes

- **WHEN** an owner opens a response submitted before a question was renamed or removed
- **THEN** the response shows the original question label and its submitted answer
