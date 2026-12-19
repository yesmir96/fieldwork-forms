# Fieldwork

Fieldwork is a React and TypeScript form builder for small teams collecting feedback. The editor keeps question controls beside a live preview on desktop. Owners can save drafts, publish a public link, review responses, and close a form while keeping its response history.

## Run locally

Use Node 22.13 or later.

```sh
npm ci
npm run dev
```

Open the URL printed by Vite. Select **Use demo credentials**, then **Sign in**. Open the example workshop form or select **New form**. The local API saves data to `.data/fieldwork.sqlite`.

`npm run build` type-checks the project and builds the frontend. `npm run preview` serves that build and the local API.

## Deploy to Vercel

Import the GitHub repository as a Vite project and select Node 22 or later. Connect a PostgreSQL database and set these project environment variables for the deployment:

| Variable | Value |
| --- | --- |
| `DATABASE_URL` | PostgreSQL connection string. Use the provider’s pooled connection string when available. |
| `FIELDWORK_REVIEWER_EMAIL` | Email provided to the reviewer. |
| `FIELDWORK_REVIEWER_PASSWORD` | A unique password provided separately to the reviewer. |

The hosted API creates its two tables on first database use, so use a database account with permission to create tables in the target schema. The deployed app starts with an empty workspace and uses the configured reviewer credentials.

After deployment, use [QA.md](QA.md) to verify login, saved drafts, publishing, signed-out submission, response history, and unpublishing. The [OpenSpec proposal](openspec/changes/build-form-builder-mvp/proposal.md) records the scope and reviewer handoff requirements.
