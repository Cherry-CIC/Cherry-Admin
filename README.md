# Cherry Admin

React + TypeScript operations console for Cherry.

## Tech stack

- React
- TypeScript
- Vite
- TanStack Table
- TanStack Query
- Firebase Authentication
- CSS for application styling

## Local development

```bash
cp .env.example .env.local
npm install
npm run dev
```

Local development uses the dev backend by default.

## Live Services

- Dev: https://cherry-admin-401854471349.europe-west2.run.app
- Production: https://cherry-admin-166746898861.europe-west2.run.app

## API Documentation

- [Dev Swagger UI](https://cherry-backend-401854471349.europe-west2.run.app/api-docs)
- [Production Swagger UI](https://cherry-backend-166746898861.europe-west2.run.app/api-docs)

## Reports

The current backend supports review without [backend #92](https://github.com/Cherry-CIC/cherry-Backend/pull/92).

- Choose Reports, filter by status and select a case. Match the target ID and check the listing details where available. Record a decision without personal details and choose Save changes. Refresh discards unsaved edits.
- Use one reviewer per case. The dashboard checks for changes before saving. The current backend cannot prevent a simultaneous update between that check and the write.
- Resolved and Rejected close a report. Closing a report does not delete the listing, remove the message or start a retention timer on the current backend. Other reports, sales, pending payments, moderation and retention holds can still prevent deletion.

### With backend #92

When the API supplies listing context, active listings support authenticated photo previews and hiding with confirmation. Hiding leaves the report open. Only an explicit seller-removal decision shows “Removed by seller” and a read-only view. A later listing deletion does not replace a moderator’s decision. Follow any closure warning and removal date shown by the dashboard. Reopening cannot recover discarded information.

### Verification and release

Use disposable data and a test admin. Check filtering, pagination, missing listings and access denial. Disconnect and reconnect with a draft. Switch accounts during a save and check that no decision is sent under the second account. Change a case in a second tab and check that the first tab refuses a stale save. Resolve the last open report and check that the seller can delete an otherwise eligible listing.

Pushing to main deploys production. A manual deployment from a feature branch will be replaced by the next deployment from main. To roll back a branch deployment, run the production workflow from the last known good main revision.
