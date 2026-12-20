# Design

## Context

This is a new React and TypeScript web app. See [the proposal](proposal.md) for product scope and [the visual reference](../../../DESIGN.md) for the neutral palette, editor layout, and responsive behavior. The backend and hosting choices below are proposals.

## Goals / Non-Goals

**Goals:** Keep the demo easy to start, persist drafts across sessions, and give a reviewer one complete flow from sign-in to response review.

**Non-goals:** The first version has a single owner per form and a small set of question types. Team permissions and a general-purpose form rules engine are outside this design.

## Decisions

- Use Vite, React, and TypeScript for the frontend. Use one form renderer for the draft preview and the public page so labels, controls, and client-side validation behave consistently. The preview runs locally against current editor state.
- Use SQLite in the local Vite backend and a Vercel function with PostgreSQL in hosted environments. The shared API enforces form ownership and stores sessions on the server. A reviewer account is configured through Vercel environment variables and the database connection string stays on the server.
- Keep a mutable draft and a separate snapshot of the current published revision. Preserve the form’s public ID across revisions and snapshot the question labels with each response so older answers remain readable after edits.
- Use a server-side operation to validate and store a submission against the currently active revision. Match the prior database state on writes so concurrent Publish changes and Unpublish cannot be overwritten by a stale submission. If a revision changes during a respondent’s session, ask them to reload the latest form before retrying.
- Run and verify the first build locally using the package scripts and a development backend. When ready, sync the project to the candidate’s personal GitHub repo, then deploy the static frontend to Vercel. Decide on Docker, the hosted backend, and the reviewer account setup before deployment.

## Risks / Trade-offs

- Public submissions must provide a narrowly scoped path to the backend. Limit it to reading the active public revision and submitting validated answers. Verify private reads and writes from both a signed-out session and a second account.
- Autosave the draft after a short pause and serialize draft and publishing requests from the editor. If an autosave fails, report it and retain local edits for retry. Publishing saves the intended draft and its public snapshot together.
- If the hosted demo plan changes, the static frontend can move to another provider. Verify deep links and anonymous submission on the actual deployment before handoff.

## Migration Plan

Connect PostgreSQL and configure the reviewer credentials in the Vercel project. The API initializes its tables on first database use. Test the live URL in a signed-out browser and run the complete reviewer flow before handoff. A rollback should redeploy a known-good version while preserving stored forms and responses.
