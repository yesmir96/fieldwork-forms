# Workspace access

## Purpose

Give reviewers a working sign-in and keep each creator’s forms and responses private.

## ADDED Requirements

### Requirement: Reviewer sign-in

The system SHALL provide sign-in using an assigned email and password and allow an authenticated creator to sign out.

#### Scenario: Successful sign-in

- **WHEN** a reviewer enters the supplied credentials
- **THEN** the system opens the reviewer’s Forms workspace

#### Scenario: Check the entered password

- **WHEN** a reviewer enters a password and activates Show password
- **THEN** the same value becomes visible without submitting the form
- **AND** activating Hide password masks it again

#### Scenario: Failed sign-in

- **WHEN** a reviewer enters invalid credentials
- **THEN** the system shows a sign-in error and allows another attempt

### Requirement: Owner access

The system SHALL restrict drafts, editing, publishing controls, and response history to the authenticated form owner.

#### Scenario: Private route access

- **WHEN** a signed-out visitor opens a workspace route
- **THEN** the system prompts the visitor to sign in before showing private content

#### Scenario: Another account requests an owner resource

- **WHEN** a different authenticated account requests a form’s private details, publishing actions, or answers
- **THEN** the system denies access and discloses no private content
