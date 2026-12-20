# Proposal

## Why

Small teams need a quick way to create a feedback or intake form and see what people submit. The Systeme.io take-home asks for a hosted MVP in which reviewers can sign in and create a form themselves.

## What Changes

### Assignment requirements

- Host a working MVP online. A reviewer can use the supplied login and create a form in a private workspace.
- Deliver the hosted URL and reviewer credentials, the GitHub repository link, AI-agent session logs, and a short description of how the service works, why these features were chosen, and what could follow.
- Use AI agents for most of the implementation. The candidate defines the tasks, configures the agents, and reviews the results.

### Features chosen for the demo

- Build a React and TypeScript editor for free-text, single-choice, and multiple-choice questions. Use a neutral gray and white design with question controls on the left and the live preview on the right on desktop. Use separate Edit and Preview views on narrow screens.
- Give owners a public link with **Copy link** and **Open form** after publishing. Let them publish draft updates and unpublish a form later while retaining the draft and previous responses.
- Let respondents submit without an account, and let the owner view submitted answers.

Payments, subscriptions, pricing, and advanced form logic are outside this MVP.

### Reviewer acceptance

- **Required flow.** A reviewer opens the hosted app, signs in with the supplied credentials, creates a form, and reopens it from the workspace.
- **Demo flow.** The reviewer previews the form, publishes it, copies the public link, submits an answer in a signed-out browser, and finds that answer in Responses. After the reviewer unpublishes the form, the public link shows the closed state and the answer stays available in Responses.

## Capabilities

### New Capabilities

- `workspace-access` — reviewer sign-in and access to owner data.
- `form-authoring` — saved drafts, editable questions, and responsive live preview.
- `form-publishing` — publish, share, update, and close a public form.
- `form-responses` — validate and store submissions and display them to the owner.

### Modified Capabilities

## Impact

Develop and verify the MVP locally first. Sync the project to the candidate’s personal GitHub repository when ready, then deploy the frontend and API to Vercel. Use a hosted PostgreSQL database for the deployment and configure the reviewer login in Vercel.

This draft uses the assignment PDF, the Tally editor screenshot, and the decisions in `DESIGN.md`. The Tally references are white surfaces, clear typography, and generous spacing. The feedback relayed in chat calls for left-side controls, minimal repetition, contextual errors, and clear links.
