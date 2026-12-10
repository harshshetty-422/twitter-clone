# Project Development Progress

## 1. Current Status

- Step 6.8 Likes is complete for MVP development; Step 6.9 Replies is next. The user confirms the Likes migration was applied to test and main projects, isolated SQL verification passed with rollback, main preflight passed 5/5, and manual Likes acceptance covered real cross-tab synchronization, count accuracy, heart appearance and keyboard accessibility. These results were not independently rerun in this documentation task. Automated mutation tests passed 33/33; the latest PostCard Storybook and mounted post tests passed 4/4 and 16/16 respectively. Final PostCard visual refinements have not received separate manual acceptance. Live interrupted-mutation and pending-mutation account-switch scenarios remain unverified (simulated tests passed); live duplicate-notification verification and migration-history reconciliation remain pending. Profile pinning is a deferred enhancement requiring separate planning. This is not deployment acceptance.

- Shared PostCard visual refinement implemented locally: full-width bottom dividers replace top dividers, token-based neutral hover respects hover-capable devices and reduced motion, and the owner control has brand-tinted hover and the accessible name “More”. The tooltip was removed at the user's request. Focused PostCard Storybook Chromium tests passed 4/4, including single and adjacent dividers, light/dark hover, keyboard menu operation and focus; mounted post mutation tests passed 16/16. Workspace typecheck passed. Live touch, reduced-motion and responsive visual acceptance remain pending; existing Likes migration status and prior verification limitations are unchanged.

- Step 6.8 corrections: the user confirms Home/Profile like synchronization, count accuracy and actual cross-tab behavior in manual checks. A fixed 22px SVG uses one heart path for outline and filled states. Home and profile-post queries refetch on focus even when fresh, except during the viewer's pending like mutation; its existing settlement reconciliation follows. No BroadcastChannel, polling or private-data broadcast was added. Focused mounted Chromium tests passed 33/33, including simulated focus return, optimistic like/unlike, rejection rollback, committed write with lost response and recovery, failed-recovery lock, repeated clicks, logout and account-switch late responses. The latter interrupted and pending account-switch scenarios remain unverified live. Typecheck, lint and diff checks passed; lint retains the two existing warnings.

- Step 6.8 uses the existing likes composite key, RLS and notification trigger; `post_like_summaries` supplies batched viewer-scoped counts without N+1 reads. The API adds idempotent PUT/DELETE and a read-only recovery GET, and extends post contracts; the post card uses guarded optimistic feed/profile cache updates and authoritative recovery. The user reports the migration and isolated verification succeeded as described above. Backend mock tests 53/53, frontend Node 45/45, mounted Chromium 42/42 plus focused post tests 14/14, Storybook 94/94, typecheck, lint and production build passed in the earlier implementation cycle. An unresolved recovery failure locks like operations until reload; likes are serialized per session cache. Live multi-page HTTP pagination, production-scale performance and migration-history reconciliation remain deferred.

- Phase 6.7 Home Feed complete within documented limits. The user confirms all five final cache-synchronization checks passed: immediate posting, deletion from Home and Profile, follow/unfollow reconciliation, interrupted follow recovery, and pending-mutation account isolation. These manual results were not independently rerun here. Final backend tests passed 52/52 and the workspace production build passed; previous unchanged-code frontend mounted tests 25/25, cache tests 2/2, typecheck and lint are retained. Initial sandboxed backend tests failed to spawn, and the sandboxed web build could not fetch Google Fonts; approved outside-sandbox reruns passed. Step 6.8 Likes followed. Live multi-page HTTP pagination, production-scale performance, migration-history reconciliation, physical-device checks and two existing frontend lint warnings remain deferred. No public-deployment acceptance is implied.

- Step 6.7.4 accepted: the user reports manual verification passed 34/34. Earlier mock-backed mounted Chromium tests passed 3/3, focused Node tests passed 3/3, and typecheck, lint and diff checks passed; the user-reported live/manual results were not independently rerun here. The feed uses viewer-scoped queries, opaque cursors, deduplication, IntersectionObserver and an accessible fallback with loading and error states.
- Step 6.7.5 cache synchronization accepted after the user-reported five manual checks above: confirmed post creation and deletion update the viewer feed while preserving cursor/page metadata; follow/unfollow and ambiguous outcomes invalidate authoritative feed state. Stale in-flight feed reads are cancelled, and mutations remain session guarded. Focused mounted Chromium tests passed 25/25 and Node cache tests 2/2; workspace typecheck and lint passed with two existing web warnings. Earlier TypeScript compatibility and test typing failures were corrected before the passing runs.

- Step 6.7.3 cursor correction: shared cursor validation now checks Gregorian calendar dates, clock fields and offset ranges without converting timestamps or losing microseconds. Mock-backed endpoint regressions for feed, profile posts and both social lists passed in the 51-test backend run; the additional cursor boundary test passed separately. Workspace typecheck and lint passed with the two existing web warnings. Initial sandboxed tests failed to spawn subprocesses; outside-sandbox runs passed. The manual procedure is `supabase/FEED_LIVE_API_CHECK.md`; the assistant did not execute live requests.

- Step 6.7.2 accepted: the user reports isolated security, behavioral, cursor and performance checks passed with fixture cleanup; main database preflight passed, the feed migration was manually applied, and its security, permissions and index were checked. These database results were not independently rerun by the assistant. Migration-history reconciliation remains outstanding; do not reapply previous migrations.
- Step 6.7.3 complete: authenticated, onboarded `GET /api/feed` uses the caller-scoped RPC, shared Post envelope and strict 20-item timestamp/ID cursors. Backend mock-based tests passed 51/51 plus a separate cursor boundary test 1/1; workspace typecheck and lint passed with two existing frontend warnings. The user confirms live API checks 16/16, account identity and verified email, own/followed/unrelated/unfollowed behavior, response contract and private no-store headers. The user reports zero temporary posts, follow relationships and follow notifications after cleanup, and restoration of the original follow relationship. Live results were not independently rerun. Live multi-page HTTP pagination, migration-history reconciliation and production-scale performance testing remain pending.

- Earlier Step 6.7.2 draft status is superseded by the user-reported acceptance above. See `supabase/FEED_VERIFICATION.md`.

- Current phase: Phase 6 core application features; Phase 5 implementation is complete and conditionally accepted, with deployment and verification work outstanding.
- Implementation status: Steps 6.5 through 6.8 are complete for MVP development within documented limits; Step 6.9 Replies is next. The full pgTAP suite remains deferred. This checkpoint is not deployment acceptance.
- Deployment status: Public Storybook deployed (`https://twitter-clone-storybook.vercel.app`); main application frontend and backend deployment remain pending.
- Development approach: Guided AI development

## 2. Completed Tasks

- [x] Step 5.1: Requirements and architecture review — complete.
- [x] Step 5.2: Database schema planning — approved.
- [x] Step 5.3: Security and RLS planning — approved; Auth/Data API integration testing remains pending.
- [x] Step 5.4: Supabase project configuration — complete as user-reported; authorized account eligibility remains pending.
- [x] Step 5.5: Initial migration manually applied and 52 SQL security assertions passed, as user-reported; comprehensive security testing remains pending.
- [x] Step 5.6: Environment configuration and verification complete.
- [x] Step 5.7.1: Installed `@supabase/supabase-js` 2.120.0 in web and API, and `@supabase/ssr` 0.12.7 in web.
- [x] Step 5.7.2: Frontend browser/server clients and session-refresh Proxy implemented; authenticated flow verification remains pending.
- [x] Step 5.7.3: Backend request-scoped Supabase clients and verified-token middleware implemented; real Auth and RLS integration tests remain pending.
- [x] Step 5.7.4: Read-only live connectivity and anonymous-access verification completed; authenticated integration remains pending.
- [x] Step 5.7: Frontend and backend integration complete within its approved scope; deferred authentication and authorization tests remain pending.
- [x] Step 5.8 authentication foundation: web Zod 4.6.7 and response-aware cookie adapter implemented; remaining authentication verification is deferred.
- [x] Step 5.8.3: Email registration and PKCE confirmation implemented; the user reports live registration and confirmation succeeded with email verified and signed in.
- [x] Email/password login, local logout and profile onboarding implemented; live flow, cookie cleanup and PostgreSQL profile persistence reported successful by the user.
- [x] Step 5.8.7 Google OAuth complete: user-reported live verification passed; actual Google cancellation callbacks have automated coverage only.
- [x] Step 5.8.8 password recovery implemented; user-reported live recovery passed, with link reuse and cross-device revocation deferred to final authentication verification.
- [x] Step 5.9 session management and protected routes: implementation complete within documented live verification limits.
- [x] Step 5.10 final database and authentication review and regression: completed within documented limits; deferred live checks remain open.
- [x] Step 5.11 Phase 5 documentation finalization.
- [x] Step 6.2: Authenticated application shell and corrective account display completed and manually verified by the user.
- [x] Step 6.3.1: Web React Query and API Zod dependencies installed.
- [x] Step 6.3.2: Shared API contracts and backend error conventions implemented.
- [x] Step 6.3.3: Authenticated frontend API client implemented.
- [x] Step 6.3.4: Identity-scoped TanStack Query configuration implemented.
- [x] Step 6.3.5: Cache/session cleanup and session-aware mutation pattern implemented within documented limits.
- [x] Step 6.3.6: Foundation review, verification and documentation synchronization.
- [x] Step 6.4: User Profiles - conditionally accepted for continued development; production readiness and deferred checks remain open.
- [x] Step 6.4.7: Final documentation synchronization; Step 6.5 Text Posts is next.
- [x] Step 6.5.2: Database-backed post idempotency migration manually applied as user-reported; six metadata and six targeted behavioral checks passed as user-reported. The full 70-assertion pgTAP suite remains deferred.
- [x] Step 6.5.8: Post creation API implemented. The user reports all nine live API assertions passed, sequential and concurrent idempotency were verified in Supabase, and both fixtures were deleted.
- [x] Step 6.5.11: Profile post retrieval and owner deletion APIs implemented. The user reports live retrieval/deletion verification passed 14/14; all 21 fixtures were removed and none remain.
- [x] Step 6.5.14: Frontend text posts implemented; manual frontend functionality and UI acceptance passed as user-reported.
- [x] Step 6.5: Text Posts complete within documented limitations.
- [x] Step 6.6: Follow/unfollow and social lists — accepted for the MVP development milestone.
- [x] Step 6.7.3: Backend Home Feed API — complete within documented verification limits.
- [x] Step 6.7.4: Frontend Home Feed — accepted after user-reported 34/34 manual verification.
- [x] Step 6.7.5: Home Feed cache synchronization — accepted after user-reported manual verification.
- [x] Step 6.7: Home Feed — complete within documented limits.
- [x] Step 6.8: Likes — complete for MVP development within documented limits.
- [ ] Step 6.9: Replies — next.
- [x] Codex environment setup — complete.

- [x] Select technology stack
- [x] Install Node.js 24 LTS
- [x] Verify Node.js 24.23.0 and npm 11.21.3
- [x] Verify Git availability
- [x] Verify Git configuration
- [x] Initialize Git repository
- [x] Create and verify initial commit
- [x] Configure GitHub repository integration and origin remote
- [x] Create AGENTS.md
- [x] Create PROJECT.md
- [x] Create ARCHITECTURE.md
- [x] Create PROGRESS.md
- [x] Create README.md
- [x] Preserve the existing locally available PROJECT_BRIEF.md
- [x] Create DECISIONS.md
- [x] Define proposed system architecture
- [x] Configure GitHub Copilot
- [x] Verify Copilot project context
- [x] Configure ChatGPT Project and project instructions
- [x] Configure Google Antigravity (operational)
- [x] Synchronize documentation with PROJECT_BRIEF.md
- [x] Finalize the eight MVP feature requirements
- [x] Record approved database, backend, authentication, real-time and image decisions
- [x] Document the Node.js 24 LTS runtime selection
- [x] Document the Supabase and Cloudinary MVP quota assumptions
- [x] Document database tables and schema constraints
- [x] Finalize the development roadmap
- [x] Initialize the npm-workspaces monorepo
- [x] Scaffold Next.js App Router with TypeScript and Tailwind
- [x] Scaffold the Express TypeScript API workspace
- [x] Add the shared package workspace
- [x] Create the Supabase migrations directory
- [x] Add the basic API health endpoint
- [x] Initialize shadcn/ui with the Radix Nova preset and CSS variables
- [x] Configure shadcn/ui component and utility aliases
- [x] Generate components.json and lib/utils.ts
- [x] Implement centralized classic Twitter-inspired light and dark design tokens
- [x] Preserve Geist typography and define semantic, spacing, radius and shadow tokens
- [x] Pass workspace typecheck, lint, build and git diff checks
- [x] Configure Storybook 11.0.2 with the official Next.js Vite framework
- [x] Configure Storybook documentation, accessibility and theme addons
- [x] Integrate shared design tokens and Geist typography into Storybook
- [x] Add Storybook light/dark theme selection and visually verify both modes
- [x] Configure story discovery for `stories/` and `components/`
- [x] Add the design-token verification story
- [x] Add root and web workspace Storybook scripts
- [x] Configure local Storybook to run on port 6006
- [x] Pass typecheck, lint, production builds and Git diff checks for Storybook setup
- [x] Complete Design System Component Batch 1: Button, Input, Textarea and Label
- [x] Add 16 component stories and one Design Tokens story
- [x] Scan all 17 stories in light and dark themes (34 accessibility scans; zero final reported violations)
- [x] Complete Design System Component Batch 2: Avatar, Card, Badge, Separator and Skeleton
- [x] Add Batch 2 stories; verify all 30 stories in light and dark themes (60 accessibility scans; zero reported violations)
- [x] Complete Design System Component Batch 3: Dialog, Dropdown Menu, Tooltip and Tabs (39 Storybook tests passed across 14 files)
- [x] Investigate Storybook production-build and runtime warnings
- [x] Verify Storybook production build and local startup behavior
- [x] Evaluate Storybook loading performance locally and on public production (accepted for MVP without bundle optimization, paid add-ons or warning suppression)
- [x] Complete Step 4.10 — Final design system verification (clean install, fresh-clone typecheck fix, local performance and 39/39 Storybook regression)
- [ ] Perform deployment testing for main application free-tier limits and runtime compatibility
- [x] Approve classic Twitter-inspired theme
- [x] Implement application-level theme switching (`next-themes` 0.4.6, `ThemeProvider`, `ThemeToggle`, Light/Dark/System modes, `twitter-clone-theme` persistence)
- [x] Verify Batch 1 stories with the Storybook accessibility addon
- [ ] Complete application-level responsive and exhaustive accessibility verification
- [x] Deploy public Storybook (Step 4.11 — `https://twitter-clone-storybook.vercel.app` on Vercel Hobby free tier, commit `04e7118`)
- [x] Complete Design System and Storybook milestone
- [ ] Prepare deployment and live-test-account plan
- [ ] Verify RLS, cascades and onboarding through actual Auth/Data API integration
- [ ] Verify Supabase token validation with actual Auth sessions and protected resources
- [ ] Implement and verify application features

## 3. Development Roadmap

### Week 1 — Foundation, Design System and Authentication

- Initialize and verify the monorepo, frontend, API and shared packages.
- Verify RLS policies, deletion cascades, onboarding and token verification through application integration.
- Configure Supabase and environment variables.
- Implement the approved classic Twitter-inspired theme and centralized design tokens.
- Build base shadcn/ui components and document them in public Storybook before application screens.
- Implement Supabase Auth and Express token verification.
- Implement Zod validation and protected REST endpoints.
- Deploy the frontend, backend and Storybook, and verify authentication in week one.

### Week 2 — Profiles and Content

- Implement profiles, avatars and authorized Cloudinary image uploads.
- Implement text and image posts, display and deletion.
- Implement follow and unfollow relationships.
- Implement the dynamically generated, reverse-chronological infinite-scrolling feed.

### Week 3 — Social Interactions and Delivery

- Implement like and unlike behavior with immediate interface updates.
- Implement the separate replies flow and post-with-replies view.
- Implement persistent notifications for follows, likes and replies.
- Add Socket.io delivery, reconnection handling and cold-start resilience.
- Complete deployment, responsive and accessibility verification.
- Verify loading, empty and error states for every data-fetching screen.
- Complete deployment testing and prepare two live test accounts.
- Deploy public Storybook and the live application.
- Complete README setup, architecture and demo materials.

## 4. Latest Verification Results

- Node.js: 24.23.0 installed and confirmed
- npm: 11.21.3 confirmed
- Git: Available
- Git configuration: Verified
- Initial commit: c83657c
- GitHub remote: configured
- GitHub Copilot: Configured and project context verification passed
- ChatGPT Project: Configured with project instructions
- Google Antigravity: Configured and operational
- npm-workspaces monorepo: Initialized
- Next.js App Router, TypeScript and Tailwind: Scaffolded and built
- Express TypeScript API: Scaffolded
- API health endpoint: Verified with `GET /health`
- Workspace typecheck: Passed
- Workspace lint: Passed
- Workspace build: Passed
- shadcn/ui: Initialized with Radix Nova and CSS variables
- Geist typography: Preserved
- Twitter-inspired design tokens: Implemented for light and dark modes
- Semantic colors, spacing, radius and shadows: Defined
- Storybook 11.0.2: Configured with the official Next.js Vite framework
- Storybook documentation, accessibility and theme addons: Configured
- Storybook shared tokens and Geist typography: Integrated
- Storybook light/dark selector: Visually verified in both modes
- Story discovery: Configured for `stories/` and `components/`
- Design-token verification story: Implemented
- Storybook root/workspace commands and local port 6006: Configured
- Typecheck, lint, production builds and Git diff checks for Storybook: Passed
- Design System Component Batch 1: Button, Input, Textarea and Label implemented
- Batch 1 stories: 16 component stories and one Design Tokens story
- Batch 1 accessibility coverage: all 17 stories scanned in light and dark themes (34 accessibility scans); zero final reported violations. An initial dark Button Variants contrast alert did not recur on settled reruns.
- Batch 1 verification: `npm run typecheck`, `npm run lint`, `npm run build`, `npm run build-storybook` and `git diff --check` passed
- Design System Component Batch 2: Avatar, Card, Badge, Separator and Skeleton implemented with colocated stories
- Storybook coverage: 30 stories scanned in both light and dark themes (60 accessibility scans); zero reported violations
- Batch 2 verification: typecheck, lint, production build, Storybook build and Git diff checks passed; visual verification passed
- Storybook local startup and warning investigation: passed with HTTP 200; warnings remain and have not been eliminated
- Design System Component Batch 3: Dialog, Dropdown Menu, Tooltip and Tabs implemented (`radix-ui` 1.8.3) with colocated stories, interaction tests, Geist portal typography fix, responsive/overflow handling, keyboard/focus management and `motion-safe:` reduced-motion support
- Batch 3 verification: typecheck passed; ESLint passed with one previously accepted Avatar `<img>` warning; 39 Storybook tests across 14 files passed (`npm run test-storybook`, Vitest 5.1.2 / Playwright 1.65.2 headless Chromium); application and Storybook production builds passed; manual light/dark and mobile visual checks passed
- Batch 3 accessibility: no persistent violations reported; transient and inconclusive findings remain documented
- Build/install warnings: existing Storybook warnings preserved (large chunks, `"use client"`, `EPERM`), plus pending `esbuild` installation-script warning documented
- Step 4.9 — Application-level theme switching: `next-themes` (`0.4.6`), `ThemeProvider` (`apps/web/components/theme-provider.tsx`), `ThemeToggle` (`apps/web/components/theme-toggle.tsx`), `apps/web/app/layout.tsx` (`suppressHydrationWarning` on `<html>` only) and temporary placement on `apps/web/app/page.tsx`; Light, Dark and System (default) modes with `twitter-clone-theme` `localStorage` persistence, `useSyncExternalStore` hydration-safe mounting and reuse of `Button`, `Dropdown Menu` and semantic tokens; Storybook's independent theme selector unchanged
- Step 4.9 verification: all seven manual theme switching checks passed; typecheck passed; ESLint passed with one existing Avatar warning; all 39 Storybook tests across 14 files passed; application and Storybook production builds passed; `git diff --check` passed for tracked changes
- Browser/runtime observations: browser microtask and unused preload warnings observed with no hydration errors reported; existing Storybook and pending `esbuild` installation-script warnings remain non-blocking
- Step 4.10 — Clean installation (`Node.js` `24.23.0`, `npm` `11.21.3` on isolated temporary Git clone): `npm ci` installed `734` packages in `55 s`, `npm audit` reported `0` vulnerabilities, and `esbuild` `0.28.2` executed successfully despite the installation-script warning with no installation-script permission changes
- Step 4.10 — Typecheck fix: `apps/web/package.json` `typecheck` updated to `"next typegen && tsc --noEmit"` to resolve missing generated `LayoutProps` types on fresh clones; verified after deleting `.next` in the temporary clone, with all three workspaces passing typecheck and application and Storybook production builds passing
- Step 4.10 — Storybook local performance (Vite preview, Firefox, cache disabled): static output `140` files (`8.14 MiB`), main iframe `2721.27 kB` (gzip `820.85 kB`), Axe `660.49 kB` (gzip `188.15 kB`); unthrottled `72` requests (`2.09 MB` transferred, `354 ms` load event, `1.14 s` network finish); Regular 4G/LTE `72` requests (`2.07 MB` transferred, `1.36 s` load event, `3.86 s` network finish)
- Step 4.10 — Final regression: `39/39` Storybook tests passed across `14` files in `8.49 s`; existing manual responsive and accessibility results retained without claiming exhaustive accessibility compliance
- Step 4.11 — Public Storybook deployment: deployed on Vercel Hobby (free tier) as `twitter-clone-storybook` at `https://twitter-clone-storybook.vercel.app` from `harshshetty-422/twitter-clone` (`main` branch, commit `04e7118`, root `apps/web`, preset `Other`, build `npm run build-storybook`, output `storybook-static`, default install, no env vars; initial production build completed in `27 s`, separate from future Next.js app)
- Step 4.11 — Public verification: all five manual checks passed (public access without login, design tokens rendering, Light and Dark themes, all 13 UI components available, Dialog and Dropdown Menu behavior)
- Step 4.11 — Public production performance (Firefox, cache disabled, single-run): `72` requests, `7.19 MB` resources; no throttling `2.09 MB` transferred, `DOMContentLoaded` `150 ms`, load event `474 ms`, network finish `1.39 s`; Regular 4G/LTE `2.05 MB` transferred, `DOMContentLoaded` `107 ms`, load event `1.47 s`, network finish `4.00 s`; external font request to `fonts.gstatic.com` observed; accepted for MVP with no bundle optimization, paid add-ons or warning suppression
- Detailed learning and code walkthroughs: Deferred for later review
- Application feature tests: Not applicable yet
- Documentation: Step 4.11 public Storybook deployment and Design System milestone completion recorded across ARCHITECTURE.md, DECISIONS.md, PROGRESS.md and README.md
- Codex repository access verified; Node.js `v24.23.0` and npm `11.21.3` verified after restarting the application. An earlier session could not run them; the exact cause was not verified.
- Automatic Storybook redeployment verified, as reported by the user.
- Supabase configuration observed as reported by the user: project `twitter-clone`, organization `Twitter Clone`, Free plan, Mumbai (`ap-south-1`); Data API enabled; `public` exposed, `graphql_public` exposure disabled, automatic table exposure disabled, API maximum 1000 rows, automatically configured connection pool, and enabled `ensure_rls` event trigger. Its actual automatic RLS coverage has not been tested.
- Step 5.5 verification, user-reported: initial migration applied manually in Supabase SQL Editor; six tables created with RLS enabled; pgTAP 1.3.3 in `extensions`; all 52 SQL assertions passed; all six tables and `auth.users` were empty after test rollback. Email confirmation is enabled. No additional expenditure or dependencies were incurred. These checks do not establish comprehensive security.
- Step 5.6: Frontend and backend environment variables loaded, Supabase URLs and publishable keys matched without displaying values, real environment files were ignored and templates were trackable. Frontend/backend startup and API health passed as reported by the user. Lint passed with the existing Avatar warning, and workspace typecheck passed. The user reports the standard Turbopack production build passed in the actual repository. Supabase connectivity was not tested.
- Step 5.7.4: Configured publishable key accepted by the live Auth settings endpoint; an invalid-key control was rejected. Frontend helper (invoked in Node) and backend SDK reached the configured project; read-only zero-row anonymous queries against all six tables returned PostgreSQL permission-denied `42501`. Supabase Auth rejected a synthetic invalid token. Frontend returned HTTP 200, API health passed, and the frontend (4) and backend (8) automated test results passed. Initial sandbox attempts hit `spawn EPERM`; outside-sandbox retries succeeded. No accounts or database records were created or changed.

## 5. Known Issues and Limitations

- MVP requirements are documented in PROJECT_BRIEF.md and PROJECT.md.
- The user reports live registration, PKCE email confirmation, login, logout, cookie cleanup and onboarding succeeded, with profile persistence in PostgreSQL. Two authenticated accounts also verified mutual profile visibility and own-post creation, ownership and deletion, with zero test fixtures remaining. Profile-specific live RLS checks are recorded under Step 6.4; live authorization for posts, likes, follows, replies and notifications remains deferred to their feature milestones. Exact session-refresh timing and broader resource authorization remain pending. Anonymous table denial and invalid-token rejection were verified live; comprehensive security verification is not claimed.
- Authorized Supabase account eligibility, free SMTP and session implementation details remain unverified or undecided. Valid-user token verification remains untested.
- Registration requires `AUTH_SITE_URL` and a matching Supabase redirect allowlist entry. Default Supabase email is limited to project-team addresses and a low quota; broader delivery, account-enumeration resistance against the live provider, and two-account registration remain untested. Add deployment-level rate limiting and ensure confirmation URLs and request bodies are not logged before production.
- Media authorization, cleanup retries and secure live notification delivery remain undecided. Integration and two-account/anonymous end-to-end tests are pending. Verify migration-history reconciliation before using a migration runner; SQL Editor execution is not recorded as a verified CLI migration.
- Supabase and Render deployment behavior remains unverified.
- Render cold starts and live Socket.io reconnection behavior remain to be tested.
- Cloudinary quotas remain subject to deployment testing.
- Application-level theme switching is complete; Storybook's independent preview-only selector remains unchanged.
- Temporary homepage (`apps/web/app/page.tsx`) is server-guarded; the user reports seven successful protected-homepage checks. Live incomplete-profile and service-failure behavior remain unverified. It still uses starter-template colors to replace during application layout implementation.
- Design System and Storybook milestone is complete (including Batches 1–3, application-level theme switching, Step 4.10 verification and Step 4.11 public Storybook deployment at `https://twitter-clone-storybook.vercel.app`); Phase 5 implementation is conditionally accepted for core development; production requirements and live verification remain pending.
- Public Storybook is deployed separately on Vercel Hobby free tier; main Twitter application and Express backend deployment have not started.
- Automatic Storybook redeployment was verified as reported by the user.
- External font request to `fonts.gstatic.com` observed on public Storybook.
- Large Storybook chunks are accepted for MVP based on single-run local and production measurements without bundle optimization, paid add-ons or warning suppression.
- Next.js module-level `"use client"` warnings are accepted as dependency-related; monitor compatibility during upgrades.
- The runtime instance registry `EPERM` warning is deferred because ordinary development and static deployment are unaffected. Do not modify Windows permissions.
- Pending `esbuild` installation-script warning remains open (verified `esbuild` `0.28.2` executes cleanly without changing script permissions).
- An npm cache-dir warning remains recorded; its source is unverified.
- Browser microtask and unused preload warnings were observed during manual verification; no hydration errors reported.
- Storybook warnings remain uneliminated; their investigation is complete.
- Transient and inconclusive accessibility findings remain documented with no persistent violations reported; exhaustive accessibility compliance is not claimed.
- Detailed learning and code walkthroughs remain deferred for later review.
- Responsive and keyboard behavior require implementation-level verification on upcoming application screens.
- AI tools are subject to free usage limits (Google Antigravity is configured and operational).
- Registration, confirmation, email/password login/logout, profile onboarding, profile retrieval/editing, text posts and follows are implemented. Avatar management, post images, feed and other application features remain pending.

## 6. Current Task

Step 6.6 is complete and accepted for the MVP development milestone. Step 6.7 is in progress as described in Current Status. The entries below preserve the sequence of verification checkpoints; earlier pending statements describe their status at that time and are superseded by later results.

Manual Test D may have left a temporary follow relationship and test post. Their exact identities and current state were not inspected in this handover; the user should remove only the identified test relationship and the post authored for this test, then verify cleanup. Earlier cleanup reports describe earlier checkpoints, not the present database state.

Step 6.6 manual verification is user-reported: Test A profile follow/unfollow 10/10, Test B social lists 12/12, Test C two-account relationship indicators 8/8, and final Test D responsive layout, account drawer, composer, live posting, themes and keyboard accessibility 16/16: 46/46 total. These live/manual results were performed by the user and not independently rerun in Test E.

Step 6.6.6 Test E targeted automated verification: synthetic/mock-backed pagination traversed 47 relationships across three pages in both directions with timestamp ties, stable cursor boundaries, ordering and no duplicate IDs. Mounted tests cover follow/unfollow optimistic rollback, committed and uncommitted ambiguous outcomes after successful authoritative refresh, failed refresh locking, and a late refresh after account change. Fixed reconciliation so a committed ambiguous mutation corrects the viewer count and cached list indicators alongside the target profile; also restored focus to the Following button after cancelling the unfollow dialog. Added Storybook follow/following, confirmation, social row, loading, empty and error states. Backend tests passed 50/50, mounted Chromium tests 32/32, focused frontend Node tests 7/7, Storybook tests 94/94, workspace typecheck and lint passed (existing Avatar/navigation warnings). These are mocked or Storybook checks, not live tests of 47 real relationships. No live accounts or fixtures were created or changed for Test E. Remaining mandatory MVP feature areas, including image posts, feed, likes, replies, notifications and deployment, remain incomplete.

Responsive compose UI refinement: Home hides the inline composer below 768px and the shared shell provides a mobile floating compose button, a compact-sidebar icon and a desktop Post button. A session-scoped composer provider shares draft, pending state, idempotency key and mutation across inline/dialog entry points; dialog dismissal asks before discarding and warns if the outcome is uncertain. Mobile dialog uses dynamic viewport height and safe-area spacing; confirmed success closes it. Chromium geometry checks passed at 390, 712, 767, 768, 1024 and 1440px in both themes (12 cases), including navigation separation and Escape focus restoration. Mounted interaction tests passed 26/26, Storybook 88/88, focused post/session Node tests 8/8, workspace typecheck and lint passed (two existing warnings). Live posting, mobile virtual-keyboard behavior, safe-area behavior on physical devices and visual acceptance remain pending; existing in-memory retry keys still disappear on reload/navigation that destroys the shell.

Step 6.6.6 mobile account-header correction: removed the shared mobile identity/theme/logout header and added a Home-header avatar opening a modal account drawer with identity, profile navigation, Light/Dark/System and the existing session-aware logout hook. Other pages keep their page headers; their mobile Home navigation reaches the drawer. The shell and Home loading placeholders no longer include the redundant global header. Storybook tests passed 86/86, mounted Chromium tests 24/24, and existing logout/session-isolation Node tests 3/3. Shell geometry passed 44 width/theme/story combinations; drawer geometry and Escape focus restoration passed at 390, 600, 712 and 767px in both themes. Verification uses mocks/Storybook; actual authenticated device rendering, live theme changes and live logout remain pending. Workspace typecheck/lint passed with the two existing warnings; no live logout was performed.

Step 6.6.6 tablet shell refinement: the user reported unused right-side space in compact-sidebar screenshots at tablet widths. The 600px timeline cap now starts at `lg` (1024px); between 768px and 1023px the shared shell and loading placeholder flex into the space remaining after the 80px sidebar. Chromium geometry checks passed for both shell and placeholder at 390, 600, 712, 767, 768, 800, 820, 834, 1023, 1024 and 1440px in light and dark modes (44 combinations), including remaining-width, navigation, sidebar, rail and overflow assertions. Workspace typecheck and lint passed with the two existing warnings. These Storybook checks do not independently verify authenticated live pages.

Step 6.6.6 Test D responsive shell correction: the user reported that Home and Profile were capped at 600px at 712px while mobile navigation spanned the viewport. The shared shell and its loading placeholder now apply the 600px maximum only at the `md` sidebar breakpoint. Chromium geometry checks against the full-screen shared-shell Storybook story passed at 390, 600, 712, 767, 768, 1024 and 1440px in light and dark modes, including mobile navigation visibility/width, sidebar visibility and no document horizontal overflow; this is not independent live verification of each authenticated page. Storybook tests passed 85/85; workspace typecheck and lint passed with the two existing warnings. Authenticated Home, Profile, Followers and Following manual viewport verification remains pending.

Step 6.6.5 frontend is implemented locally: profile follow/unfollow with confirmation, linked counts, protected followers/following pages, viewer-scoped paginated lists, loading/empty/error states, and session-guarded optimistic cache updates with reconciliation. A failed authoritative refresh locks the affected control until page reload. Frontend Node tests passed 43/43, mounted Chromium tests 23/23, Storybook tests 85/85, workspace typecheck and lint passed (existing Avatar/navigation warnings). Storybook adds a social-list loading story; dedicated follow/list state stories and exhaustive keyboard/visual coverage remain incomplete. Live list, responsive layouts, theme and keyboard verification remain pending; do not claim full acceptance. Next: manual two-account verification of this integration, including ambiguous failure recovery and cleanup.

Step 6.6.2 backend and Step 6.6.3 targeted live verification accepted by the user. The user reports verified caller identity, concurrent initial and repeated follow/unfollow, counts, self-follow and unauthenticated rejection, live RLS insert and cross-account delete protection, notification creation/deduplication/removal with unchanged ID/timestamps/read state on duplicates, and final cleanup with zero relationships and follow notifications. These are user-performed results, not independently rerun here. Step 6.6.4 adds authenticated paginated followers/following APIs with viewer-relative indicators and batched profile/relationship reads. Mock-backed backend tests passed 49/49; workspace typecheck and lint passed, with the existing Avatar and navigation warnings. Live list pagination and viewer-relative behavior remain unverified. Next: targeted list API verification and the separately approved frontend work.

Step 6.6.2 provides viewer-scoped `isFollowing` and idempotent follow mutations using the verified caller, caller-scoped RLS, exact counts and private no-store responses. PUT CORS is allowed. The user subsequently accepted the targeted live results recorded above. No migration was added for this feature.

Step 6.5 text posts are complete for continued development, not public deployment. User-reported acceptance: creation API 9/9, retrieval/deletion API 14/14, frontend functionality 26/26, final UI 7/7 and interaction styling 7/7; offline submission resumed after reconnection, deletion confirmation worked and test data for both accounts was cleaned up. These reports were not independently repeated during documentation synchronization. Full pgTAP remains deferred. The main application and backend are not deployed.

## 7. Next Action

Next: Step 6.9 Replies, subject to its approved scope. Live interrupted-like and pending-account-switch scenarios, duplicate-like notification verification, multi-page HTTP pagination and production-scale performance testing remain pending. Profile pinning is deferred for separate planning. The 70-assertion pgTAP suite remains deferred to an isolated disposable database: its fixed fixtures and broad queries are unsafe for the populated project. Migration-history reconciliation remains outstanding; do not reapply the initial migration. Deferred security and verification work remains:

- Verify live multi-page social-list pagination with suitable disposable data, and physical-device keyboard and safe-area behavior. Drafts and idempotency keys remain in memory and are lost on reload or shell destruction. Existing Avatar/navigation lint warnings and Storybook warnings remain.
- During relevant feature milestones: test live ownership and authorization for remaining features including likes, replies and notifications, plus media authorization and cleanup retries, resource authorization, and caller-scoped backend onboarding using disposable data. Profile and follow-specific two-account checks are user-reported as passed within their documented scope.
- During final authentication verification: exercise incomplete-profile and service-failure paths, live refresh timing, revocation and concurrent-session isolation, recovery-link reuse and cross-device recovery revocation. The missing subsequent recovery email may be rate-limited, but this is unconfirmed.
- Before public deployment: establish and verify effective rate limiting, HTTPS and restricted CORS, production OAuth and SMTP/free-tier behavior, hosting/proxy redaction of auth URLs and bodies, production session behavior and logging, secret handling, and migration-history reconciliation without reapplying the manually executed migration. Verify deployed RLS and remaining authorization checks.
- When features are introduced: verify private query cleanup and mutation isolation in feature integration tests, and disconnect sockets at logout; verify recipient-specific live delivery and reconnection. Profile and text-post API checks were user-confirmed; other feature APIs and production CORS remain unverified. No comprehensive security verification is claimed.

Final Step 6.4 security review found zero confirmed Critical or High defects. Deferred considerations include production rate limiting/log redaction/CORS, approved recovery limitations (no strict one-time update authorization or atomic concurrency; revoked access tokens can remain valid until expiry), direct Data API visibility of `avatar_public_id`, and bypass of whitespace-only bio normalization by direct Data API writes. The ID is not an authentication credential; revisit column-level visibility and normalization with media/schema work if policy requires. Existing warnings: Avatar native-image and intentional full-page-navigation lint warnings, Storybook module directives/plugin timing/large chunks, and expected mocked refresh-token diagnostics. No comprehensive security verification or production readiness is claimed.

Latest Step 6.4.6.5 automated regression: frontend Node tests 38/38 in normal React mode and 24/24 in the supported React server-condition subset; configured Vitest 90/90 (14 mounted profile tests and 76 Storybook tests); backend 45/45; lint, typecheck, API/web production builds, Storybook build and `git diff --check` passed. Existing Avatar/full-page-navigation lint warnings, Storybook build warnings and expected mocked refresh-token diagnostics remain. User-reported live results: 22/22 profile-level two-account checks; Scenario A accepted with limitations; Scenario B passed; Scenario C recovery succeeded with two browser PATCH requests, one upstream write and a blocked replay. Original profile values were restored. Temporary harnesses/proxies/diagnostics were removed. The original PDF requirements were not independently checked because available tools could not read it; `PROJECT_BRIEF.md` was used as the working paraphrase. These live results are user-confirmed, not independently verified in this documentation task.

Step 6.5.2 local implementation and manual application: the user reports both `20261208000000_phase5_initial_schema.sql` and `20261209000000_posts_idempotency.sql` were manually applied, with all six post-migration metadata checks passing. The migration adds nullable UUID `idempotency_key`, a per-user unique index, a `NOT VALID` check requiring keys on new writes, and only the authenticated INSERT grant for that column. Existing pgTAP fixtures supply keys except the intentional missing-key test. The 70-test plan matches the static assertion count; coverage includes schema-level legacy-null compatibility, required keys, uniqueness, identical content with different keys, ownership and protected columns. The suite itself has not been executed. Its fixed fixture IDs/content and broad reply-notification update mean use only an isolated disposable database; transaction rollback applies when the full script completes. Supabase CLI, `psql` and Docker are unavailable here. Actual legacy-row behavior and all 70 behavioral assertions remain unverified. Migration-history reconciliation remains outstanding; never reapply the initial migration.

## 8. AI Handover Instructions

Before continuing development:

1. Read AGENTS.md.
2. Read PROJECT.md.
3. Read ARCHITECTURE.md.
4. Read PROGRESS.md.
5. Read README.md if available.
6. Inspect the repository and Git status.
7. Identify the next pending task.
8. Present an implementation plan and wait for approval.

## 9. Development Log

- Step 6.6 milestone handover: accepted by the user for MVP development after the user-reported 46/46 manual checks and the separately recorded mock-backed Test E. Follow API/UI, cursor lists, guarded optimistic recovery and responsive shell/account/compose refinements are documented. Next: plan Step 6.7 Home Feed. Live multi-page pagination, physical-device keyboard/safe-area checks, in-memory draft/key limits and existing warnings remain deferred; no feed implementation or deployment is implied.

### Initial Planning

- Technology stack selected.
- Node.js 24.23.0 and npm 11.21.3 confirmed.
- Initial documentation commit created and GitHub origin configured.
- Storybook 11.0.2 configured with the Next.js Vite framework, shared theme and Geist; the design-token story was verified in light and dark modes.
- Design System Batch 1 completion documented across the project status, architecture, decisions and README.
- Design System Component Batch 2 completed: Avatar, Card, Badge, Separator and Skeleton; 30 stories received 60 light/dark accessibility scans with zero reported violations.
- Storybook warning investigation completed; accepted and deferred decisions recorded, with warnings still present.
- Monorepo architecture proposed.
- AI development workflow established.
- Initial project documentation created.
- GitHub Copilot configured and project context verification passed.
- ChatGPT Project and project instructions configured.
- Design System Component Batch 3 completed: Dialog, Dropdown Menu, Tooltip and Tabs (`radix-ui` 1.8.3), Geist root typography fix for portals, responsive/overflow handling, keyboard/focus management, reduced-motion support, and Vitest/Playwright Storybook test runner (`39` tests across `14` files passing). Detailed learning and code walkthroughs deferred for later review.
- Step 4.9 — Application-level theme switching completed: `next-themes` (`0.4.6`), `ThemeProvider` (`apps/web/components/theme-provider.tsx`), `ThemeToggle` (`apps/web/components/theme-toggle.tsx`), `apps/web/app/layout.tsx` (`suppressHydrationWarning` on `<html>` only) and temporary verification placement on `apps/web/app/page.tsx`; all seven manual checks, typecheck, ESLint, 39 Storybook tests across 14 files, builds and tracked `git diff --check` passed.
- Step 4.10 — Final Design System Verification completed: clean-clone `npm ci` (`734` packages, `55 s`, `0` vulnerabilities, `esbuild` `0.28.2` working), `apps/web` `typecheck` updated to `"next typegen && tsc --noEmit"` and verified across all three workspaces after clearing `.next`, production app/Storybook builds passed, local Vite preview performance (`140` files / `8.14 MiB`; Firefox cache-disabled unthrottled `354 ms` / `1.14 s` and 4G/LTE `1.36 s` / `3.86 s`) accepted for MVP, and `39/39` Storybook tests passed in `8.49 s`.
- Step 4.11 — Public Storybook Deployment and Design System milestone completed: deployed `twitter-clone-storybook` to `https://twitter-clone-storybook.vercel.app` (Vercel Hobby free tier, `harshshetty-422/twitter-clone` `main` commit `04e7118`, `apps/web` / `storybook-static`, `27 s` build, separate from future Next.js app); all five manual checks and single-run Firefox cache-disabled performance checks (unthrottled `474 ms` load / `1.39 s` finish, 4G/LTE `1.47 s` load / `4.00 s` finish, `fonts.gstatic.com` font request) accepted for MVP.
- Google Antigravity configured and operational.
- Phase 5 documentation synchronized with approved decisions and user-reported Supabase configuration; no database migration or application feature is claimed implemented.
- Step 5.5.2: Initially drafted the migration and tests without local database tooling; they were not applied at that time.
- Step 5.5: User subsequently reported successful manual SQL Editor migration, 52 passing pgTAP assertions and empty tables after rollback. Email confirmation is enabled; actual Auth/Data API behavior remains to be tested.
- Step 5.6: Added web/API placeholder templates and Node-based API environment loading. Initial placeholder checks passed; subsequent environment matching and Git exclusions were verified without displaying values. User-reported startup, API health and standard Turbopack build passed. Lint and typecheck passed; the earlier isolated standard build was blocked by its dependency junction, while an alternate isolated webpack build passed. Supabase connectivity remains untested.
- Step 5.7.1: Installed exact `@supabase/supabase-js` 2.120.0 in both workspaces and `@supabase/ssr` 0.12.7 in web, with install scripts disabled. Registry metadata specifies Node >=22 and SSR peer `^2.114.0`; npm dependency resolution, runtime exports and TypeScript 5.9.3 import checks passed. npm audit found zero vulnerabilities, lint passed with the existing Avatar warning, typecheck passed, and production build passed outside the sandbox after an initial sandbox `spawn EPERM`. No clients or connectivity tests were added.
- Step 5.7.2: Added browser and request-scoped read-only server clients, public configuration validation and Next.js Proxy session refresh. Four synthetic cookie/cache/configuration tests, lint (existing Avatar warning), typecheck, production build and Storybook build passed; tests and builds needed outside-sandbox retries after `spawn EPERM`. The server client rejects cookie writes: future authentication actions or route handlers require a response-aware adapter that preserves no-store headers. Invalid configuration leaves public routes available but client creation fails safely. Real session refresh, PKCE, OAuth callbacks, Auth/Data API and authorization integration are not yet tested or implemented; Proxy is not an authorization boundary.
- Step 5.7.3: Added validated public backend configuration, per-request user-token Supabase clients and middleware that verifies identities via Auth `getUser`; `/health` remains public. Eight mock-backed test results passed for failures, anonymous users, configuration, isolation, token forwarding and health. Workspace lint passed with the existing Avatar warning, typecheck and production build passed; tests and build ran outside the sandbox. Actual Supabase verification, RLS, onboarding and authorization integration remain untested. No protected feature route was added.
- Step 5.7.4: Read-only live connectivity, valid/invalid publishable-key controls, anonymous denial on six tables and invalid-token rejection passed. The frontend helper was invoked in Node; actual browser and valid-user Auth/RLS flows remain unverified. Frontend HTTP 200, API health, four frontend tests and eight backend test results passed. Temporary verification servers were stopped.
- Step 5.7 finalized within its integration scope. Browser connectivity, real refresh and PKCE, response-aware cookie writing, valid-user authentication, two-account RLS, onboarding and resource authorization remain pending. Next: Step 5.8 registration and login.
- Step 5.8 foundation: Added exact web dependency Zod 4.6.7 and a per-request response-aware Supabase client/cookie adapter. Existing read-only server client and Proxy were preserved. Eight frontend adapter/Proxy tests, eight backend test results, 39 Storybook tests, lint (existing Avatar warning), typecheck, production build and npm audit (zero vulnerabilities) passed. The adapter must be applied to the final response exactly once; live cookie-writing and authentication flows remain untested.
- Step 5.8.3: Added registration form, server Zod validation, same-origin signup, fixed-origin PKCE confirmation, and generic provider 4xx responses including normalized verifier-cookie shape to mitigate enumeration. Synthetic registration/confirmation tests (2), cookie/Proxy tests (9), Storybook tests (44), typecheck, lint (existing Avatar warning) and production build passed. Storybook initially failed during a Vite dependency reload; a rerun passed. Browser checks passed at 375px/light and 1440px/dark for overflow, keyboard focus and validation; a JavaScript-disabled check confirmed the form falls back to POST without query credentials. Real Supabase registration and email delivery were not tested. Deployment requires `AUTH_SITE_URL`, an allowed callback URL, confirmation enabled, and log redaction.
- Registration security review: aligned password validation with Supabase Auth's eight-code-point minimum and 72-byte UTF-8 maximum, and scoped PKCE checkpoints to the actual signup response. Added Unicode, malformed/oversized body, expired-code and cookie-restoration tests. Eleven focused tests, 44 Storybook tests, lint (existing Avatar warning), typecheck and production build passed. Confirmation failure uses a generic no-store redirect; the link must be opened on the initiating browser and device. Application code does not log credentials; Next.js development logging excludes the confirmation route, but hosting/proxy log redaction and real provider behavior remain unverified.

- Login/logout: Added server-validated password login requiring verified email, response-aware session cookies, same-origin POST local logout and fixed-destination full-page navigation. User reports live registration and confirmation succeeded (email verified and signed in); login/logout live behavior remains untested. Synthetic frontend tests 12/12, backend tests 8/8, Storybook tests 48/48, lint, typecheck and production build passed; sandbox subprocess EPERM required outside-sandbox runs. Logout discards in-memory app state via full navigation; no TanStack Query client or persisted cache exists yet, and explicit clearing must be added when one is introduced. Provider revocation on service failure is unconfirmed; the UI permits retry. Onboarding, SMTP, delivery, real refresh and two-account RLS remain pending.

- Profile onboarding: Added a verified-user profile check, RLS-scoped lookup and `complete_onboarding` RPC form with server-side Unicode-aware validation, duplicate handling and fixed redirects. User reports live login, logout and cookie cleanup succeeded. Frontend tests 15/15, backend tests 8/8, Storybook 54/54, lint (existing Avatar warning), typecheck and production build passed. Sandbox subprocess EPERM required outside-sandbox retries. Live onboarding, authenticated RLS integration, mobile/desktop rendering and real session refresh remain unverified; SMTP and other deferred features remain pending.

- Onboarding prerender correction: Added `connection()` inside the existing Suspense boundary before client creation and verified-user/profile checks, keeping private work request-scoped. The existing development log confirmed the reported `Date.now()` prerender error but did not identify its exact caller; an anonymous browser visit after the change redirected to login without browser errors. Authenticated runtime verification was pending at that point; the user now reports the fix is live-verified. Frontend tests 15/15, lint (existing Avatar warning), typecheck and production build passed; the build still reports `/onboarding` as partially prerendered.

- Authentication status update: The user reports successful live registration, email verification, login, logout, cookie cleanup and onboarding, including PostgreSQL profile persistence. Latest executed checks after the `connection()` fix: frontend tests 15/15, lint (existing Avatar warning), typecheck, production build and an anonymous development-server redirect passed; authenticated retesting of that fix was then unverified and is now user-reported as live-verified. The latest onboarding implementation run also passed backend tests 8/8 and Storybook 54/54. Google OAuth is next; Step 5.8 and Phase 5 remain open.

- Step 5.8.7: Added a same-origin POST Google OAuth start with PKCE verifier cookies, fixed callback and basic identity scopes; reused onboarding and generic callback errors. Google Cloud External Testing, provider configuration and localhost allowlist are user-reported. Frontend authentication tests 16/16, Storybook 56/56, lint (existing Avatar warning), typecheck and production build passed; test/build retries ran outside the sandbox after subprocess EPERM. Live Google sign-in and linking were then unverified; subsequent user-reported results are recorded below. No new dependencies or expenditure.

- Step 5.8.7 live verification (user-reported): existing email account linked with Google; new Google account completed onboarding and created a profile; repeat sign-in skipped onboarding; abandoned sign-in did not grant access; database contained exactly 2 users and 2 profiles. The onboarding `connection()` fix is live-verified. Actual Google cancellation callback is covered by automated tests only, failed OAuth redirects to registration, and production OAuth configuration remains pending. Authentication tests 16/16, Storybook 56/56, lint (existing Avatar warning), typecheck, build and diff checks passed. Explicit query-cache clearing and socket disconnection on logout remain future requirements. Step 5.8.8 password recovery is next.

- Step 5.8.8 investigation: Password recovery remains unimplemented. The SDK's `redirectType` comes from browser-held PKCE verifier storage and alone cannot authorize a password reset. A recovery-only authorization and reliable invalidation after password change still need to be designed and verified, including revocation failure and concurrent requests. Supabase documents that revoked access tokens can remain valid until expiry; `getUser()` may detect ended sessions, but its behavior and atomicity for these cases have not been verified for this project. No credentials or database records were accessed.

- Step 5.8.8: Implemented same-origin recovery request, dedicated PKCE callback, server-verified session password update and global sign-out with distinct revocation-failure reporting and local cookie cleanup. The user approved authenticated-session authorization; recovery-only or strictly one-time update authorization and atomic concurrent submission protection are not claimed. Access tokens can remain valid until expiry. Frontend tests 17/17, Storybook 60/60, lint (existing Avatar warning), typecheck and production build passed; sandbox subprocess EPERM required outside-sandbox retries. Add the trusted origin's `/auth/recovery` to Supabase redirect URLs; live email, expired/reused links, password update and global revocation remain unverified.

- Step 5.8.8 documentation finalization: The user confirms the localhost recovery redirect and reports successful live recovery email, callback, password reset, old-password rejection and new-password login. Recovery-link reuse remains inconclusive and live cross-device session revocation unverified. A subsequent email was not received; a Supabase email rate limit is suspected but not confirmed through logs. Remaining recovery tests are deferred to final authentication verification. Frontend authentication tests 17/17, Storybook 60/60, lint, typecheck and build passed; the existing Avatar warning and approved recovery security limitations remain. The temporary homepage remains accessible after logout; address it in Step 5.9, the next implementation milestone.

- Steps 5.9.2 and 5.9.3: Added a reusable request-scoped verified-user/onboarding access check and protected homepage server boundary. Unauthenticated and incomplete users are directed to login and onboarding; service failures show an error rather than redirecting. Synthetic frontend tests 18/18, lint (existing Avatar warning), typecheck and production build passed; the homepage remains partially prerendered. An anonymous local browser visit reached login without a sign-out button. Live authenticated, incomplete-user and service-failure paths remain unverified; Proxy is not the authorization boundary.

- Step 5.9.4: Added reusable backend onboarding authorization after verified-token authentication, using the verified identity and caller-scoped RLS client. The user reports seven successful frontend protected-homepage checks; live incomplete-profile and service-failure frontend verification remains pending. Backend tests 9/9, frontend regression tests 18/18, lint (existing Avatar warning), typecheck and production build passed. Sandbox subprocess EPERM required outside-sandbox test retries. Live backend onboarding authorization and broader two-account RLS integration remain unverified; no feature endpoint was added.

- Step 5.9.5: Synthetic SDK tests verified repeat requests with a valid session, expired-token refresh, browser and downstream cookie propagation, revoked refresh rejection, non-cacheable responses, Auth failure handling and isolation of concurrent users. Frontend tests 19/19, lint (existing Avatar warning), typecheck and production build passed; the focused test was rerun after adding repeat-request and browser-cookie assertions. An unauthenticated request to the existing local development server returned `no-store` without protected homepage content. The user reports successful browser session persistence across a homepage refresh; live token renewal, revocation and concurrent-user isolation remain unverified. No project session settings or implementation code were changed.

- Step 5.9.6: Existing mock tests cover authentication failures, incomplete and unverified users, and service failure. Added a synthetic logout-to-homepage-guard check and missing-Origin rejection; logout cookie deletion and untrusted origins remain covered. Frontend tests 19/19, backend tests 9/9 and typecheck passed. Live incomplete-profile, service-failure, token-renewal and backend onboarding scenarios remain pending for Step 5.10.

- Step 5.10.2B: The user reports the migration-history table is absent; reconcile migration history during deployment preparation and do not reapply the migration. Live two-account RLS and integrity checks have not run: no authenticated caller-scoped connection is available to this session, and browser access was unavailable. No fixtures were created and no database records were changed. The approved disposable-fixture test remains pending manual authentication of both existing accounts and cleanup verification.

- Temporary RLS harness (incomplete, uncommitted): Added a development-only localhost-host-checked page behind the existing verified/onboarded server guard. It can inspect profile visibility and explicitly create or retry cleanup of uniquely marked owned posts, with a per-browser fixture manifest. It does not yet test likes, follows, replies or notifications; cross-user profile modification remains deferred. A follow insertion whose response is lost cannot be safely distinguished from a concurrent pre-existing relationship without additional coordination, so no follow mutation or automatic follow cleanup was added. Bind the development server to loopback; Host validation alone is not network isolation. Lint passed with the existing Avatar warning; typecheck passed. No database mutations were executed.

- Step 5.10.2B finalized: The user confirmed live testing with both existing authenticated accounts: mutual profile visibility, own post creation, correct database ownership, own post deletion and zero remaining test fixtures. The temporary RLS verification directory was removed. Live ownership rejection and likes, follows, replies and notification checks were not verified and are deferred to their respective feature milestones. The earlier user-reported 52 pgTAP assertions used simulated database roles and remain separate evidence. Migration-history reconciliation remains a deployment preparation task; do not reapply the migration.

- Step 5.10.3: The user confirmed independent-session logout isolation and overnight authenticated session persistence beyond the configured 3,600-second access-token lifetime, providing behavioral evidence of renewal; exact refresh timing was not inspected. Remaining live recovery, backend authorization and service-failure checks are deferred, not passed.

- Step 5.10.4: Frontend tests 19/19, backend tests 9/9, Storybook tests 60/60, lint, typecheck, production application build and Storybook build passed. Windows sandbox subprocess creation failed with EPERM for the test runners; outside-sandbox retries passed. Lint retains the Avatar image warning; Storybook build reported module-level `use client` and plugin-timing warnings. The synthetic revoked-token test emitted expected SDK error messages. No database records or authentication settings were changed.

- Step 5.11: Phase 5 implementation completed and conditionally accepted for core development, subject to the outstanding checks and pre-deployment requirements above. Security review found no confirmed Critical or High defect; medium deployment-control gaps and approved recovery trade-offs remain. Historical 52 pgTAP assertions were user-reported; latest regression passed 19 frontend, 9 backend and 60 Storybook tests, lint, typecheck and both production builds. User-confirmed live authentication, overnight behavioral evidence of renewal, limited two-account checks and removal of the temporary harness are recorded separately from mocked tests. Phase 6 core application features is next.

- Step 6.2: Added the authenticated route-group shell, responsive navigation, theme and logout controls, and placeholder home with an independent server guard. The first shell omitted account information; the correction loads the verified caller's profile through the request-scoped client, displays name, handle and avatar or initials, and replaces the question-mark Profile icon. User reports all seven corrective manual checks passed. Automated regression passed 20 frontend, 9 backend and 64 Storybook tests, lint, typecheck, both production builds and diff checks. Existing Avatar and Storybook warnings remain. Account data stays request-scoped and outside shared cached content. Detailed code-learning walkthroughs remain required. Step 6.3 is next.

- Step 6.3.1–6.3.2: Installed React Query 5.108.7 in web and Zod 4.6.7 in API; added framework-independent shared response contracts and sanitized Express error handling. Authentication and onboarding retain their status codes, including upstream 503, while `/health` retains its existing response. No rate limiter, feature API or query provider was implemented. Frontend tests 21/21, backend tests 10/10, lint, typecheck, application and Storybook builds, and diff checks passed; existing Avatar and Storybook warnings remain. Review before Step 6.3.3.

- Step 6.3.3: Added browser API client using the current Supabase session on every request, configured API origin, no redirect following, fixed authentication headers, runtime response validators and typed safe errors. Mock-backed frontend tests 22/22 and backend tests 10/10 passed; lint (existing Avatar warning), typecheck, application production build and diff checks passed. Live authenticated API requests and production CORS remain unverified; no feature endpoint, Query provider or retry logic was added. Await review.

- Step 6.3.4: Added a QueryClient provider keyed by server-verified user ID under the authenticated shell, typed user-scoped keys and conservative retry/cache defaults. Frontend tests 24/24 (22 server-condition and 2 normal React), backend tests 10/10, lint, typecheck, application and Storybook builds and diff checks passed. Initial combined frontend execution failed because React's server condition disables the context used by TanStack Query; split runs passed. Existing Avatar and Storybook warnings remain. Explicit logout cancellation, cache clearing and session-transition cleanup remain Step 6.3.5; without a server-rendered identity change, the provider does not detect a session change itself. The API client classifies opaque fetch failures, including blocked redirects, as network errors; these may receive one retry. No feature queries or persistence were added.

- Step 6.3.5: Added auth-event and logout cache invalidation, query cancellation, identity-bound API requests and best-effort cross-tab logout notification. Same-user refresh retains the cache; changed sessions hide private content and trigger server revalidation. Ambiguous fetch failures are not retried; typed 5xx server failures can retry once. Mock-backed frontend tests 26/26, backend tests 10/10, lint, typecheck, application and Storybook builds, and diff checks passed; live browser and cross-tab verification remain pending. Clearing mutation caches cannot cancel submitted operations. Mutation option callbacks are removed on deactivation, but per-call observer callbacks or callbacks already running require explicit `session.guard` usage and are not automatically guaranteed safe; resolve and test before feature mutations. Existing Avatar and Storybook warnings remain.

- Step 6.3.5 mutation correction: Added session-bound mutation-level and per-call callback wrappers with synchronous `effects.commit` checks, including after asynchronous work. Tests exercise logout, account switch, same-account re-login and same-user refresh. This is an explicit required usage convention: arbitrary unwrapped callbacks or effects outside `commit` are not automatically safe, and an already submitted server operation cannot be undone. Frontend tests 31/31 (22 server-condition and 9 normal React), backend tests 10/10, lint, typecheck, both builds and diff checks passed. Existing Avatar and Storybook warnings remain. Live browser and cross-tab verification, and integration tests when feature mutations exist, remain pending; Step 6.3.5 is not complete.

- Step 6.3.6: Review found no confirmed blocking issue within the foundation scope. The user confirms successful normal logout, protected-route denial after logout, account switching, same-account login, cross-tab logout and cross-tab switching. These browser checks do not prove complete cache or mutation isolation. Automated regression passed 31 frontend and 10 backend tests, lint, typecheck and both builds. Mutation safety depends on required wrappers and guarded side effects; submitted backend operations cannot be undone by cache cleanup. Live feature API and production CORS checks, feature mutation isolation tests, detailed code-learning sessions and existing security obligations remain pending. Step 6.4 user profiles is next.

- Step 6.4.2: Added authenticated, onboarded `GET /api/profiles/:username`, explicit public-field selection and exact RLS-scoped follower/following counts; dependency failures do not return fabricated counts. Mock-backed frontend tests 31/31 and backend tests 12/12, lint, typecheck and production build passed; existing Avatar lint warning remains. Live Supabase endpoint, two-account RLS and production CORS verification remain pending. No profile edits, media or schema changes were made.

- Step 6.4.2 coverage correction: Supabase-reported errors and missing counts produce sanitized 503 responses; unexpected exceptions go to the sanitized 500 handler. Independent mocked follower/following failure and missing-count checks, sanitized error body checks and an internal-exception check were added. Frontend tests 31/31, backend tests 17/17, lint, typecheck and production build passed; the Avatar warning remains. A shared TypeScript response type is not runtime validation: Step 6.4.4 must add a response validator before frontend use. Live Supabase and two-account RLS verification remain pending.

- Step 6.4.3: Added caller-scoped `PATCH /api/profiles/me` with strict username, display-name and bio validation, Unicode whitespace normalization and safe uniqueness handling. A successful update followed by failed response/count retrieval returns a warning that the update may have succeeded. Mock-backed frontend tests 31/31, backend tests 38/38, lint, typecheck and production build passed; the existing Avatar warning remains. Live updates and two-account RLS remain unverified. No avatar, schema or frontend changes were made.

- Step 6.4.4: Added authenticated `/profile/[username]`, a Zod response validator, identity-scoped profile query, responsive read-only presentation and owner-only disabled edit control. Mock-backed frontend tests 33/33, backend tests 38/38, Storybook tests 70/70, lint, typecheck and both builds passed; the existing Avatar and Storybook warnings remain. Initial Storybook navigation assertion failed because its preview pathname was not `/`; setting the story pathname fixed it. The Express API has no CORS handling, so default cross-origin browser requests are blocked; restricted CORS must be designed and verified. Live profile, session isolation and responsive/theme checks remain pending. No frontend editing, uploads or follow behavior was added.

- Step 6.4.4.1: Added restricted API CORS before routes and authentication, with exact `FRONTEND_ORIGIN`, non-production localhost default, explicit HTTPS production configuration and no cookie credentials. Mock-backed frontend tests 33/33, backend tests 45/45, lint, typecheck and production build passed; the existing Avatar warning remains. Real browser profile requests, two-account behavior and deployed CORS configuration remain unverified. Production must set `NODE_ENV=production` and `FRONTEND_ORIGIN` explicitly.

- Step 6.4.5: User confirms all 11 manual read-only profile checks passed, including local retrieval after CORS correction. Added owner-only edit dialog, changed-field validation, session-guarded mutation, cache and username navigation updates. Ambiguous failures require a full home reload to refresh the server-verified account before retrying; submitted updates cannot be assumed rolled back. Mock-backed frontend tests 38/38, backend tests 45/45 and Storybook tests 76/76 passed, as did lint, typecheck and both builds. Lint retains the Avatar warning and reports a new warning for the intentional full-page recovery navigation; Storybook build warnings remain. Profile editing, recovery, cross-account in-flight behavior and production CORS still require live verification.

- Step 6.4.6.2: Corrected explicit clearing of a whitespace-only stored bio. Mounted Chromium tests now exercise the real QueryProvider and edit dialog with mocked authentication, API responses and navigation, including delayed success/error after logout and account switch, cache/navigation isolation, duplicate submission and partial-success recovery. Recovery navigation is mocked; actual reload, live database outcomes, cross-account Data API and protected-column rejection remain unverified. Frontend tests 48/48 (24 server-condition, 14 normal React, 10 mounted browser), backend tests 45/45, Storybook tests 76/76, lint, typecheck and both builds passed; Avatar, intentional full-page navigation and Storybook warnings remain. Audit risks remain: direct Data API bypasses API-only rules; mutation safety depends on session guards; submitted operations cannot be undone by cache cleanup. Enforce production CORS and all existing deployment security obligations. Step 6.4 is not complete.

- Step 6.4.6.3: User confirms all 22 live two-account authorization checks passed (11 per account): both accounts could read each other's public profile and update their own permitted fields; cross-account updates in both directions and protected-column changes were rejected; anonymous access was restricted; target records remained unchanged after denied operations; both accounts' original editable values were restored. These are user-confirmed live Data API results, distinct from the existing mocked tests and 52 pgTAP assertions. The temporary local-only harness was removed after confirming no listener remained on port 3000; no live database writes were performed by Codex. Step 6.4.6.4 is proposed for controlled in-flight logout/account-switch and ambiguous username-update recovery verification; it has not started.

- Step 6.4.6.4 recovery lifecycle correction: A new mounted Chromium test first reproduced the defect: after a committed username change with a dropped PATCH response, a stale focus refetch returned 404 for the old username and the error branch unmounted the dialog, losing its recovery message. `ProfileQuery` now keeps the prior profile subtree and owner dialog mounted while showing the query error and hiding stale profile presentation; the dialog state, disabled save and return-home recovery persist. Logout, account switching and leaving the profile route discard that state. Focus refetching and session guards are unchanged. The lifecycle and transition tests pass (frontend 24 React-server-condition, 38 normal React, 14 mounted Chromium; backend 45; Storybook 76), as do lint, typecheck, API and web production builds, Storybook build and diff checks. Lint retains Avatar and intentional full-page navigation warnings; Storybook retains chunk-size and module-directive warnings; the refresh-token test prints expected mocked `invalid_grant` diagnostics. Node test runs required subprocess access and a temporary test-only `server-only` alias, removed after use. Temporary Scenario A diagnostics and the local mutation proxy remain for the pending live retest; no live database writes were made. Step 6.4 remains incomplete.

- Step 6.4.6.4 Scenario C transport finding: Chromium retried the interrupted successful PATCH below the API client: one client `fetch` start produced two proxy PATCH requests. The first request committed once upstream and its HTTP 200 response was interrupted; the proxy blocked the replay and returned a CORS-preserving 503 without forwarding it. The controlled browser test verified exactly one mock upstream PATCH, the uncertain-outcome recovery message, disabled Save, the old-username refetch 404 with the dialog still mounted, and Return home recovery invocation. The proxy now logs sanitized PATCH/upstream-write/replay counts and has an explicit `reset` command to restore normal forwarding. Chromium test passed 1/1; profile-dialog regression passed 14/14; lint, typecheck and `git diff --check` passed. This is loopback mock evidence, not live Supabase verification. Future non-idempotent mutations must not assume one JavaScript `fetch` call means one upstream operation; define and test server-side idempotency before relying on exactly-once effects. Firefox comparison and final live Scenario C testing remain pending; no production application behavior was changed.

- Step 6.4.6.5: User confirms Scenario A was accepted with verification limitations, Scenario B passed manual verification, and Scenario C passed live verification: the browser issued two PATCH requests, the local API applied one upstream write, and the replay was blocked. The original username and display name were restored. These are user-confirmed live results, distinct from the automated loopback Chromium transport test. Removed temporary session diagnostics, mutation proxy, network harness/test and temporary Vitest project; permanent profile lifecycle correction and regression tests remain. Post-cleanup verification passed: frontend Node tests 38/38 in normal React mode and 24/24 in the supported React server-condition subset; configured Vitest 90/90 (including 14 mounted profile tests and 76 Storybook tests); backend 45/45; lint, typecheck, API/web production builds, Storybook build and `git diff --check`. Existing Avatar and intentional full-page-navigation lint warnings, Storybook build warnings and expected mocked refresh-token diagnostics remain. Scenario A retains its stated limitations. Future non-idempotent mutations, especially post creation, should assess server-side idempotency because browser transport may replay a request. Final security review and documentation synchronization remain pending; Step 6.4 is not marked complete.

- Step 6.4.7: Synchronized current project status across the documentation. Step 6.4 is conditionally accepted for continued development, not public deployment; Step 6.5 Text Posts is next. Recorded profile APIs/UI, restricted CORS, runtime validation, session-scoped query integration, the stale-refetch recovery correction, user-reported 22/22 two-account RLS results, Scenario A limitations, Scenario B success, Scenario C recovery/replay, temporary test cleanup, final recorded regression, zero confirmed Critical/High findings, direct Data API column/bio-normalization considerations and the PDF-access limitation. Production rate limits, deployed HTTPS/CORS, OAuth/SMTP, log redaction, migration-history reconciliation and other feature security checks remain open. AGENTS.md now requires verification provenance to be explicit.

- Step 6.5 targeted database verification: the user reports PASS for all six behavioral checks covering missing keys, same-user duplicates, different-user key reuse, identical content with distinct keys, and unauthorized insertion and deletion. This result was not independently executed here. The full 70-assertion pgTAP suite remains deferred until a disposable isolated database is available; migration-history reconciliation remains outstanding.

- Step 6.5.8: Implemented authenticated, onboarded text-post creation using a caller-scoped atomic do-nothing conflict and lookup, strict input validation, public shared Post response, and POST/idempotency CORS. Creation and matching replay return 201; mismatched replay returns 409. Backend tests passed 46/46, workspace typecheck passed, and lint passed with the existing Avatar and full-page-navigation warnings. The initial sandboxed backend run could not spawn test processes; the authorized outside-sandbox run passed. The endpoint and PostgREST conflict behavior were not live verified at that point; subsequent user-reported results follow. If the insert succeeds but the subsequent response lookup fails, clients must retry with the same key. Full pgTAP and migration-history reconciliation remain deferred.

- Step 6.5.9 user-reported live results: all nine post creation API assertions passed; sequential and concurrent idempotency were verified directly in Supabase, and both test fixtures were deleted. The six targeted database behavioral checks also passed as previously reported. These live results were not independently executed during this task. Full pgTAP and migration-history reconciliation remain deferred.

- Step 6.5.11: Added authenticated profile-post retrieval with 20-item timestamp/ID cursor pages and owner-scoped deletion returning 204 or non-disclosing 404; extended DELETE CORS. Backend tests passed 47/47, workspace typecheck and lint passed (existing Avatar and navigation warnings). The user subsequently reports live retrieval/deletion 14/14 passed and all 21 fixtures removed, with zero remaining. Deleting an image post does not clean up Cloudinary media; media cleanup is deferred to media work. The full pgTAP suite and migration-history reconciliation remain deferred.

- Step 6.5.14: Added text composer with session-scoped idempotent retry, post cards and owner confirmation, and deduplicated infinite profile pagination. User reports creation API 9/9 and retrieval/deletion API 14/14 live checks passed, with 21 fixtures removed and zero remaining; those results were not independently rerun here. Focused frontend Node tests passed 8/8, Storybook tests 79/79, and mounted composer retry test 1/1. Workspace typecheck and lint passed; lint retains existing Avatar and navigation warnings. Manual responsive, keyboard, live frontend and logout/account-switch mutation checks remain pending. A failed creation remains locked to its original key and content until retry succeeds; reloading loses the in-memory key. Feed, media and other interactions remain pending. Full pgTAP and migration-history reconciliation remain deferred.

- Step 6.5.17: Applied the user-approved application-wide classic Twitter-inspired visual direction to the shell, home composer, profile, post cards and authentication screens. The desktop layout reserves an empty right rail; no future feature data was invented. The owner's post action menu retains deletion confirmation and restores keyboard focus. The idle Next.js development indicator is hidden using supported configuration. Workspace typecheck and lint passed (the existing Avatar and navigation warnings remain); Storybook passed 79/79, and mounted profile/post integration tests passed 15/15. Manual visual checks across mobile, tablet and desktop, both themes, keyboard/focus and authenticated flows remain pending. Feed and media functionality remain out of scope.

- Step 6.5.19: Added a responsive desktop account menu with current-account indicator, theme submenu and the existing session-deactivating logout flow; mobile controls remain available. Removed the composer resize handle and improved avatar fallback contrast and navigation alignment. Storybook passed 80/80 including account-menu interaction; mounted profile/post tests passed 15/15 and session-mutation tests 5/5. Workspace typecheck and lint passed with the existing Avatar and navigation warnings. The separate Node login/logout test could not resolve the existing `server-only` module in this environment; live logout and responsive, theme-persistence, outside-click and keyboard checks remain pending. `lucide-react` is not an installed dependency, so existing inline SVG conventions were used under the no-new-dependencies constraint.

- Account menu interaction refinement: scoped neutral secondary-token hover and focus backgrounds to account and theme items, retained visible keyboard focus, and colored the selected-theme indicator with the existing primary token. Storybook passed 80/80, workspace typecheck and lint passed (two existing warnings); manual light/dark interaction checks remain pending.

- Composer focus refinement: removed the composer-specific blue focus ring and added a muted keyboard-only underline with a forced-colors fallback. Pointer/keyboard modality and retry behavior passed 2 mounted tests; Storybook passed 80/80, workspace typecheck and lint passed with the existing two warnings. Manual light/dark and keyboard checks remain pending. Existing composer has no automatic resize implementation; its prior sizing behavior was retained.

- Account menu hover contrast correction: rendered inspection confirmed the dark popover and previous hover both computed to `rgb(30, 39, 50)`. Scoped dark hover/open states now use the existing border token (`rgb(56, 68, 77)`), and light hover uses the secondary token (`rgb(239, 243, 244)`) against white. Inspected rendered menu and submenu captures in both themes; the open submenu trigger remains highlighted and focus uses a neutral ring. Storybook passed 80/80, workspace typecheck and lint passed with two existing warnings. Temporary inspection code was removed.

- Loading-state synchronization: profile, post-list, home and shell loading placeholders now follow the redesigned layout and reuse the motion-safe Skeleton primitive. Storybook passed 83/83, mounted profile/post tests passed 16/16, and workspace typecheck and lint passed with the two existing warnings. Manual visual checks across screen sizes, both themes and reduced-motion settings remain pending; placeholders do not expose unverified account data.

- Composer recovery correction: initial confirmed validation, payload and local pre-request rejections unlock the retained draft; unknown outcomes, conflicts, server authorization errors and server failures preserve the original key and content. An ambiguous first attempt remains uncertain even if a later retry is rejected. No persistent draft storage was introduced, so navigation or reload still discards the retry key. A test-only Next server-marker resolver and Node test invocation are documented in README. Frontend Node tests passed 41/41, mounted composer tests 6/6, workspace typecheck, lint and diff checks passed; lint retains the two existing warnings. Live browser verification remains pending.

- Application-wide interaction audit: centralized neutral hover, active and keyboard focus tokens and destructive hover colors; updated shared buttons, inputs, textareas, menus, tabs and navigation, retaining primary blue and destructive red actions. Inspected rendered Storybook captures for hover, pressed, focus, disabled and menu states in light and dark themes. Storybook passed 84/84, mounted profile/post tests 20/20, workspace typecheck and lint passed with the existing two warnings. Full authenticated application visual verification and comprehensive accessibility testing remain pending.

- Step 6.5 final verification and handover: user reports API creation 9/9, retrieval/deletion 14/14, frontend functionality 26/26, UI acceptance 7/7 and global interaction styling 7/7; offline submission resumed after reconnection, deletion confirmation worked and temporary data for both accounts was cleaned up. These live/manual reports were not independently rerun here. Independently executed: frontend Node 41/41 using the documented test-only server-marker resolver, mounted browser 20/20, Storybook 84/84, backend 47/47, workspace lint/typecheck, API and web production builds, Storybook build and `git diff --check` passed. Existing Avatar and full-page-navigation lint warnings, Storybook build warnings and expected mocked refresh-token diagnostics remain. The untracked `apps/web/.vitest/` contains two generated failure screenshots and must not be staged as project source. `PROJECT_BRIEF.md` is ignored locally; its handover note will not appear in a normal commit. Next: Step 6.6 follow/unfollow. In-memory retry keys, offline “Posting”, pending media/Cloudinary cleanup, isolated pgTAP, migration-history reconciliation, deployment security and original PDF verification remain limitations.

Update this log after every verified development task. Never mark an unverified task as completed.
