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
- Closing a product report removes the reporter ID and message unless held. Closing the final report also removes a deleted listing's photos and details unless held or needed for an appeal. Record the reason before choosing appeal retention. Reopening cannot recover discarded evidence.
- Decisions and any appeal evidence expire three calendar months after final closure unless held. See the backend retention guide for operational checks.

### Check in development

Use disposable listings with a test admin. Verify a reported item can be deleted, its report shows Deleted by seller and no Hide button appears. Check the photo, note and status controls. Try a second report on the same item, closing with and without an appeal, a stale edit from another tab, a missing photo and a user without admin access. Check the queue at desktop and mobile widths.
