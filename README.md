# Twitter Clone

A full-stack Twitter-inspired social media application built using TypeScript and guided AI development.

## Pass 2 readiness update

The user reports all nine main-database migrations structurally verified and migration history reconciled. Restricted-role audits recorded 12 PASS, 8 reviewed findings and zero FAIL; both restricted roles use NOINHERIT. CAPTCHA client environment bundling is fixed, and an enabled production build and mocked-provider browser check passed. Isolated Supabase authentication, invalid-CAPTCHA rejection, four mobile checks and four normal-development restoration checks passed as user-reported; temporary overrides were removed. A subsequent isolated Gmail SMTP run resolved the earlier confirmation callback gap: registration/confirmation 5/5 and password recovery 6/6 passed as user-reported. Production Turnstile credentials, main SMTP activation, Google OAuth publication and deployment acceptance remain pending; see PROGRESS.md.

Pass 2 provider readiness is user-reported: free Cloudflare account created; Google OAuth local readiness 10/10 with automatic identity linking, external audience in Testing and three non-sensitive identity scopes; and Cloudinary free-plan usage 0.27/25 credits at review time. Cloudinary's main-database audit found 17 development-namespace assets and no production or malformed assets. Deployment proposes the same product environment and `development` namespace; shared infrastructure, provider suitability and deployed media lifecycle remain to be verified. A production Turnstile widget awaits the Vercel hostname. Gmail SMTP is for limited MVP use, not guaranteed delivery at scale.

Approved future Pass 7 targets 5–6 years of maintainable operation at zero additional infrastructure expenditure, subject to provider policies. It includes secure database/media backups and restoration testing, quota and dependency maintenance, credential recovery and provider migration; neither uninterrupted availability nor permanent free-tier access is promised.

Consolidation verification passed API 97, frontend Node 55, browser 78 and Storybook 128 tests (358 total); the browser run skipped seven CAPTCHA configuration-specific cases. Workspace typecheck, production builds, Storybook build and diff check passed. Lint reported four existing warnings. Older phase-specific status and verification notes below are historical snapshots.

## Production Readiness Pass 1

Pass 1 security implementation and automation are complete; the application is not deployed or production-accepted. Rate limits: API 240/minute/source; mutations 60/5 minutes/user; media 12/10 minutes/user; Socket.io handshakes 30/5 minutes/source; OAuth starts 10/10 minutes/source per Vercel instance. Storage expires entries and fails closed at 10,000 active entries. These are process-local and not distributed protection.

Production needs `AUTH_CAPTCHA_REQUIRED=true`, `NEXT_PUBLIC_AUTH_CAPTCHA_REQUIRED=true` and `NEXT_PUBLIC_TURNSTILE_SITE_KEY`; configure the Turnstile secret only in Supabase/Cloudflare. Set `RATE_LIMIT_TRUST_PROXY_HOPS` only after forwarding-header verification. Pass 1 results: API 97/97, web Node 55/55, browser 77/77, Storybook 128/128, 357 total; typecheck, lint, builds, Storybook build and diff check passed. Lint retained four pre-existing warnings. Isolated manual CAPTCHA checks are now user-reported above. Production provider CAPTCHA/rate limits, Vercel WAF terms, distributed OAuth protection, OAuth/SMTP/HTTPS/logs, public artwork clearance and deployment acceptance remain incomplete.

**Public Storybook:** https://twitter-clone-storybook.vercel.app

## Phase 9.1 authentication experience

Phase 9.1 is implementation-complete and uncommitted. The approved Twittr landing page now serves signed-out visitors at `/`; authenticated users retain the protected Home shell and incomplete users retain onboarding routing. Existing email/password, Google OAuth, confirmation, recovery/reset and onboarding logic is unchanged. Authentication URLs drive one desktop/tablet dialog or one mobile full-screen form, preserving direct navigation, history, keyboard behavior and form security controls. The supplied bird artwork retains its approved appearance; pointer illumination now restores safely after navigation and respects touch and reduced-motion fallbacks.

User-reported manual acceptance passed visual/responsive 6/6 and functional authentication 11/11. Final automated verification passed frontend Node 53/53, backend 95/95, browser integration 77/77 and Storybook 128/128 (353 reported passes); workspace typecheck, production builds, Storybook production build and `git diff --check` passed. ESLint has four pre-existing warnings. This is not deployment acceptance: obtain public-use branding clearance or replace the supplied bird artwork before public release, then complete the documented production OAuth/SMTP, HTTPS/CORS, rate-limiting, log-redaction, migration and live-environment checks.

## Project Status

Phase 7 media is complete at commit `3be0051` (push user-reported). Phase 8 notifications and UI refinements are implementation-complete, uncommitted and ready for explicit commit approval. The owner reports main notification migration and listener role installed, Express subscribed, and 10/11 live verification categories passed; account isolation was verified in mocked mounted-browser tests only. This is not public-deployment acceptance.

Notifications use persistent database records, post-commit LISTEN/NOTIFY hints, a restricted TLS-verified listener, authenticated recipient-specific Socket.io rooms and authoritative caller-scoped REST refetching. `/notifications` offers All/Unread filters, cursor pages, individual and bulk read actions, and responsive navigation badges. Session leases clear private caches and disconnect sockets on logout or account switch. Socket authentication rejection may remain disconnected until token refresh or provider remount; REST stays available.

The notification UI uses outlined pink heart and blue follow/reply inline SVGs, clickable rows, equal-width tabs with a full-width 3px blue underline and a compact borderless read action. Post images are borderless with rounded clipping; visible keyboard focus is preserved. Post/reply previews and specific-reply navigation are not in the existing contract/routes. The design preference is minimal flat layouts, subtle separators and theme-aware hover, ghost secondary actions, outlined Lucide-style icons, consistent radii and 150–200ms reduced-motion-aware transitions; retain functional borders, contrast and touch targets. Lucide is not currently installed.

The pre-refinement Phase 8 regression passed 331/331: backend 95, standalone frontend 53, mounted browser 73 and Storybook 110, versus the Phase 7 baseline of 302. Typecheck, lint, production build and Storybook build passed; four lint warnings remain. The full run preceded a test-only lint correction and affected checks were rerun. Post-refinement focused checks passed 20/20 separately: notification browser 5, post media browser 1 and Storybook 14; web typecheck, lint and diff checks passed. These runs were not repeated for this documentation update.

Outstanding: live account-switch isolation, token-expiry recovery, application database-listener interruption/recovery, live notification pagination with sufficient records, deployed reconnection, physical-device verification and migration-history reconciliation. Proposed Phase 8.5 is a minimal responsive discovery sidebar with search, suggestions, existing follow/unfollow controls and profile navigation; it is not implemented and requires architecture review and scope confirmation after the mandatory MVP is deployed and working.

The user reports final automated regression of 302/302: backend 89/89, Storybook 100/100, frontend browser integration 66/66 and standalone frontend 47/47. Workspace typecheck, production build, Storybook build and diff check passed; ESLint reported zero errors and four warnings. Manual avatar, post image, profile editor, resizing, duplicate submission and network recovery checks passed. These results were supplied by the user and were not rerun during this documentation task.

Render sleep delays cleanup; Cloudinary's 60-second timeout measures socket inactivity, not total elapsed time; uncertain uploads require repeated reconciliation; and frontend retry keys do not survive reload. Main Supabase migration-history reconciliation is now user-reported complete. Lint and Storybook bundling warnings and responsive testing scripts are deferred to Phase 9. Preserve free-tier operation and complete detailed learning after development and deployment.

The npm-workspaces monorepo is initialized. The Next.js App Router frontend, Express TypeScript API, shared package and Supabase migration directory are scaffolded.

shadcn/ui is initialized in `apps/web` with the Radix Nova preset and CSS variables. The centralized Twitter-inspired light/dark design tokens preserve Geist typography and define semantic colors, spacing, radius and shadows.

### Earlier feature checkpoints

The following records are historical checkpoints; the current Phase 8 status above supersedes their then-pending work.

The user reports the Replies migration was applied to test and main, isolated rollback verification passed and all five live acceptance checks passed. Main preflight output was not explicitly supplied. Actual concurrent database transactions and live multi-page reply pagination remain unverified; notification integrity was checked in isolation, while timing-dependent recovery and account isolation were simulated. Durable idempotency and migration-history reconciliation remain deferred. See PROGRESS.md.

The user confirms the Likes migration was applied to test and main, isolated SQL verification passed with rollback, main preflight passed 5/5, and manual Likes acceptance passed including cross-tab synchronization, counts and keyboard accessibility. Automated mutation regression passed 33/33. Live interrupted-mutation and pending-account-switch scenarios and duplicate-notification verification remain pending, as does migration-history reconciliation. The final PostCard visual refinements have automated coverage but await separate manual acceptance. Profile pinning is deferred for separate planning. See PROGRESS.md for provenance and remaining limitations.

Home shows chronological own and followed posts with cursor-based infinite scrolling, a Load more fallback, and session-scoped cache reconciliation after posting, deletion and follow changes. The user reports 34/34 frontend checks and five final cache checks passed. Backend regression passed 52/52, the production build passed, and the previously recorded mounted tests passed 25/25 and cache tests 2/2. User-reported live results were not independently rerun here.

The user reports the feed migration and security verification passed on the main database and live API checks passed 16/16, including identity, verified email, membership, response contract and no-store headers. Temporary posts, follow relationships and follow notifications were cleaned up and the original follow relationship restored. Backend mock tests passed 51/51 plus a separate cursor boundary test 1/1. Live results were not independently rerun in this documentation task. Live multi-page HTTP pagination, migration-history reconciliation, production-scale performance and two existing frontend lint warnings remain pending.

The foundation provides shared API contracts, sanitized backend errors, an authenticated frontend API client and identity-scoped QueryClient and keys. Private mutations use the session-aware wrappers and `effects.commit` described in ARCHITECTURE.md. Deployed CORS verification remains pending.

Follow system: authenticated, onboarded callers can follow/unfollow through `PUT`/`DELETE /api/profiles/:username/follow`, retrieve viewer-relative status and exact counts on profiles, and browse `GET /api/profiles/:username/followers` or `/following` using 20-item timestamp/ID cursor pages. Profile and list controls optimistically synchronize viewer-scoped caches, roll back on failure and reconcile against the server; a failed authoritative refresh locks the affected control until reload. Profile and list pages provide confirmation, loading, empty and error states. The existing follow notification trigger supplies persistent notifications.

The shared shell uses full-width mobile content and bottom navigation below 768px, a flexible timeline beside the compact sidebar from 768–1023px, and a 600px timeline at 1024px and above. Home offers a mobile account drawer and floating compose control; tablet/desktop keep inline composition and sidebar controls. One session-scoped draft and mutation serve inline and responsive compose dialogs, with discard confirmation and focus handling. Drafts and retry keys are in memory and can be lost on reload or shell destruction.

Step 6.6 live/manual acceptance is user-performed: profile follow/unfollow 10/10, social lists 12/12, two-account indicators 8/8, and responsive/drawer/composer/live posting/theme/keyboard checks 16/16 (46/46). Targeted automated Test E passed backend 50/50, mounted Chromium 32/32, focused frontend Node 7/7 and Storybook 94/94; typecheck, lint and diff checks passed. Synthetic mocked pagination covered 47 relationships, not live multi-page data. Physical-device virtual keyboard/safe-area checks, live multi-page pagination and exhaustive accessibility remain pending; existing lint and Storybook warnings remain. These prior results were not rerun during documentation finalization.

Text posts: authenticated, onboarded callers can create via `POST /api/posts`, retrieve profile posts via `GET /api/profiles/:username/posts`, and delete their own via `DELETE /api/posts/:id`. Creation uses a per-user UUID idempotency key and atomic database conflict handling; exact replays return the existing post and mismatched content returns 409. Profile posts use stable timestamp/ID cursor pagination and viewer-scoped, deduplicated infinite queries. The composer keeps the same in-memory key for uncertain retries and unlocks its draft on confirmed initial pre-write rejection. Reloading loses that key; offline-paused mutations currently display “Posting”. The user reports successful reconnection and deletion confirmation.

User-reported acceptance: creation API 9/9, retrieval/deletion API 14/14, frontend functionality 26/26, final UI 7/7 and global interaction styling 7/7. Test data for both accounts was cleaned up. These are not independently rerun live checks. The approved classic Twitter-inspired shell, account menu, loading skeletons and light/dark interaction tokens are implemented. At that earlier checkpoint media uploads and Cloudinary cleanup were pending.

At the earlier Step 6.5 handover, independently run verification was: frontend Node 41/41 with the documented test-only resolver, mounted browser 20/20, Storybook 84/84 and backend 47/47; workspace lint, typecheck, API/web production builds, Storybook build and `git diff --check` passed. Existing Avatar and intentional navigation lint warnings, Storybook build warnings and mocked refresh-token diagnostics remain. Full pgTAP requires an isolated database; migration-history reconciliation, deployed security checks and independent verification of the original PDF remain outstanding.

The user reports successful live authentication, independent logout isolation and overnight session persistence beyond the configured access-token lifetime; exact renewal timing was not inspected. Profile-specific two-account RLS checks passed 22/22 as user-reported. Own-post creation/deletion was also user-confirmed; the temporary RLS harness was removed. The user previously reported all 52 pgTAP assertions passed using simulated roles. Step 6.2 regression passed 20 frontend, 9 backend and 64 Storybook tests, lint, typecheck, both production builds and diff checks. The Avatar lint warning and Storybook module-directive/plugin-timing warnings remain.

The authenticated shell includes responsive navigation, theme and logout controls and a protected homepage. Profile navigation opens the verified account profile; Notifications opens the protected notification page. The server-rendered verified caller profile supplies the account name, handle and avatar or initials without shared caching. The user confirms all seven earlier corrective manual checks passed, separately from automated tests.

The final Step 6.4 review found zero confirmed Critical or High defects. Step 6.4 adds GET /api/profiles/:username, PATCH /api/profiles/me, restricted exact-origin CORS, runtime ProfileResponse validation, viewer-scoped profile queries, a responsive profile page and owner-only text-field editing. Username changes navigate to the updated profile and refresh the server-rendered shell; stale-refetch recovery preserves the dialog while hiding stale profile content. At the Step 6.4 checkpoint, avatar management and profile posts remained future work; text profile posts are now implemented. The user confirms 11 read-only, 17 edit-profile and 22 two-account authorization checks; these are user-reported, not independently verified by this documentation update. Scenario A was accepted with verification limitations, Scenario B passed user verification, and Scenario C recovery passed as reported: two browser PATCH requests, one upstream write and one blocked replay; original profile values were restored. Temporary testing infrastructure was removed.\n\nFinal recorded regression passed frontend Node tests 38/38 in normal React mode and 24/24 in the supported React server-condition subset, configured Vitest 90/90 (14 mounted profile tests plus 76 Storybook tests), backend 45/45, lint, typecheck, API/web builds and Storybook build. Existing Avatar/full-page-navigation lint warnings, Storybook build warnings and expected mocked refresh-token diagnostics remain. Production rate limiting, HTTPS/CORS, OAuth/SMTP configuration, migration-history reconciliation and auth URL/body log redaction remain obligations. Authenticated direct Supabase reads can include avatar_public_id, although the Express response omits it; direct Data API writes can bypass app-level whitespace-only bio normalization. The ID is not an authentication credential. Revisit these boundaries with media/schema work if stricter controls are required. The original PDF brief was present but unavailable to existing PDF readers; requirements review relied on PROJECT_BRIEF.md and does not claim independent PDF verification.

Design System Component Batches 1–3 (13 reusable UI components), application-level theme switching, clean-clone verification and public Storybook deployment are complete. The Step 6.2 shell regression at that milestone passed 64 Storybook tests across 21 files. Storybook is deployed separately on Vercel Hobby at https://twitter-clone-storybook.vercel.app. Automatic redeployment was subsequently verified as reported by the user; exhaustive accessibility compliance is not claimed. See ARCHITECTURE.md and PROGRESS.md for verification details and remaining warnings.

## Technology Stack

### Frontend
- Next.js App Router
- TypeScript
- Tailwind CSS
- shadcn/ui
- Storybook
- TanStack Query

### Backend
- Node.js
- Express.js
- TypeScript
- Socket.io

### Database and External Services
- Supabase PostgreSQL
- Supabase Auth
- Cloudinary

### Deployment
- Vercel — Frontend (public Storybook deployed separately at https://twitter-clone-storybook.vercel.app; main Twitter app not yet deployed)
- Render — Backend (not yet deployed)

## MVP Feature Status

- User authentication (implemented; production configuration and deferred verification remain)
- User profiles and avatar management
- Text and image posts
- Likes and replies (implemented; verification limits remain)
- Follow and unfollow (implemented; live multi-page list verification remains pending)
- Personalized feed
- Real-time notifications (implemented; live and deployment verification limits remain)

All eight feature areas must work on the deployed application: accounts, profiles, text/image posts, following, feed, likes, replies and real-time notifications.
Direct messages, reposts, quote posts, hashtags, trends, search, video, bookmarks, verification, ads and recommendation algorithms are deferred.

## Repository Structure

The project will use a monorepo managed through npm workspaces.

- `apps/web` — Frontend
- `apps/api` — Backend
- `packages/shared` — Shared TypeScript definitions
- `supabase/migrations` — Database migrations

The monorepo is managed with npm workspaces.

## Architecture Overview

```text
Next.js App Router (Vercel)
  | REST API
  | Authenticated Socket.io
  v
Node.js / Express (Render)
  | SQL
  | Identity verification
  v
Supabase PostgreSQL + Supabase Auth

Express -> Cloudinary: authorized image uploads
Cloudinary -> Clients: image delivery
PostgreSQL -> Express -> Socket.io -> Frontend: live notifications
```

## Project Documentation

| File | Purpose |
|---|---|
| AGENTS.md | AI development instructions |
| PROJECT_BRIEF.md | Working requirements reference |
| PROJECT.md | Project requirements and scope |
| ARCHITECTURE.md | System design and technical decisions |
| PROGRESS.md | Development progress and AI handover |
| DECISIONS.md | Technology and design decisions |
| README.md | Project overview and setup |

## Local Development

The API notification listener uses `NOTIFICATION_DATABASE_URL`, `NOTIFICATION_DATABASE_PASSWORD` and `NOTIFICATION_DATABASE_CA`. Configure all three together: the URL identifies the restricted `notification_listener.<project-ref>` role on the Supabase shared session pooler at port 5432, without a password or query parameters; supply the password and CA separately as server-only environment values. The client connects to the existing `NEXT_PUBLIC_API_URL`. The listener reserves one connection separate from the media pool. See [listener setup and verification](supabase/NOTIFICATION_LISTENER_SETUP.md); never commit actual secrets.

The optional media database provider uses the Supabase shared **session** pooler (`5432`), a restricted `media_backend` login and an explicit CA certificate. Set `MEDIA_DATABASE_URL` without a password or query parameters, `MEDIA_DATABASE_PASSWORD`, and `MEDIA_DATABASE_CA` (PEM contents) in the local process environment. All three must be present; missing or invalid configuration fails closed when media access is requested. The pool is bounded; when Cloudinary and restricted database settings are present, the in-process cleanup worker runs at startup and after each 15-minute delay. Never put these values in frontend variables or commit them. The connection check in `apps/api/src/scripts/verify-media-db.ts` is read-only and checks only selected privileges, not the complete role audit.

### Prerequisites

- Node.js 24 LTS
- npm 11

Use the repository root for all npm workspace commands.

### Install

```text
npm install
```

### Environment

From the repository root, copy the workspace templates if the destination files do not already exist (the root `.env.example` is retained for reference and is not loaded by these workspace scripts):

```text
Copy-Item apps/web/.env.example apps/web/.env.local
Copy-Item apps/api/.env.example apps/api/.env
```

Replace the Supabase placeholders in both files with your project's URL and **publishable** key. Never use a secret or service-role key in either template or frontend. The files are Git-ignored; do not commit them.

- `apps/web/.env.local`: `NEXT_PUBLIC_API_URL`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, and server-only `AUTH_SITE_URL` (the trusted app origin, such as `http://localhost:3000` for local development).
- `apps/api/.env`: `PORT`, `FRONTEND_ORIGIN`, `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`.

Next.js loads its workspace file automatically. The API's `dev` and `start` scripts load its optional `.env` using Node.js 24; existing process environment variables take precedence. The API defaults to port 3001 if `PORT` is absent. Restart development servers after changes. `NEXT_PUBLIC_` values are public and embedded at build time; set them before building. Supabase clients, the response-aware cookie adapter and Zod 4.6.7 validation are in place. The onboarding Suspense boundary uses `connection()` so authentication and profile checks run at request time without sharing private cached data; the user reports the fix is live-verified.

For local cross-origin browser access, set API `FRONTEND_ORIGIN=http://localhost:3000` (also the non-production default). The origin must exactly match the browser frontend origin. In production set `NODE_ENV=production` and explicitly configure `FRONTEND_ORIGIN` as the deployed HTTPS frontend origin; missing or invalid configuration denies cross-origin requests. The API allows GET, PATCH, POST, PUT, DELETE and preflight OPTIONS with Authorization, Content-Type and Idempotency-Key, without cookie credentials. CORS does not replace authentication or RLS. Verify the deployed configuration before release.

For registration, add `AUTH_SITE_URL` to an existing web `.env.local` if it is missing, using the exact origin used in the browser. Configure Supabase's allowed redirect URLs to include that origin's `/auth/confirm` path and keep email confirmation enabled. The PKCE confirmation link must be opened in the same browser and device that registered; if the code has expired or the verifier is unavailable, start registration again. Passwords require at least eight Unicode code points and no more than 72 UTF-8 bytes. Default Supabase email delivery is restricted to project-team addresses and has a low quota; production-ready SMTP remains a separate task. Do not log confirmation URLs or request bodies at the hosting or proxy layer. The user reports Google account linking, new-user onboarding, repeat sign-in, and abandoned sign-in were verified, with exactly two users and two profiles in the database. Actual Google cancellation callbacks have automated coverage only; failed OAuth redirects to registration and production OAuth configuration is pending. Exact session-refresh timing, broader two-account RLS and resource authorization remain to be tested; the user-reported live flow does not constitute comprehensive security verification.

### Development

Start the frontend and API together:

```text
npm run dev
```

- Web: `http://localhost:3000`
- API: `http://localhost:3001`
- API health check: `http://localhost:3001/health`

Start one workspace only when needed:

```text
npm run dev --workspace apps/web
npm run dev --workspace apps/api
```

Password recovery uses Supabase PKCE and a server-verified session. The user confirms the localhost `/auth/recovery` redirect and reports successful recovery email, callback, password reset, old-password rejection and new-password login. Link reuse remains inconclusive; cross-device revocation is unverified. A later recovery email was not received; a Supabase rate limit is suspected but unconfirmed by logs. Remaining recovery tests are deferred to final authentication verification. The recovery implementation run passed frontend authentication tests 17/17, Storybook 60/60, lint, typecheck and build, with the existing Avatar warning. The homepage is now server-guarded. See DECISIONS.md for the approved security limitations.

### Storybook

- **Public deployment:** https://twitter-clone-storybook.vercel.app (Vercel Hobby free tier, separate from the future Next.js application; preset `Other`, root `apps/web`, build `npm run build-storybook`, output `storybook-static`).

Start the local Storybook server on port 6006:

```text
npm run storybook
```

Build the static Storybook output:

```text
npm run build-storybook
```

Run Storybook interaction tests (Vitest `5.1.2`, `@vitest/browser` `5.1.2`, `@vitest/browser-playwright` `5.1.2`, `playwright` `1.65.2`, `@storybook/addon-vitest` `11.0.2`; requires Playwright Chromium installed via `npx playwright install chromium`):

```text
npm run test-storybook
```

Storybook uses the frontend's shared design tokens and Geist typography on the root HTML element so portaled components inherit Geist in both light and dark previews; its independent preview theme selector remains separate from application-level theme switching (`ThemeProvider` / `ThemeToggle`).

### Verification

In `apps/web`, `typecheck` runs `next typegen && tsc --noEmit` so Next.js route/layout types (such as `LayoutProps`) are generated on fresh clones without requiring a prior `next build`.

For the frontend Node tests, run from `apps/web` so TypeScript path aliases resolve. The test-only resolver maps the `server-only` marker to Next's empty server implementation; it does not test the client/server import boundary and is not used by the application build:

```powershell
Set-Location apps/web
node --import ./tests/server-only-resolver.mjs --import tsx --test tests/*.test.ts
Set-Location ../..
```

To run only the login/logout test, replace `tests/*.test.ts` with `tests/login-logout.test.ts`. Run the Next.js build separately to verify application bundling.

From the repository root, run the backend, Storybook and workspace checks:

```powershell
npm run test --workspace apps/api
npm run test-storybook
npm run typecheck
npm run lint
npm run build
npm run build-storybook
git diff --check
```

Run the browser integration suite from `apps/web` (Playwright Chromium is required):

```powershell
Set-Location apps/web
npx vitest --project=profile-integration --run
Set-Location ../..
```

## Development Methodology

Plan → Build → Test → Understand → Document → Commit

The project follows guided AI development with manual review and verification. ChatGPT is architect, planner, mentor and reviewer; Codex is the primary implementation assistant, GitHub Copilot the secondary assistant and Google Antigravity the backup. No additional expenditure is approved.

## Engineering and Delivery Requirements

- Strict TypeScript throughout; do not use `any` to suppress errors.
- Schema-based API input validation.
- Environment variables for secrets and a placeholder `.env.example`.
- Loading, empty and error states for data-fetching screens.
- Responsive mobile and desktop layouts.
- Centralized Tailwind/CSS design tokens, customized shadcn/ui components and public Storybook documentation.
- Accessible contrast, keyboard operation and visible focus indicators.
- Deploy during week one and repeatedly thereafter.

Required deliverables are a live app, public GitHub repository, public Storybook, DECISIONS.md and this README's architecture diagram.

## Cost Constraint

The project targets zero additional expenditure using free-tier services.
