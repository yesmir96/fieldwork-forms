# Form builder QA

Build and verify locally first. After the project is synced to GitHub and deployed to Vercel, repeat the reviewer flow using the hosted URL in a fresh browser session.

References: [proposal and reviewer acceptance](openspec/changes/build-form-builder-mvp/proposal.md), [capability specs](openspec/changes/build-form-builder-mvp/specs), and [visual reference](DESIGN.md).

## Test setup

Use an owner account, a separate signed-in account for ownership checks, and a signed-out browser session for public forms. Run against test data. Identify the build or commit and record the browser and viewport for each run.

Use a form named **Workshop feedback QA** with these questions:

| Question | Type | Settings |
| --- | --- | --- |
| How useful was the workshop? | Single choice | Required. Options are Very useful, Somewhat useful, and Not useful. |
| What should we improve? | Free text | Optional |
| Which activities should we repeat? | Multiple choice | Required. Options are Live demo, Group exercise, and Q&A. |

## Local checks

| ID | Check | Expected result |
| --- | --- | --- |
| QA-01 | Enter a password, toggle Show password and Hide password using the keyboard, then try incorrect and correct credentials. Sign out and reopen the workspace. | The password starts masked. The toggle preserves the value and keeps the form open. Incorrect credentials show a recoverable error. Correct credentials open Forms. Signing out returns private routes to sign-in. |
| QA-02 | In the second account, try to open the owner’s editor and response URLs. Verify publishing actions also reject that account through the normal service interface. | Drafts, owner controls, and answers are unavailable to the second account. |
| QA-03 | Create the sample form. Edit its title and description, change an option, reorder questions, and remove a temporary question. Wait for Saved, then reload and reopen it from Forms. | The title, description, field types, labels, options, order, and required settings persist through autosave. |
| QA-04 | Interrupt an autosave, then restore connectivity and retry. | The status beside Publish reports the failure and offers Retry. The current edits remain visible and the status changes to Saved after a successful retry. |
| QA-05 | At desktop width, change a question and try the form in Preview. Check the layout at 1024 px and then at 1023 px and 390 px. | Editing controls stay on the left and preview stays on the right at desktop widths. Preview updates immediately without recording a response. Narrow screens use Edit and Preview views, preserve draft edits, and fit without horizontal scrolling. |
| QA-06 | Using only the keyboard, move a question, switch panes on mobile, and navigate the public form. Check the neutral palette and consistent labels against DESIGN.md. | Controls are reachable and operable with visible focus. Labels and written errors are readable. Each action has a clear location. |
| QA-07 | Attempt to publish without a title or questions, then with a blank question label or duplicate choice options. Correct the draft. | No public form is published. Errors identify the affected input and what to fix. Correcting the input clears its message and preserves the draft. |
| QA-08 | Publish the valid form and choose Copy link and Open form from the menu beneath Publish changes. Paste the copied URL into the signed-out session and repeat the copy step with clipboard access unavailable. | Both actions use the same public URL. Successful copying shows a confirmation. If copying fails, the URL remains selectable in the menu. The form opens without sign-in. |
| QA-09 | Enter free text and choose Very useful, then submit with no activity selected. Select Live demo and Q&A and submit again. Check Responses before and after. | The invalid attempt shows an error beside the Multiple choice question, retains the other answers, and records nothing. The valid attempt adds one dated response showing both activities. A new form shows an empty state before any submission. |
| QA-10 | Rename a question and wait for autosave. Reload the public URL before and after Publish changes. Open the response from QA-09. | The public form shows the previous version until publication, then updates at the same URL. The existing response still shows the original question label and answer. |
| QA-11 | Keep the public form open in a signed-out tab. Open the Unpublish confirmation and cancel once, then confirm. Attempt to submit from the already-open tab and revisit the public URL. | Cancel leaves the form open. After confirmation, the old tab cannot record a response and the public URL shows that the form is closed. The owner still has the draft and earlier responses. |
| QA-12 | Cancel a question or option removal, then confirm it. Use Undo and Redo from the editor and with keyboard shortcuts. Undo again and make a new edit. | Cancel preserves the item. Confirm removes it from the draft. Undo restores it in its original position, Redo removes it again, and a new edit clears Redo. The live preview follows the draft. |
| QA-13 | On Forms, cancel deletion of a published test form with a response. Confirm deletion, then reload the Forms list and reopen its former public URL. Also try to delete a test form from a second account. | Cancel leaves the form available. Confirm removes the form and its responses. The former link no longer loads or accepts submissions. The second account cannot delete the owner's form. |

## Hosted reviewer flow

- [ ] Using the deployed URL and supplied credentials, sign in, create the sample form, then reload and reopen it from Forms.
- [ ] Publish and copy the link. Open it signed out, submit one valid response, and verify it in the owner’s Responses view.
- [ ] Unpublish, verify the public link shows the closed state, and check that the earlier response remains visible.
- [ ] Check the handoff includes the working URL and credentials, a GitHub repository link reviewers can access, AI-agent session logs, and the short write-up covering how it works, feature choices, and next steps.

## Results

Record each check ID as **Pass**, **Fail**, **Blocked**, or **Not run**. For failures or blockers, include the build, browser, reproduction steps, and observed result.

| Check | Status | Evidence |
| --- | --- | --- |
| OpenSpec strict validation | Pass | `openspec validate build-form-builder-mvp --strict` |
| Hosted API smoke test with local PostgreSQL | Pass | Chromium verified sign-in, signed-out route protection, draft save and reload, desktop and mobile preview, publish and copy, required answers, submission, stale-tab rejection, and response history. |
| Editor interaction checks | Pass | Chromium verified removal and cancellation, draft history, save status placement, clipboard fallback, and the publishing menu at desktop and mobile widths. |
| Full local checklist QA-01 to QA-12 | Not run | Run all listed scenarios when preparing the reviewer handoff. |
| Hosted API smoke test | Pass | Production sign-in, private access, save and reopen, publish, anonymous submission, and unpublish were verified. |
