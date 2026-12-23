# Form builder design reference

**Live preview**

Keep it visible beside the editor on desktop so creators can check the respondent’s view while writing questions. On narrow screens, switch between Edit and Preview without losing draft changes.

## Product and references

The MVP helps small teams create a form, share it, and collect responses. The assignment requires login and form creation. Publishing and response review are proposed additions so the reviewer can try the complete workflow.

- **Workflow patterns.** Use the reference for keyboard-accessible list filters, autosave feedback, destructive confirmations, and the editor with live preview. Check that these workflows reflow on narrow screens and keep mobile controls at least 44 px wide and tall. [Common SaaS Workflow Patterns](https://gist.github.com/d4ef3a652872cb5a91aa529db98d62dd)
- **Workflow style reference.** Use warm paper surfaces, lightweight serif headings, fine dividers, and outlined actions across the existing Shorty screens.
- **Tally editor screenshot.** Use its white form surface, generous space between questions, large title, and clear primary action as visual cues.
- **Systeme.io setup screenshot.** Use its visible labels, grouped inputs, and clear draft and next-step actions as interaction cues.
- **Our editor.** Give the question list and respondent preview their own columns. Use one slim header for navigation, save status, and publishing.

## Visual tokens

| Role | Token | Light | Dark |
| --- | --- | --- | --- |
| Workspace background | `--canvas` | `#F8F6F1` | `#1B1A17` |
| Paper and input surfaces | `--surface` | `#FFFFFF` | `#24221F` |
| Tinted surface | `--paper-tint` | `#FBF9F4` | `#2C2925` |
| Primary text | `--ink` | `#25231F` | `#F2EDE4` |
| Helper text | `--text-muted` | `#625D54` | `#C1B8AA` |
| Section dividers | `--divider` | `#E6E0D6` | `#433D35` |
| Field outlines | `--control-border` | `#8A8174` | `#817769` |
| Active tabs and keyboard focus | `--sage` | `#547E69` | `#9DC7AE` |
| Error text and outline | `--error` | `#9B2525` | `#FFADA8` |

Use locally hosted Crimson Pro at weight 300 for headings and Inter for body text and controls. Use an 8 px radius on controls, a 12 px radius on cards, and a 44 px minimum touch target. Give main actions an ink outline and reserve the shadow for the preview and floating menu. Use a 2 px focus outline with a 2 px offset and written labels alongside status or error colors.

Use the browser’s system appearance by default. The Appearance control offers System, Light, and Dark in the workspace header and above public forms. Save the visitor’s choice in their browser and apply it to previews, confirmations, and dialogs.

## Screen layout and behavior

| Screen | Direction |
| --- | --- |
| Sign in | Narrow column with visible email and password labels. Put the demo credentials in the reviewer handoff. |
| Forms | Show the title, status, and date for each form. Default to All forms sorted by Last edited. Offer Draft and Published filters and A–Z and Last created sorting. Use **New form** as the main action. Put a delete button beside each form and confirm with the form name before deleting it. |
| Editor | Show the form title and description above its question list. Offer Free text, Single choice, and Multiple choice with a distinct icon for each. Give each question a label, a required setting, and keyboard-accessible move and remove controls. |
| Live preview | Use the same React renderer as the public form. Show draft changes immediately. Allow the creator to try validation here without recording a response. |
| Published form | Use a single form surface up to 650 px wide. Keep labels visible, show validation beside the affected question, and display a confirmation after submission. |
| Responses | Show a useful empty state before the first response, then a simple dated list with each submission’s answers available on selection. |

At 1024 px and wider, use two columns with a 36 px gap in a container capped at 1160 px. Keep the editing column slightly wider. Below 1024 px, use one pane at a time with clearly labeled Edit and Preview controls. At 390 px, use 16 px side padding and let the header wrap. Keep Publish reachable without covering the content.

Show a skip link on keyboard focus and provide links to move between editing and preview on desktop. Announce filter results, sort order, and changes to the preview's question count without interrupting text entry.

Group the Status and Sort controls on the left above the Forms list. Use an icon beside each current selection and align the menu to the start of its trigger. Keep action buttons compact on desktop and leave at least 44 px of height on touch layouts.

## Editor interaction

- Put the question list, Add question, and question settings in the left column. Reserve the right column for the persistent respondent preview. Keep form-level actions in the header and sharing actions together.
- Give each action one clear location. Autosave draft edits after a short pause and show a single save status beside **Publish**. Question labels appear in the preview as respondents will see them.
- Place compact **Undo** and **Redo** controls beside the **Form** and **Thank you** tabs. The controls apply to the whole draft and stay available in either editing view, including after saves and publishes.
- Put **Form** and **Thank you** on the left and a separate **Responses** action on the right. Use the six-dot handle to reorder questions with a pointer, touch or keyboard.
- Give **Thank you** its own title and message inputs with a preview of the screen that follows a successful submission. Empty inputs use the default confirmation copy.
- Confirm before removing a question or choice option. Name what will be removed, focus **Cancel** first, and allow Undo after removal.
- Show an error when the user leaves an invalid field or attempts an action that requires it. Place the message beside the affected field or action, explain how to fix it, and clear it after correction. For a failed save, use the save status area and offer Retry there.
- Use descriptive link labels. **Open form** navigates to the public URL. **Copy link** copies that same URL and confirms the result beside the sharing controls.

## Example form for the deck and demo

**Workshop feedback**

- How useful was the workshop? Single choice, required. Options are Very useful, Somewhat useful, and Not useful.
- What should we improve? Free text, optional.

## Publishing controls

- **Publish** makes the form available at a public URL. Open the menu beneath the publish button after success. Group **Copy link**, **Open form**, and **Unpublish** there. Confirm successful copying with **Link copied** and keep the URL selectable if clipboard access fails.
- **Publish changes** updates the public form and reopens the same menu. Draft edits stay in the editor and live preview until the owner publishes them.
- **Unpublish** is available from the published form’s actions. Confirm that the public form will stop accepting submissions before applying the change. The public URL then shows **This form is no longer accepting responses**. The owner can continue editing the draft and viewing existing responses.

## Acceptance checks

- A reviewer can sign in, create the example form, and see each editor change reflected in the always-visible desktop preview.
- The editor reports Saving, Saved, or Couldn’t save. A failed save leaves the draft available for retry.
- A respondent can open the published URL without signing in, correct a required-field error, and submit successfully.
- The owner can see the submitted answers in Responses.
- The owner can copy the public URL after publishing, then unpublish the form. Reopening the URL shows the closed state. A respondent who already has the form open cannot submit after it closes, and existing responses remain visible to the owner.
- At 390 px, users can edit, preview, publish, and submit without horizontal scrolling.
- The full flow works with a keyboard. Labels, focus indicators, and error text remain visible.
