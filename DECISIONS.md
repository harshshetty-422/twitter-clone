# Technical Decision Log

## Pass 7 — sustainability and disaster recovery requirement

The user approved a future 5–6 year maintainability target with zero additional infrastructure expenditure, subject to provider policies. Plan secure database and media backups, restoration tests, quota monitoring, dependency maintenance, credential recovery and provider migration procedures. This is a planning requirement, not a claim that recovery is implemented or that uninterrupted availability or free tiers are guaranteed.

## Pass 2 — shared Cloudinary namespace proposal

For deployment, retain the existing free Cloudinary product environment and propose `CLOUDINARY_ENVIRONMENT=development` while the main database contains development-prefixed assets. The cleanup worker enforces the configured prefix and the shared queue is not namespace-filtered; mixed namespace workers cannot safely be assumed to process each other's jobs. The user reports the main namespace audit passed. This shares infrastructure with development and remains subject to provider suitability and deployed media lifecycle verification.

## Pass 1 — zero-cost local abuse controls

**Decision:** Use bounded process-local limiters and Supabase-supported Turnstile integration without paid or new dependencies.

**Reason:** This provides immediate guardrails while explicitly retaining restart, multi-instance and serverless limitations. Capacity fails closed rather than evicting active offenders. Distributed OAuth protection, WAF allowance and proxy trust remain provider/deployment decisions.

## Phase 9.1 authentication presentation

**Decision:** Keep authentication behavior route-driven and retain the existing Supabase/Auth API and server-guard architecture. `/` is public only for signed-out visitors; protected home and onboarding decisions remain server-side. Auth URLs compose the existing forms in one responsive AuthShell: a Radix dialog on desktop/tablet and one full-screen presentation on mobile. Do not duplicate forms, use local dialog state as an alternate navigation source, or change authentication/security contracts for presentation work.

**Reason:** URL state preserves direct access, refresh and browser history while one responsive composition prevents duplicate IDs, focus traps, portals and overlays. It also preserves account-scoped QueryProvider behavior for authenticated home.

**Artwork decision:** Retain the approved supplied bird geometry and visual values unchanged. Lifecycle handling may register and clean up pointer, media-query, pageshow and requestAnimationFrame work so desktop illumination resumes after history restoration; touch and reduced-motion stay static. Public-use branding clearance or replacement is required before public deployment.

## Phase 8 notification decisions

The approved implementation uses one dedicated, restricted TLS-verified Supabase session-pooler listener and transient PostgreSQL signals containing only recipient IDs. Socket.io emits empty invalidations to server-derived recipient rooms; caller-scoped REST and RLS remain authoritative. Listener outages require resynchronization, not event replay. The owner reports test and main migration/role installation, listener subscription and 10/11 live categories passed; account isolation has mocked mounted-browser coverage only. Live account switching, token expiry, database-listener interruption, sufficient-record pagination and deployed reconnection remain unverified. Phase 8 is implementation-complete and uncommitted. Phase 7 was committed at `3be0051`; its push is user-reported.

The client uses one socket per active tab/provider, current-token handshakes, guarded session cleanup and first-page cache resets for signals. Authentication rejection can leave it disconnected until token refresh or provider remount; REST remains available. The design preference is a minimal Twitter-inspired interface: flat surfaces, subtle separators and hover states, ghost secondary controls, outlined Lucide-style icons, borderless rounded media and 150–200ms reduced-motion-aware transitions, while preserving focus, contrast and touch targets. The current repository uses inline SVGs rather than an installed Lucide package; no new dependency is approved by this preference.

## Phase 7 completion and decisions

Use Cloudinary through backend-validated, signed media operations, transactional ownership and separate idempotency keys for uploads and posts. Retain the restricted PostgreSQL role, TLS-verified free shared session pooler and no routine service-role access. Avatar changes and profile text changes have separate save controls; the profile banner is static. The frontend prepares oversized still images within the existing upload limits, and the backend validates all uploads independently.

Run bounded, non-overlapping cleanup inside Express rather than adding infrastructure. Database leases, recovery and retry backoff retain jobs across restarts; uncertain uploads require repeated reconciliation. Render sleeping delays processing. The owner accepts the Cloudinary SDK's 60-second socket inactivity timeout rather than an absolute deadline, and in-memory frontend retry keys are lost on reload.

The user reports Phase 7 implementation and verification complete, including database/TLS and live Cloudinary checks; commit `3be0051` was pushed as reported. Migration history must be reconciled before automated migration deployment. Preserve the approved free-tier stack and defer detailed learning until after development and deployment.

## Earlier decisions and checkpoints

Step 6.9 is complete for MVP development within documented limits: reuse reply RLS, the chronological index and notification trigger. A security-invoker RPC batches exact reply counts, and a caller-owned unique key follows existing post idempotency. The user reports migration application to test and main, isolated rollback verification and five live acceptance checks passed; main preflight output was not explicitly supplied. Actual concurrent database transactions and live multi-page pagination remain unverified; notification integrity was checked in isolation, and timing-dependent recovery and account isolation were simulated. The user accepts that replay after deletion can recreate either a post or a reply; durable idempotency is deferred. Migration history remains unreconciled. See PROGRESS.md.

## 1. Database — Supabase PostgreSQL

Step 6.8 accepted for MVP development: reuse the existing likes table, composite key, RLS and like notification trigger. A bounded security-invoker batch summary RPC avoids N+1 exact counts and Data API row-limit truncation. The user confirms its migration was applied to test and main, isolated verification passed with rollback, main preflight passed 5/5 and manual Likes acceptance passed. PUT/DELETE are idempotent, with GET for authoritative recovery after uncertain outcomes. No service-role access is used. The UI serializes like operations per session cache and locks on failed recovery until reload. Simulated mutation regression passed 33/33; live interrupted-mutation/account-switch and duplicate-notification verification remain deferred. Migration history remains unreconciled. Profile pinning is a deferred enhancement requiring separate planning.

**Chosen:** Supabase PostgreSQL

**Rejected:** Neon PostgreSQL and MongoDB Atlas.

**Reason:** The application contains interconnected entities such as users, posts, likes, follows and notifications. PostgreSQL provides foreign keys, joins and integrity constraints that suit this relational data model. Supabase was preferred over Neon because its integrated authentication aligns with the project brief and reduces integration complexity.

**Trade-off:** Free-tier resource limits and inactivity-based project suspension. These limits are considered suitable for the MVP, subject to deployment testing.

**Data model:** Use `profiles`, `posts`, `likes`, `follows`, `replies` and `notifications`.

- Use UUID primary keys.
- Define foreign keys between related entities.
- Enforce unique usernames.
- Use composite keys for `likes` and `follows`.
- Limit posts to 280 characters.
- Prevent users from following themselves.
- Add appropriate indexes for feed, profile, follow, like and notification queries.
- Keep replies in a separate table.
- Generate feeds dynamically from followed users rather than storing a separate denormalized feed.
- Store notifications persistently and deliver live copies through Socket.io.

The Phase 5 schema, hard-deletion approach and secure onboarding function are specified in ARCHITECTURE.md and the initial migration. The user reports manual application, 52 passing SQL security assertions and live onboarding with PostgreSQL profile persistence. The user additionally confirms 22/22 profile-specific live two-account Data API authorization checks passed; this does not complete RLS testing for the other feature tables or broader resource authorization. Migration-history reconciliation remains a deployment-preparation task; do not reapply the manually executed migration.

## 2. Backend — Node.js, Express and Render

**Chosen:** Node.js with Express, hosted on Render.

**Rejected:** Serverless architecture and Railway hosting.

**Reason:** Express provides a dedicated backend for REST APIs, middleware, authentication, validation and business logic. A persistent server architecture also supports Socket.io connections more naturally than short-lived serverless functions. Render is selected to target zero hosting expenditure.

**Trade-off:** Render's free service can sleep during inactivity, causing cold starts and interrupted real-time connections. The implementation must account for slower wake-up responses and Socket.io reconnection behavior.

**Runtime:** Node.js 24 LTS is selected. The confirmed local runtime is Node.js 24.23.0 with npm 11.21.3.

## 3. Authentication — Supabase Auth

**Chosen:** Supabase Auth.

**Rejected:** Clerk and Better Auth.

**Reason:** Supabase Auth integrates with the selected database platform and manages registration, login, sessions and access tokens. Express will verify access tokens and enforce authorization before processing protected requests. This reduces authentication implementation complexity.

**Trade-off:** Dependency on Supabase's authentication ecosystem.

**Backend verification:** Express uses Supabase Auth `getUser` to verify the supplied token and obtains identity only from the verified response. A request-scoped publishable-key client forwards that token for RLS; no authenticated client is shared between requests. Separate onboarding middleware requires verified email and the caller's profile. Live valid-user, onboarding and resource-authorization integration remain to be tested before protected features.

**Frontend integration:** Browser and request-scoped server clients use `@supabase/ssr` 0.12.7, `@supabase/supabase-js` 2.120.0 and web Zod 4.6.7. Next.js Proxy refreshes sessions and carries cookie and no-store cache headers; it is not the authorization boundary. The read-only server client is complemented by a response-aware cookie-writing adapter. Onboarding uses `connection()` inside Suspense before request-specific checks; private data is not shared-cached, and the user reports the fix is live-verified. The user reports successful live registration, email confirmation, login, logout, cookie cleanup, onboarding and PostgreSQL profile persistence. Overnight session persistence beyond the access-token lifetime is user-reported behavioral evidence of renewal; exact timing and broader security integration remain unverified.

**Step 5.9:** Reusable server-side guards protect the homepage; the user reports seven successful live checks and browser session persistence. Token renewal, revocation, concurrent session isolation, logout and unauthorized access are covered by mocked regression tests. Latest checks passed: 19 frontend tests, 9 backend tests, lint, typecheck and diff checks; the existing Avatar warning remains. Live incomplete-profile and service-failure paths, backend onboarding, renewal, revocation and concurrent sessions remain for final authentication verification and relevant feature milestones alongside recovery and RLS checks.

**Google OAuth verification:** The user reports existing email-account linking, new-account onboarding, repeat sign-in without onboarding, abandoned sign-in without access, and exactly two users and two profiles. Actual Google cancellation callbacks have automated coverage only; failed OAuth redirects to registration, and production OAuth configuration remains pending.

**Phase 5 acceptance:** Implementation is complete and conditionally accepted for Phase 6 core development, not public deployment. The final review found no confirmed Critical or High defect. Effective rate limiting and auth URL/body redaction must be established before deployment; recovery uses the approved session-based trade-offs below. The user reported 52 pgTAP assertions passed. Final regression passed 19 frontend, 9 backend and 60 Storybook tests, lint, typecheck and both production builds; the Avatar and Storybook warnings remain. User-reported live authentication, renewal behavior and limited two-account checks are not comprehensive security verification. The temporary RLS harness was removed. PROGRESS.md assigns remaining checks to feature milestones, final authentication verification and deployment preparation.

## 4. Real-Time Notifications — Socket.io

**Chosen:** Socket.io.

**Rejected:** Periodic polling and Supabase Realtime.

**Reason:** Socket.io enables event-driven communication between the Express backend and frontend. Notifications can appear immediately without refreshing the page. Persistent notifications will be stored in PostgreSQL, while Socket.io delivers live updates.

**Trade-off:** Requires connection management, reconnection handling and authenticated socket connections.

**Connection handling:** The frontend must handle initial connection failures, disconnects and automatic reconnection. The UI must remain usable after transient or cold-start interruptions.

## 5. Image Hosting — Cloudinary

**Chosen:** Cloudinary.

**Rejected:** Cloudflare Images.

**Reason:** Cloudinary provides image uploads, storage, transformations, optimization and CDN delivery. Its free-tier offering is suitable in principle for a small MVP containing avatars and post images.

**Trade-off:** Usage quotas and dependency on an external image hosting provider. The Cloudinary free-tier quota is considered suitable for the MVP, subject to deployment testing.

## 6. Repository Architecture — Monorepo

**Chosen:** Monorepo with npm workspaces.

**Rejected:** Separate frontend and backend repositories, Turborepo and Nx.

**Reason:** A single repository simplifies shared types, documentation, coordinated development and AI context management without introducing unnecessary build orchestration tools.

## 7. API Architecture — REST

**Step 6.3 foundation:** Use shared response contracts and the existing authenticated browser API client with identity-scoped TanStack Query keys and provider. Private mutation callbacks must use `sessionMutationOptions`, `sessionMutationCallbacks` and synchronous `effects.commit` after each async boundary. These conventions do not cancel submitted server operations or automatically guard arbitrary callbacks. Retry at most once for recognized 5xx API errors; do not retry ambiguous fetch failures because blocked redirects are indistinguishable from network failures. Live feature API and production CORS checks, plus feature mutation isolation tests, remain pending.

**Chosen:** REST API.

**Rejected:** GraphQL.

**Reason:** REST provides predictable endpoints and HTTP methods suitable for the application's CRUD operations while keeping the architecture understandable and maintainable.

## 8. Design System

**Chosen:** Classic Twitter-inspired theme.

- Brand color: `#1D9BF0`.
- Light mode background: `#FFFFFF`.
- Dark mode background: `#15202B`.
- Use Geist typography.
- Use rounded buttons consistent with the social media interface.
- Use a responsive layout for mobile and desktop.
- Support both light and dark modes with centralized Tailwind/CSS tokens.

The design system customizes shadcn/ui components instead of using their default appearance. Centralized light and dark semantic tokens are implemented in `apps/web/app/globals.css`, preserving Geist typography and defining spacing, radius, shadow, hover, focus, destructive, success and warning values.

**Implementation status:** shadcn/ui is initialized inside `apps/web` using the Radix Nova preset, TypeScript, CSS variables and the existing `@/*` aliases. Geist typography remains preserved. The classic Twitter-inspired light and dark semantic tokens, spacing, radius, shadow, hover, focus, destructive, success and warning values are centralized in `apps/web/app/globals.css`.

Storybook 11.0.2 is configured using the official Next.js Vite framework, with documentation, accessibility and theme addons. It imports the shared design tokens and Geist typography, and its theme selector switches between light and dark previews using the existing `.dark` class. Both preview themes have been visually verified. Story discovery supports `stories/` and `components/`, and a design-token verification story is implemented. Root and web workspace scripts are configured; local Storybook uses port 6006.

**Batch 1 component implementation:** Button, Input, Textarea and Label use native HTML elements, centralized semantic tokens and the shared `cn` utility from `@/lib/utils`. Native elements provide the required standard control behavior and accessibility semantics for these simple components. The generated shadcn templates would have added `radix-ui` and `class-variance-authority`; neither was necessary for this scope, so avoiding them keeps the dependency set smaller without losing needed behavior.

Batch 1 is complete with 16 component stories and one Design Tokens story. All 17 stories received accessibility scans in both light and dark themes (34 story/theme scans); settled results reported zero violations. Subsequent Design System batches, theme switching and public Storybook deployment are recorded below.

**Batch 2 component implementation:** Avatar, Card, Badge, Separator and Skeleton use native HTML/React elements, semantic design tokens and the shared utility rather than adding component-library dependencies. This keeps these straightforward primitives lightweight while retaining native image, layout and separator behavior.

Avatar intentionally uses a native `<img>` so arbitrary image URLs, direct image-failure fallback and Storybook previews work without Next.js image-domain configuration. This triggers the Next.js ESLint warning; it is accepted for now. Review `next/image` optimization after Cloudinary URL patterns and production image requirements are established.

**Targeted visual refinements:** Card uses a 20% foreground-opacity outer border and a 15% footer separator; these component-scoped values improve boundary visibility without darkening shared border or muted tokens. Skeleton uses its own light/dark semantic token (`#D3DEE6` / `#324253`) and a 1.8-second, 0.75–1 opacity pulse with reduced-motion support. The shared border and muted tokens were not changed for these refinements.

**Batch 3 component implementation and Storybook testing:** Dialog, Dropdown Menu, Tooltip and Tabs use the approved `radix-ui` (`1.8.3`) package for accessible modal focus trapping, portal positioning, keyboard navigation and menu/tab primitives, while preserving semantic design tokens and `motion-safe:` reduced-motion animations/transitions. Storybook interaction testing is configured with pinned Vitest/Playwright dependencies (`@storybook/addon-vitest` `11.0.2`, `vitest` `5.1.2`, `@vitest/browser` `5.1.2`, `@vitest/browser-playwright` `5.1.2`, `playwright` `1.65.2`) in `apps/web/vitest.config.mts`, executed via `npm run test-storybook` (requires Playwright Chromium installed locally).

**Storybook root typography fix:** `apps/web/.storybook/preview.tsx` applies Geist font variable classes directly to `document.documentElement` with reference-counted cleanup instead of an inner wrapper `<div>`, preserving existing root classes (such as `.dark`) and ensuring portaled Dialog, Dropdown Menu and Tooltip content inherits Geist.

**Batch 3 verification:** Typecheck passed; ESLint passed with the one previously accepted Avatar `<img>` warning; all 39 Storybook tests across 14 files passed; application and Storybook production builds passed; manual light/dark and mobile visual checks passed; and no persistent accessibility violations were reported (transient and inconclusive accessibility findings remain documented). Detailed learning and code walkthroughs for Batch 3 are deferred for later review.

**Application-level theme switching (Step 4.9):** Chosen `next-themes` (`0.4.6`) for class-based theme management (`attribute="class"`), `System` default (`defaultTheme="system"`, `enableSystem`), `twitter-clone-theme` `localStorage` persistence, `disableTransitionOnChange` and initial-load flash minimization. `apps/web/components/theme-provider.tsx` is integrated into `apps/web/app/layout.tsx` (Server Component, `suppressHydrationWarning` on `<html>` only). `apps/web/components/theme-toggle.tsx` uses `useSyncExternalStore` for hydration-safe mounting, CSS `.dark` icon states, and reuses `Button`, `Dropdown Menu`, inline SVGs and semantic design tokens; Storybook's independent theme selector remains unchanged. The temporary homepage (`apps/web/app/page.tsx`) still uses starter-template colors that will be replaced during application layout implementation. All seven manual theme switching checks, typecheck, ESLint (one existing Avatar warning), 39 Storybook tests across 14 files, application/Storybook production builds and tracked `git diff --check` passed; browser microtask and unused preload warnings were observed with no hydration errors.

**Final design system verification (Step 4.10):** Verified a clean installation on an isolated temporary Git clone (`Node.js` `24.23.0`, `npm` `11.21.3`): `npm ci` installed `734` packages in `55` seconds with `0` vulnerabilities, and `esbuild` `0.28.2` executed successfully despite the installation-script warning without modifying npm script permissions. Because fresh clones lack generated Next.js `LayoutProps` types prior to `next build`, `apps/web/package.json` updates `typecheck` to `"next typegen && tsc --noEmit"`, verified after deleting `.next` in the temporary clone with all three workspaces passing typecheck and both production builds passing. Local Vite preview evaluation of static Storybook output (`140` files, `8.14 MiB`; main iframe `2721.27 kB` / `820.85 kB` gzip; Axe `660.49 kB` / `188.15 kB` gzip) passed Firefox cache-disabled checks (`72` requests: `2.09 MB`, `354 ms` load / `1.14 s` network finish unthrottled; `2.07 MB`, `1.36 s` load / `3.86 s` network finish on Regular 4G/LTE). Final regression passed `39/39` Storybook tests across `14` files in `8.49` seconds.

**Public Storybook deployment (Step 4.11) and milestone completion:** Deployed Storybook separately from the future Next.js application on Vercel Hobby (free tier) as project `twitter-clone-storybook` at `https://twitter-clone-storybook.vercel.app` (`harshshetty-422/twitter-clone`, branch `main`, commit `04e7118`; root directory `apps/web`, preset `Other`, build command `npm run build-storybook`, output directory `storybook-static`, default install command, no environment variables; initial production deployment completed in `27 s`). All five public manual verification checks passed (public access without login, design tokens rendering, Light and Dark themes, all 13 UI components available, Dialog and Dropdown Menu behavior). Single-run Firefox cache-disabled production measurements (`72` requests, `7.19 MB` resources; unthrottled `2.09 MB` transferred, `DOMContentLoaded` `150 ms`, load `474 ms`, finish `1.39 s`; Regular 4G/LTE `2.05 MB` transferred, `DOMContentLoaded` `107 ms`, load `1.47 s`, finish `4.00 s`; external font request to `fonts.gstatic.com` observed) are accepted for MVP with no bundle optimization, paid add-ons or warning suppression. This completes the Design System and Storybook milestone. Automatic redeployment was subsequently verified as reported by the user; exhaustive accessibility compliance is not claimed. The main Twitter application and backend are not deployed; outstanding Phase 5 details remain to be resolved before implementation.

**Build and installation warning decisions:** Large Storybook JavaScript chunks are accepted for MVP based on local and production single-run loading measurements without bundle optimization, paid add-ons or warning suppression. Next.js module-level `"use client"` warnings are accepted as dependency-related and will be monitored during upgrades. The runtime instance registry `EPERM` warning is deferred because ordinary development and static deployment are unaffected; do not modify Windows permissions. A pending `esbuild` installation-script warning from npm dependency installation is also recorded as open without altering npm script approval settings. An npm cache-dir warning is retained with its source unverified. Warning investigation is documented, and warnings have not been eliminated.

## 9. Input Validation and Database Security

**Chosen:** Zod for API input validation, Supabase Auth for identity, Express token verification, RLS and user-scoped database access.

**Reason:** Zod provides schema-based validation for API payloads, while Supabase Auth and RLS provide identity and database authorization primitives. Express verifies the access token so protected backend operations use the authenticated identity.

**Trade-off:** RLS policies and backend authorization must be designed and tested consistently to avoid authorization gaps. User-scoped access must be enforced at both the API and database layers where applicable.

**Approved Phase 5 direction:** Explicit RLS and default-deny access on all six tables, onboarding before application access, user-scoped requests and API/database ownership checks. Use column permissions and RLS to protect immutable fields and allow notification recipients to update only `is_read`. Secure onboarding uses `auth.uid()`; trusted triggers create notifications atomically. Restrict privileged function execution and set explicit `search_path`. Never use service-role access for routine requests. Apply rate limiting, restricted CORS, HTTPS and safe errors.

Supabase Auth uses verified email/password, an eight-character minimum password and shared username/display-name onboarding. Google OAuth with PKCE is implemented and live-verified as reported by the user. Password recovery uses a fixed PKCE callback, a server-verified authenticated session and `updateUser`; the user explicitly approved allowing an ordinary verified session rather than recovery-only authorization. A successful update requests global sign-out and local cookie cleanup; the response distinguishes unconfirmed revocation. The PKCE code is single-use, but password-update authorization is not strictly single-use, concurrent submissions are not atomically prevented, and revoked access tokens can remain valid until expiry. The user confirms the localhost recovery redirect and reports successful recovery email, callback, password reset, old-password rejection and new-password login. Recovery-link reuse remains inconclusive; live cross-device revocation remains unverified. A subsequent recovery email was not received; a Supabase rate limit is suspected but not confirmed through logs. Remaining recovery tests are deferred to final authentication verification. Explicit query-cache clearing and socket disconnection on logout remain future requirements when those features are introduced. No tokens or credentials may be logged.

Hard deletion uses appropriate cascades. Track and retry Cloudinary cleanup for deleted posts and replaced avatars; user-facing account deletion is deferred until the required MVP works. Partial unique indexes prevent duplicate notifications, with authenticated recipient-specific Socket.io delivery after commit and missed-event recovery. No Redis or paid infrastructure is approved. The Phase 7 media retry mechanism and Phase 8 change-signal delivery are implemented within their documented verification limits.

**Remaining for later feature and deployment work:**

- Verify remaining RLS and ownership for likes, replies and notifications through their feature integrations; profile, post and follow checks have user-reported results within their documented scope. Retain outstanding live backend onboarding/resource authorization checks.
- Design authorized media metadata handling and cleanup retries.
- Before public deployment, establish and verify rate limiting, HTTPS, production CORS, provider configuration and authentication URL/body log redaction; reconcile migration history without reapplying the migration.

### Step 6.4 — User profiles (conditionally accepted)

Implemented `GET /api/profiles/:username`, `PATCH /api/profiles/me`, restricted exact-origin CORS, runtime response validation, identity-scoped profile queries, authenticated profile presentation and owner-only username/display-name/bio editing. Username changes update the identity-scoped cache, navigate to the new profile URL and refresh the server-rendered shell. The correction for a stale 404 refetch preserves an ambiguous-update recovery dialog while hiding stale profile content. Scenario A was accepted with verification limitations; Scenario B passed user verification; Scenario C succeeded as user-reported with two browser PATCH requests, one upstream write and one blocked replay. All 22 profile-level two-account Data API authorization checks passed as reported by the user. Do not describe these live results as independently verified by the documentation review.

The final read-only review found zero confirmed Critical or High defects. Existing, deferred considerations: wide profile SELECT permissions expose `avatar_public_id` to authenticated direct Data API clients although the Express contract omits it; direct Data API callers can bypass the app's whitespace-only bio normalization. The avatar ID is not an authentication secret. Reassess column-level exposure and database-level normalization with future media/schema work if policy requires stronger invariants. Future non-idempotent writes, especially post creation, should assess server-side idempotency because a browser can replay a PATCH after response loss.

Final recorded regression after temporary test-infrastructure cleanup: frontend Node tests 38/38 normal React and 24/24 supported React server-condition subset; configured Vitest 90/90, including 14 mounted profile tests and 76 Storybook tests; backend 45/45; lint, typecheck, application/API builds, Storybook build and diff checks passed. Existing Avatar/full-page-navigation lint warnings, Storybook build warnings and expected mocked refresh-token diagnostics remain. Production rate limiting, deployed CORS/HTTPS, auth URL/body redaction, production OAuth/SMTP, migration reconciliation and feature-specific live authorization remain obligations. The original PDF requirements could not be independently checked with available PDF tools; the review used the working `PROJECT_BRIEF.md` paraphrase.

## Research References

- https://supabase.com/docs
- https://supabase.com/pricing
- https://neon.com/docs
- https://expressjs.com/
- https://render.com/docs/free
- https://railway.com/pricing
- https://socket.io/docs/v4/
- https://cloudinary.com/documentation
- https://developers.cloudflare.com/images/

## Decision Status

The approved stack and zero-cost constraint are retained.

Automatic Storybook redeployment was verified as reported by the user.

The following infrastructure assumptions require deployment testing:

- Supabase PostgreSQL free-tier limits and inactivity behavior.
- Render free-tier limits and cold-start impact on Socket.io.
- Cloudinary upload and delivery quotas.

The following implementation decisions remain pending:

- Remaining feature-specific RLS and ownership for likes, replies and notifications, plus media authorization; profile, text-post and follow checks are user-reported as passed within their documented scope.
- Exact session-refresh timing, broader PKCE and valid-user backend authorization testing, and free SMTP.
- Authorized Supabase account eligibility confirmation.
- Media cleanup retry and secure live notification delivery mechanisms.
- Feature-specific database/API integration and two-account tests; profile authorization results are recorded in the Step 6.4 decision. Verify migration-history reconciliation during deployment preparation without reapplying the manually run migration.
- Pending `esbuild` installation-script warning and accepted Storybook warning follow-up.
- Implementation-level verification of responsive layouts, exhaustive accessibility and deployed application behavior.

No stack change is approved unless explicitly requested and approved.

### Step 6.5.17 — Application-wide visual direction

The user approved high-fidelity classic Twitter-inspired presentation across the application, including shell, home, profiles, posts and authentication. Retain Geist, the established #1D9BF0 brand and light/dark background tokens, accessible interaction states and existing behavior. Do not fabricate trends, engagement or unfinished features. An empty responsive right rail reserves layout space without presenting nonexistent functionality.

Interaction rules: neutral buttons, navigation and menu highlights use the shared `interaction-hover` and `interaction-active` tokens; outline borders remain neutral. `interaction-focus` provides a visible neutral keyboard focus ring. Primary and destructive controls use their dedicated blue and red hover tokens. Preserve brand-blue links and selection indicators; never remove keyboard focus globally. The composer retains its specialized subtle keyboard indicator.

### Step 6.5.2 — Post creation idempotency

Approved text limit is 280 Unicode code points. Add nullable `uuid idempotency_key` to `public.posts`, a unique index on `(user_id, idempotency_key)`, and a `CHECK (idempotency_key IS NOT NULL) NOT VALID` constraint. The column remains nullable for existing rows; the unvalidated check preserves them while rejecting keyless new writes. Existing post RLS and grants stay in force, with only `INSERT (idempotency_key)` added to the existing `user_id`/`content` grants. Existing table-wide authenticated SELECT means the key is visible through Supabase Data API; it is a non-secret request identifier, not an authorization credential.

The API must require a UUID idempotency key and derive `user_id` only from the verified caller. Use the unique conflict target with do-nothing semantics, then look up the row by caller ID and key. Exact content match returns the existing post; same-key/different-content returns sanitized conflict. The unique index serializes concurrent same-user requests. Do not classify every SQLSTATE `23505` as an idempotent replay: verify the caller/key row, otherwise handle it as an unrelated failure. Identical content with different keys remains allowed.

Known limits: direct authenticated Data API clients must provide some key because of the new check, but can intentionally use different keys for duplicate content. Deleting a post removes its key; replay after deletion can create another post. Existing null-key rows are not updated by the migration; a future update to one would fail the unvalidated check until its key is populated. No service-role access, security-definer function or table is approved. Migration-history reconciliation remains pending; never reapply the initial migration.

Step 6.5 completion: the API, text composer and profile list use this decision with viewer-scoped session guards. Initial confirmed pre-write rejections unlock the draft; an ambiguous attempt and its subsequent retries retain their original in-memory key and content. Reload or shell destruction loses that key; offline-paused mutations currently display “Posting”. The user reports successful reconnection, creation API 9/9, retrieval/deletion API 14/14, frontend functionality 26/26, final UI 7/7, interaction styling 7/7 and test-data cleanup for both accounts. These reports are distinct from automated checks. Media and cleanup, full isolated pgTAP, migration-history reconciliation and deployment security remain outstanding. Step 6.6 is now complete; Step 6.7 Home Feed is next.

Final handover automated verification: frontend Node 41/41 with the test-only resolver, mounted browser 20/20, Storybook 84/84 and backend 47/47; workspace lint, typecheck, API/web production builds, Storybook build and diff checks passed. Existing lint and Storybook warnings remain. The user additionally confirms deletion confirmation; no live acceptance was independently rerun in this documentation task.

### Step 6.6 — Follow system and responsive shell

Accepted for MVP development: reuse the existing composite follow key, grants, RLS and notification trigger without a migration or service-role client. Follow and unfollow are idempotent, use the verified caller and return refreshed profile state. Social lists use 20-item timestamp/related-ID cursor pages with batched viewer-relative relationship lookups. The frontend uses viewer-scoped caches, optimistic updates, guarded rollback and authoritative recovery; failed recovery locks the control until reload. The unfollow dialog restores focus.

The approved shell keeps mobile content full width below 768px, a flexible timeline with compact sidebar at 768–1023px, and a 600px desktop timeline at 1024px and above. Home provides the mobile account drawer and floating composer; sidebar compose controls and the inline composer share the same session-scoped draft, mutation and idempotency key. Draft discard is confirmed and ambiguous submissions retain the retry key until discarded, retried or the shell is destroyed.

The user reports 46/46 live/manual checks across follow/unfollow, lists, viewer-relative indicators and responsive/drawer/composer/theme/keyboard behavior. Targeted automated Test E passed backend 50/50, mounted Chromium 32/32, focused frontend Node 7/7 and Storybook 94/94, plus workspace typecheck, lint and diff checks. Its 47-row pagination and failure/session tests used synthetic mocks, not live multi-page Supabase data; these earlier results were not rerun during documentation finalization. Defer live multi-page pagination, physical-device virtual-keyboard/safe-area checks, and remaining deployment and feature security checks. Drafts and keys remain in memory; existing lint and Storybook warnings remain. Step 6.7 Home Feed is next; no deployment acceptance is implied.

### Step 6.7 — Home feed direction

Approved: a dynamic chronological feed of the viewer and followed accounts, a caller-scoped security-invoker RPC and global chronological index, `GET /api/feed` using the existing paginated Post contract, and viewer-scoped cache synchronization with authoritative follow reconciliation. The user reports the migration was applied and security verified on the main database, live API verification passed 16/16 with fixture cleanup and relationship restoration, frontend acceptance passed 34/34, and all five final cache checks passed. Backend regression passed 52/52; prior mounted tests passed 25/25 and cache tests 2/2. Phase 6.7 is complete and Step 6.8 Likes followed. Live multi-page HTTP pagination, migration-history reconciliation, production-scale performance and two frontend lint warnings remain pending. User-reported checks were not independently rerun during this documentation task.
