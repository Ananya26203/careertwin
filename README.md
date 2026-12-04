# CareerTwin — Career Operating System

React / Express / tRPC / Drizzle starter, adapted from the Sandbox web-db-user template.

- Each person signs up at `/auth` with their own name, email, and password. Accounts and private progress use the managed MySQL database. Passwords are salted scrypt hashes, sessions are opaque random tokens stored only as hashes server-side, and logout revokes the current session.
- New accounts start with their own onboarding, not the sample Ananya profile. Demo mode is explicitly separate and stores progress on the device. Password recovery and email verification are not offered without a configured mail service.
- Browser API requests include `X-CareerTwin-Client: web`; cookie-authenticated mutations reject requests without that custom header. Do not enable permissive cross-origin CORS. Public HTTPS uses a separate `careertwin_session` HttpOnly cookie with `SameSite=None; Secure` for embedded Preview compatibility; browsers can still block third-party cookies, so the login page verifies the cookie before opening an account.
- The career mentor uses server-only `MANUS_API_URL` / `MANUS_API_KEY` with `gemini-3.5-flash-lite`, a compact evidence snapshot and the six most recent conversation messages. Anonymous demo visitors receive disclosed context-based guidance without paid AI calls. Account requests have bounded deadlines, transient retries and in-process quotas; identical personal answers are not shared across users. These quotas are not a distributed spending guarantee across multiple instances; public AI uses the project owner's AI allowance.
- `pnpm dev`: development server; honors `PORT` (default 3000).
- `pnpm build` / `pnpm start`: build and serve `dist/index.js` and `dist/public/`.
- `pnpm db:migrate`: apply checked-in migrations. `pnpm db:push`: generate and apply new schema changes.
- `pnpm check` / `pnpm test`: types and application tests.

Start with the Webdev skill's default-template guide. Platform login, storage, payments and service contracts live in its shared references; read the relevant capability before extending its helper.

`server/_core/publicConfig.ts` exposes only named public runtime values. Private keys stay server-side. The platform serves managed `/manus-storage/` assets; the application does not register a second proxy.

Platform configuration is readable and editable through `webdev.config`. Default settings are initial values, not enforced constraints. The agent may modify the files, commands and configuration or follow the flexible guide for another stack.

## Live hosting for this copy

This copied project is connected to `Ananya26203/careertwin` on `main`. The frontend and Express API deploy together through the checked-in Dockerfile on Manus hosting, using the managed database and project runtime AI credentials. Apply checked-in additive migrations once before a deployment that needs them; do not depend on schema changes during an image build. Manus project visibility is separate from email/password authentication: select Public in the publication card to let people reach the application without a platform access gate, then each person signs into their own CareerTwin account.

The Vercel notes below describe optional external deployment and the original repository's historical branch arrangement; they do not change this copy's canonical `main` branch. External hosts do not automatically receive Manus-managed database or service credentials.

## Vercel

The checked-in `vercel.json` builds the client with `pnpm build:static` and publishes **only `dist/public`**. Do not select `dist` as the output directory: `pnpm build` puts the standalone Node server at `dist/index.js`, which must never be served as a static homepage. The repository root must be the Vercel project root, not `client/` or `dist/`.

`api/index.ts` exports the API-only Express app as a Vercel Node function. `/api/*` rewrites to that function; other page paths fall back to `/index.html`, while existing assets remain static. The function does not start a port listener or import Vite. The existing `pnpm dev`, `pnpm build`, `pnpm start` and Docker workflow still use `server/_core/index.ts`.

For this GitHub profile repository, select **`careertwin`** as the Vercel production branch. Do not merge the app into the profile repository's `main` branch merely to deploy it. Pushing `careertwin` may automatically redeploy the linked project.

The demo UI and disclosed AI fallbacks run without platform credentials. Live AI needs authorized `MANUS_API_URL` and server-only `MANUS_API_KEY` values in the appropriate Vercel environment. Real email/password account persistence additionally needs an authorized `DATABASE_URL` and the checked-in migrations; application login no longer requires Manus OAuth callbacks or JWT signing secrets. A public `MANUS_API_BROWSER_KEY` is optional. Configure credentials through the hosting provider's protected environment UI; do not commit them, add `VITE_` prefixes to private keys, or assume sandbox credentials are portable.

On Vercel, `/api/platform/config.js` is generated at request time from the existing public whitelist. The Vite build omits its static copy there. Choose a supported Node.js version (22.x or newer) and redeploy after environment changes. The configured API duration is 60 seconds, subject to the Vercel plan's limits; serverless rate limits are per warm instance, not a distributed abuse-control guarantee.

After an authorized deployment, verify `/` responds with HTML, `/simulations` and `/roadmap` load directly, `/api/health` returns `{ "status": "ok" }`, and `/api/trpc/auth.me` returns a tRPC JSON response. The old raw `dist/index.js` must not be part of the public output.
