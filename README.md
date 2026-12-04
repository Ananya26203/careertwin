# CareerTwin — Career Operating System

React / Express / tRPC / Drizzle starter, adapted from the Sandbox web-db-user template.

- `pnpm dev`: development server; honors `PORT` (default 3000).
- `pnpm build` / `pnpm start`: build and serve `dist/index.js` and `dist/public/`.
- `pnpm db:migrate`: apply checked-in migrations. `pnpm db:push`: generate and apply new schema changes.
- `pnpm check` / `pnpm test`: types and application tests.

Start with the Webdev skill's default-template guide. Platform login, storage, payments and service contracts live in its shared references; read the relevant capability before extending its helper.

`server/_core/publicConfig.ts` exposes only named public runtime values. Private keys stay server-side. The platform serves managed `/manus-storage/` assets; the application does not register a second proxy.

Platform configuration is readable and editable through `webdev.config`. Default settings are initial values, not enforced constraints. The agent may modify the files, commands and configuration or follow the flexible guide for another stack.

## Vercel

The checked-in `vercel.json` builds the client with `pnpm build:static` and publishes **only `dist/public`**. Do not select `dist` as the output directory: `pnpm build` puts the standalone Node server at `dist/index.js`, which must never be served as a static homepage. The repository root must be the Vercel project root, not `client/` or `dist/`.

`api/index.ts` exports the API-only Express app as a Vercel Node function. `/api/*` rewrites to that function; other page paths fall back to `/index.html`, while existing assets remain static. The function does not start a port listener or import Vite. The existing `pnpm dev`, `pnpm build`, `pnpm start` and Docker workflow still use `server/_core/index.ts`.

For this GitHub profile repository, select **`careertwin`** as the Vercel production branch. Do not merge the app into the profile repository's `main` branch merely to deploy it. Pushing `careertwin` may automatically redeploy the linked project.

The demo UI and disclosed AI fallbacks run without platform credentials. Live AI needs authorized `MANUS_API_URL` and server-only `MANUS_API_KEY` values in the appropriate Vercel environment. Real account persistence additionally needs `DATABASE_URL`; Manus sign-in needs authorized `MANUS_PROJECT_ID`, `MANUS_OAUTH_PORTAL_URL`, `MANUS_OAUTH_API_URL`, and `MANUS_JWT_SECRET` values and a provider-approved callback at the deployed `/api/oauth/callback` URL. A public `MANUS_API_BROWSER_KEY` is optional. Configure credentials through the hosting provider's protected environment UI; do not commit them, add `VITE_` prefixes to private keys, or assume sandbox credentials are portable.

On Vercel, `/api/platform/config.js` is generated at request time from the existing public whitelist. The Vite build omits its static copy there. Choose a supported Node.js version (22.x or newer) and redeploy after environment changes. The configured API duration is 60 seconds, subject to the Vercel plan's limits; serverless rate limits are per warm instance, not a distributed abuse-control guarantee.

After an authorized deployment, verify `/` responds with HTML, `/simulations` and `/roadmap` load directly, `/api/health` returns `{ "status": "ok" }`, and `/api/trpc/auth.me` returns a tRPC JSON response. The old raw `dist/index.js` must not be part of the public output.
