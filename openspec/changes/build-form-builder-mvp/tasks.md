# Tasks

## 1. Project and workspace

- [ ] 1.1 Document the local setup and verify it works before connecting GitHub and Vercel.
- [ ] 1.2 Configure the coding agent with the OpenSpec change and DESIGN.md, then scaffold the React and TypeScript app. Review the agent's changes and verify dependency installation, type-checking, and the production build. Capture the real agent sessions from the first implementation step.
- [ ] 1.3 Set up reviewer sign-in and owner access. Verify sign-in, sign-out, signed-out route protection, and denied access from a second account. Document local environment setup.

## 2. Form editor

- [ ] 2.1 Add the Forms list and persistent drafts with all three question types, required settings, and keyboard-accessible reorder controls. Verify a saved form reopens correctly and failed saves can be retried.
- [ ] 2.2 Build the shared form renderer and desktop preview using DESIGN.md. Verify editing controls are on the left, the right preview updates immediately, validation appears by the affected field, mobile switching preserves edits at 390 px, and preview tests create no response records.

## 3. Publishing and responses

- [ ] 3.1 Add publishing, Copy link, Open form, and Publish changes. Verify the signed-out public URL, clipboard fallback, and isolation between draft edits and the published form.
- [ ] 3.2 Add server-side submission validation and the owner’s Responses view. Verify required-field feedback, persistent answers, and accurate question labels after edits.
- [ ] 3.3 Add Unpublish with confirmation and enforce closure at submission time. Verify a stale open tab cannot submit after closure and earlier responses remain accessible to the owner.

## 4. Reviewer handoff

- [ ] 4.1 Decide on the hosted backend, reviewer account setup, and optional Docker support. Sync the local project to the personal GitHub repository, deploy the frontend to Vercel, and verify sign-in, creation, publication, public submission, response review, and closure on the live deployment.
- [ ] 4.2 Prepare the client-style handoff with the live URL and credentials, repository link, agent session logs, and a short write-up explaining what the MVP does, how it works, why the features were chosen, and what comes next. Verify the reviewer can access each item.
