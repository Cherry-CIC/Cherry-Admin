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

Deploy [backend PR #92](https://github.com/Cherry-CIC/cherry-Backend/pull/92) before this dashboard. Pushing to main triggers the production deployment workflow.

- Select Reports, filter by status and open a case. Photos use authenticated admin requests and temporary local previews. Refresh before acting if a listing has changed.
- To hide an active listing, save any edits first. Hiding requires confirmation and leaves the report open. The moderation reason is a fixed code, separate from the private note.
- When a seller deletes an eligible listing, open and reviewing reports close automatically. Find them under Resolved. The read-only view shows “Removed by seller” and the report and closure dates. Earlier moderator decisions keep their original status.
- Manual closure removes the reporter ID and message unless held. Product reports closed through the new API are due for removal after three calendar months unless reopened or held. Reopening cannot recover discarded information.

### Check in development

Use disposable listings and a test admin. Delete an item with two outstanding reports. Check that both appear under Resolved without photos, notes or actions. Try saving from a tab opened before deletion, then refresh. Verify active listing photos, notes, status changes and hiding. Check non-admin access and the queue at desktop and mobile widths.
