# CareerTwin implementation plan

Build the supplied end-to-end Career Operating System using the initialized React 19 / TypeScript / Tailwind / Express / tRPC / Drizzle stack, managed MySQL and the starter's genuine Manus OAuth sign-in/sign-up. Supabase credentials were not supplied; use available managed infrastructure rather than fake authentication. Demo mode is explicitly a sandbox, with isolated browser-local persistence and a reset control. Account mode persists owner-scoped CareerTwin state in MySQL. Public profiles are opt-in snapshots and omit education constraints, private activity and account details.

The product opens into a polished demo dashboard with a working Try CareerTwin Demo banner action; this refinement removes the account-creation call to action and adds no signup flow. Support a six-step onboarding, profile and skill editing, project/repository evidence, a three-stage AI/ML simulation with changeable decisions and explainable score updates, career DNA, ranked skill gaps, task roadmaps, XP and achievements, daily missions, maintenance challenges, rescue plans, What If trajectories, comparisons and switches, proof wallet, contextual mentor, and explainable demo opportunities. Shared scoring utilities own all calculations. Activity rewards are idempotent; changed simulation choices replace rather than stack rewards. Scores are estimated indicators, never validated measurements or employment probabilities.

## Project structure
- `shared/careerTypes.ts`: shared serializable domain contract.
- `shared/careerEngine.ts`: careers, demo data, scoring, projections, evidence updates and matches.
- `client/src/contexts/CareerContext.tsx`: mode-aware state persistence and mutations.
- `client/src/components/career/`: reusable charts, cards, dialogs and app navigation.
- `client/src/pages/`: dashboard, discovery, simulation, skill gaps, roadmap, projection, proof, opportunities, mentor, profile and onboarding.
- `server/careerRouter.ts`: account persistence, opt-in sharing, bounded AI mentor/project analysis and GitHub lookup.
- `drizzle/schema.ts` and migrations: owner-scoped persistent state and public profile snapshots alongside existing OAuth users.
- `client/public/manus-routes.json`: page route manifest.

## Design
Reuse the requested futuristic navy/black SaaS direction. Design movement: precision-oriented dark neo-modernism. Core principles: restrained glass depth, evidence before claims, consistent lavender navigation, and readable data hierarchy. Near-black navy backgrounds separate charcoal cards; electric periwinkle is the signature color, with mint for evidence-based improvements and amber for maintenance. Layout uses a fixed 228px rail and a left-aligned content canvas, a broad top greeting, then asymmetric dashboard panels with a larger readiness card, DNA visualization, and mission surface.

Signature motifs: a twin-orbit brand mark, fine dotted chart guides and subtle lavender halos. Buttons and completed activity transitions provide immediate feedback; animate card entrances and score updates over 180–300ms, respect reduced motion. Typography pairs Manrope headings with Inter body text. Brand essence: an evidence-based career workspace for students who want to build—not merely predict—their future; precise, encouraging, ambitious. Voice examples: “Your next chapter starts with one decision.” and “Small steps. Real evidence.” Logo uses two interlinked tilted loops and a tightly tracked CareerTwin wordmark. No decorative stock hero photos are needed in this data-centric dashboard.

Server and frontend serve together on port 3000 using `pnpm dev`, with production `pnpm build` and the provided Dockerfile. Built-in Gemini mentor calls use server-only project credentials and an explicitly selected catalog model; unavailable services fall back to context-based guidance and disclose that status. GitHub public repository lookup validates github.com URLs and treats activity as supporting evidence only. Demo opportunities never pretend to be live listings.

## Hackathon demo refinement

Preserve the existing dark/lavender branding and every existing route. Do not add pages or a signup flow. Make the app shell's main content the reliable vertical scroll container (min-height: 0 inside a viewport-height flex column), retain scrollable navigation and add approximately 96px of bottom breathing room on desktop and mobile.

Replace fixed simulation analysis with bounded, server-only structured LLM evaluation of each canonical stage/choice, using the existing available Gemini model and strict output validation. Return verdict, explanation, better_approach and bounded skill_impacts. A disclosed choice-specific fallback and retry must preserve a usable demo on timeout/network failure. Extend the shared engine with reversible, persisted AI decision contributions so radar/readiness updates use the returned impacts, before/after changes are visible, and rechoices/retries cannot farm XP or scores. Keep the six original readiness factors/weights and derive the modal breakdown from the exact same calculation, grouping problem-solving, consistency and communication as evidence-backed readiness (35%).

Overview gains a prominent Start here link that enters stage one; the third decision links to My Roadmap. Add a subtle Demo profile label beside Ananya, remove the banner's account-creation CTA rather than introduce a new signup flow, and rename the sidebar item to Simulations. Today's existing mission receives a short response, calls the LLM for one strength and one improvement, then records evidence and the idempotent +10 XP. All three churn stages retain their structure, with more plausible distractors and reasons.

## Vercel deployment correction

The supplied Vercel URL was publishing `dist/` as static output: `/` served the compiled server `index.js`, the frontend existed under `/public/index.html`, and `/simulations` plus `/api/health` returned 404. Repository correction publishes only `dist/public/`, routes SPA deep links to the client, and exports the Express API through a Node function. It extracts shared Express API setup into `server/_core/app.ts` without a port listener or Vite dependency. The existing development server, Docker build/start, design, and routes are preserved. Server-only environment values remain out of public files; external Vercel AI/account services require separately authorized environment configuration and otherwise retain disclosed demo fallbacks.

The user approved pushing commit `3a45148851c95e677beab782427c8b403330c448` to `Ananya26203/Ananya26203:careertwin`; GitHub `main` remains unchanged. Vercel reported a successful branch Preview, but its assigned preview URL is protected by Vercel SSO and the production domain still serves the old JavaScript bundle (with deep links and API returning 404). The Vercel connector is disabled, so the production branch/alias and deployment environment cannot be inspected or changed here. Production promotion is blocked pending Vercel access or the owner's manual change to the Vercel Production Branch. Manus auto-publish remains off; no Manus publication was made.

Deployment references: [Vercel Express exports](https://vercel.com/docs/frameworks/backend/express), [Vite SPA routing](https://vercel.com/docs/frameworks/frontend/vite), and [repository-owned build/output configuration](https://vercel.com/docs/project-configuration/vercel-json).
