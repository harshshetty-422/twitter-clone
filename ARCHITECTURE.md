# System Architecture

## Pass 2 verification update

The user reports the nine manually applied migrations match the main database and their history has been reconciled. Restricted backend role audits recorded 12 PASS, 8 reviewed and no FAIL, and both roles use NOINHERIT. CAPTCHA client code uses direct Next.js public environment references; required challenges gate email-auth requests while server-side enforcement remains authoritative. An enabled production build and mocked-provider browser verification passed. Isolated live results are user-reported in PROGRESS.md; production provider configuration and deployment acceptance remain pending.

The proposed Cloudinary deployment retains the existing single product environment and `development` namespace: cleanup currently validates IDs against the configured namespace while the shared database queue is not namespace-filtered. Local and production infrastructure are therefore shared, not isolated. Provider suitability, quota monitoring and the deployed media lifecycle remain unverified. User-reported isolated Gmail SMTP confirmation and recovery checks resolved the prior confirmation callback gap; main SMTP activation and production OAuth/Turnstile configuration remain pending.

Approved Pass 7 plans zero-additional-infrastructure-cost sustainability over 5–6 years, subject to provider policies: secure database/media backups, tested restoration, quota and dependency monitoring, credential recovery and provider migration. No continuous-availability or permanent-free-tier guarantee is made.

Earlier phase-specific verification and pending-item statements below are historical snapshots superseded by this update where they conflict.

## Pass 1 security boundaries

Express applies bounded local limits for API, authenticated mutations, media and Socket.io handshakes; OAuth initiation has a separate Vercel-instance-local guard. Active entries are never evicted at capacity. Forwarded headers are only used after explicit proxy verification. CAPTCHA tokens from email-auth forms are passed to Supabase Auth; mismatched or absent production Turnstile configuration fails closed. Sensitive runtime metadata/URLs are redacted before operational logging. Headers avoid a restrictive resource CSP to preserve Supabase, Turnstile, Cloudinary and Socket.io compatibility. Limits are zero-cost guardrails, not distributed enforcement.

## Phase 9.1 authentication experience

The root page now makes the authentication boundary explicit at request time. A signed-out request renders the public Twittr landing page without opening a dialog; an incomplete verified account redirects to onboarding; an authorized account receives the existing account-scoped QueryProvider and AppShell around Home. Other `(app)` routes retain their existing protected layout and server guards. No authentication API, backend token verification, Supabase session behavior, or identity-scoped cache convention changed.

Authentication URLs remain the source of truth for presentation. `/login`, `/register`, `/forgot-password`, `/reset-password` and `/onboarding` share an AuthShell: desktop/tablet renders the route's existing form in one Radix dialog over the landing page, while mobile renders exactly one full-screen, scrollable presentation without a backdrop or portal duplicate. Closing navigates to `/`; direct URLs, refresh and history retain route semantics. Dialog sizing is content-driven with viewport margins and scrolls only when necessary.

The approved supplied bird SVG remains immutable. Its enhancement is lifecycle-only: page-relative pointer movement updates radial gradients through requestAnimationFrame; `pageshow`, media-query changes and cleanup restart or stop animation safely. Touch and reduced-motion use the approved static fallback. Phase 9.1 is implementation-complete and uncommitted. Public deployment still requires branding clearance/replacement for the supplied artwork and the existing production verification obligations.

## Phase 8 notifications

Follow, like and reply triggers maintain persistent, recipient-protected notification records. A notification-row trigger emits only the recipient UUID through PostgreSQL NOTIFY after commit. A dedicated restricted `notification_listener` session-mode pooler connection uses explicit CA and hostname validation; it reconnects with backoff and sends resynchronization hints without replay. The owner reports the migration and role installed in test and main, 13/13 isolated grouped checks passed, and the running main listener connected and subscribed; these were not independently repeated during documentation. See `supabase/NOTIFICATION_LISTENER_SETUP.md`.

Express authenticates Socket.io handshakes with Supabase `getUser`, verified email and onboarding, derives recipient rooms on the server and enforces token expiry and exact origin. The browser maintains one WebSocket per active tab/provider, obtains the current token for handshakes, reconnects on token refresh and disconnects on logout or account switch. A server disconnect receives one explicit retry per token. Authentication rejection has no automatic retry storm and may remain disconnected until a subsequent token-refresh event or provider remount; REST remains available.

Authenticated caller-scoped REST supplies `GET /api/notifications?filter=all|unread&cursor=...`, `GET /api/notifications/unread-count`, `PATCH /api/notifications/:id/read` and `PATCH /api/notifications/read-all`. Viewer-scoped TanStack Query caches are reset on empty socket hints and mutation settlement, canceling in-flight fetches and restarting cursor pages from the first page. The protected notification page provides filters, pagination, individual and bulk read actions, and a desktop/mobile unread badge. Session leases, cache clearing and socket cleanup guard against account-switch leakage; live account-switch verification remains pending.

## Phase 7 media implementation

Authenticated, verified and onboarded users upload avatars and post images through Express. Multipart limits, bounded concurrency and backend decoding validate JPEG, PNG and WebP before environment-scoped Cloudinary upload. Client-side preparation downscales eligible still images, while backend limits and validation remain authoritative. Avatar replacement and removal, post image previews and alt text, image-only posts, and the static-banner profile editor are implemented.

A restricted `media_backend` login uses the free Supabase shared session pooler with explicit CA and hostname verification and at most two connections. Caller-scoped transactions enforce ownership, attachment and idempotency; separate upload and post operation keys support retries. The user reports test and main migrations, restricted-role permissions, client-to-pooler TLS and pooler-to-database TLS 1.3 were verified. The post-image migration and isolated concurrency checks also passed as user-reported; main migration history reconciliation is now user-reported complete.

The Express cleanup worker starts when Cloudinary and restricted database configuration are present, recovers stale uploads and abandoned ready assets, and processes at most 20 jobs per non-overlapping pass. It runs on startup and waits 15 minutes after each completed pass; database leases and durable retries protect attachments and recover work after restarts. The user reports 16/16 Cloudinary asset-state checks and persisted-job recovery after API restart passed. Render sleep delays cleanup, and uncertain upload tombstones require repeated reconciliation.

The approved Cloudinary SDK timeout is a 60-second socket inactivity timeout, not an absolute deadline; an outstanding operation can delay shutdown. Frontend retry keys are in memory and do not survive reload. Phase 8 is implementation-complete, not public-deployment acceptance.

## 1. Architecture Overview

The application follows a client-server architecture with a separate frontend, backend and database.

- Frontend: Next.js
- Backend: Node.js and Express.js
- Database: Supabase PostgreSQL
- Authentication: Supabase Auth
- Real-time communication: Socket.io
- Image storage: Cloudinary

The frontend communicates with the backend through REST APIs and Socket.io connections. The Next.js frontend uses the App Router.

## 2. Repository Structure

Use a monorepo managed through npm workspaces.

```
twitter-clone/
├── apps/
│   ├── web/
│   └── api/
├── packages/
│   └── shared/
├── supabase/
│   └── migrations/
├── AGENTS.md
├── PROJECT_BRIEF.md
├── PROJECT.md
├── ARCHITECTURE.md
├── PROGRESS.md
├── DECISIONS.md
├── README.md
├── package.json
└── .gitignore
```

## 3. Frontend Responsibilities

- Render application pages using Next.js App Router.
- Use Tailwind CSS for styling.
- Use shadcn/ui for reusable UI components.
- Use Storybook for component development and documentation.
- Use TanStack Query for server-state management.
- Handle authentication sessions through Supabase Auth.
- Receive real-time notifications through Socket.io.
- Implement 280-character text posts and at most one optional image.
- Provide loading, empty and error states for data-fetching screens.
- Use centralized design tokens and reusable shadcn/ui components.

## 4. Backend Responsibilities

Step 6.8 complete for MVP development: the existing likes composite key and RLS enforce caller-owned idempotent writes; a bounded security-invoker summary RPC batches exact counts and caller-relative liked status for post pages. A read-only like endpoint supports ambiguous-write recovery. The frontend serializes like mutations per session cache, applies guarded optimistic changes to Home and Profile lists, then reconciles or locks until reload if authoritative recovery fails. The user confirms migration application to test and main, isolated rollback verification, main preflight 5/5 and manual Likes acceptance. Live interrupted-mutation and pending-account-switch scenarios and duplicate-notification verification remain pending; simulated regression tests passed.

Home and profile-post queries refetch on focus even inside the normal 30-second stale window to reconcile changes made in another tab. Focus refetch is suppressed during a pending viewer-scoped like mutation, whose settlement triggers reconciliation. This uses no broadcast or polling. The user confirms Home/Profile synchronization, count accuracy and actual cross-tab behavior. The final shared PostCard hover, bottom divider and More-button refinements have automated coverage but await separate manual acceptance. Profile pinning is deferred for separate planning.

- Expose REST API endpoints.
- Validate incoming requests.
- Verify authentication tokens.
- Enforce authorization.
- Execute business logic.
- Communicate with PostgreSQL.
- Manage authorized Cloudinary image uploads.
- Deliver real-time notifications through Socket.io.

## 5. Database Architecture

Use Supabase PostgreSQL as the primary database.

Core tables:
- `profiles`
- `posts`
- `likes`
- `follows`
- `replies`
- `notifications`

Schema rules:
- Use UUID primary keys.
- Use foreign keys for entity relationships.
- Enforce unique usernames in `profiles`.
- Use composite keys for the `likes` and `follows` relationships.
- Limit text posts to 280 characters.
- Prevent a user from following itself.
- Add indexes appropriate to feed, profile, follow, like and notification queries.
- Store replies in a separate `replies` table.
- Generate the home feed dynamically from followed users.
- Store notifications persistently; use Socket.io only for live delivery.

Maintain database changes through version-controlled SQL migrations.

### Phase 5 schema

The initial migration was manually applied using Supabase SQL Editor, as reported by the user. All six tables have RLS enabled; the reported pgTAP run passed 52 assertions and rolled back its fixtures. Migration-history registration and repeatable CLI application have not been verified. All timestamps use `timestamptz`; use UUID identifiers, foreign keys, constraints, appropriate cascading hard deletion, indexes, dynamic counts and stable timestamp-plus-ID pagination.

- `profiles`: `id` UUID primary key referencing `auth.users`, unique `username` (3–15 lowercase letters, digits or underscores), `display_name` (1–50 characters), optional `bio` (maximum 160), `avatar_url`, `avatar_public_id`, `created_at`, `updated_at`.
- `posts`: `id`, `user_id`, `content`, `image_url`, `image_public_id`, `image_alt_text`, `created_at`. Up to 280 characters and one optional image; image-only posts are allowed, but whitespace-only or empty content without an image is rejected. Only the author may delete; editing is excluded. Optional alt text is limited to 500 characters and requires image metadata.
- `likes`: `user_id`, `post_id`, `created_at`, with a composite primary key. Self-likes are allowed; optimistic UI changes must roll back on failure.
- `follows`: `follower_id`, `following_id`, `created_at`, with a composite primary key and no self-following. Support follower/following lists and a “Follows you” indicator.
- `replies`: `id`, `post_id`, `user_id`, `content`, `created_at`; text-only, 1–280 meaningful characters, author-only deletion, no editing, nesting or reply likes.
- `notifications`: `id`, `recipient_id`, `actor_id`, `type`, `post_id`, `reply_id`, `is_read`, `created_at`. Follow, like and reply events are persistent; support unread counts, individual/all read actions and All/Unread filters. Prevent self-notifications and duplicates using partial unique indexes; remove corresponding notifications on unlike, unfollow or associated deletion.

Planned post features include a character counter, image preview/removal, relative timestamps, copy link, image alternative text and viewer, safe clickable links, delete confirmation, optimistic likes and a post detail page.

Cloudinary cleanup for deleted posts and replaced avatars uses durable jobs and the in-process worker described above. User-facing account deletion is deferred until the required MVP features work.

### Database security (planned)

The migration explicitly enables RLS on all six tables with default-deny permissions. Anonymous users cannot access application data; authenticated users must complete profile onboarding before accessing application content. Enforce ownership in the API and database, use user-scoped requests, restrict updates with column permissions and RLS, and prevent changes to ownership and immutable identifiers. A secure onboarding function uses `auth.uid()` to create profiles. Trusted database triggers generate notifications; recipients may read their own notifications and update only `is_read`. Privileged functions require an explicit `search_path` and restricted execution. Never expose privileged credentials or use service-role access for routine requests. The user-reported SQL tests are limited coverage, not comprehensive security verification.

#### Approved permission matrix (planned)

- Anonymous users: no application data access.
- Authenticated users without completed onboarding: onboarding access only; no application content access.
- Onboarded users have the following permissions:

| Table | Permissions |
|---|---|
| `profiles` | Read profiles; update own permitted fields. Creation and deletion are system-controlled. |
| `posts` | Read; create and delete own posts; no updates. |
| `likes` | Read; create and delete own likes; no updates. |
| `follows` | Read; create and delete own outgoing relationships; no updates. |
| `replies` | Read; create and delete own replies; no updates. |
| `notifications` | Read own notifications and update only own `is_read`. Creation and deletion are system-controlled. |

Policies and grants are in the initial migration. The user reports successful live onboarding and PostgreSQL profile persistence. For profiles specifically, the user confirms 22/22 live two-account Data API authorization checks passed, including cross-account update denial, protected-column denial, anonymous restrictions and restoration of editable test values. These user-reported checks are distinct from the 52 reported pgTAP assertions and automated mocks; RLS and resource checks for other feature tables remain pending for their feature milestones.

## 6. Authentication Flow

1. User submits credentials through the frontend.
2. Supabase Auth authenticates the user.
3. Supabase issues an access token.
4. Frontend includes the access token in protected API requests.
5. Express verifies the token and its relevant claims.
6. Backend checks authorization before executing the requested operation.

Never trust an unverified user ID supplied by the frontend.

The backend middleware validates the Bearer token with Supabase Auth `getUser`, derives identity from the verified response and creates a request-scoped publishable-key client carrying that token. Session persistence and automatic refresh are disabled. Missing or rejected credentials return 401, configuration failures 500 and Auth service failures 503. Separate onboarding middleware requires a verified email and the caller's RLS-scoped profile, returning 403 for incomplete users and 503 for lookup failures. Resource authorization remains a separate responsibility; `/health` stays public.

The frontend uses `@supabase/supabase-js` 2.120.0, `@supabase/ssr` 0.12.7 and Zod 4.6.7. Next.js Proxy refreshes sessions and forwards cookies with private no-store headers; it is not an authorization boundary. The read-only server client is complemented by a response-aware adapter for authentication cookie writes. Onboarding calls `connection()` inside Suspense before request-specific authentication and profile checks, preserving partial prerendering and keeping private data outside shared cached scopes; the user reports the fix is live-verified.

Reusable request-scoped server guards protect the homepage, redirecting unauthenticated or incomplete users and failing closed on service errors. The user reports seven successful live protected-homepage checks and browser session persistence. Mocked tests cover token renewal, revocation, concurrent session isolation, logout and unauthorized access. Step 6.2 regression passed 20 frontend, 9 backend and 64 Storybook tests, lint, typecheck, both production builds and diff checks; lint retains the existing Avatar warning. Outstanding live incomplete-profile and service-failure paths, backend onboarding, exact token renewal, revocation, concurrent isolation, recovery-link reuse, cross-device recovery revocation and broader RLS/resource authorization remain targeted to final authentication verification and relevant feature milestones.

The authenticated `(app)` route group supplies a responsive shell with desktop sidebar, mobile navigation, theme and logout controls. Home remains `/` and independently invokes its page-level guard. Profile navigation links to the verified account's `/profile/[username]`; Notifications links to `/notifications` with a viewer-scoped unread badge. Within Suspense, `connection()` precedes request-scoped authorization and account retrieval. The server-only profile lookup calls `getUser()` and queries the verified caller's profile with the caller-scoped Supabase client; errors fail closed. Account details are outside shared cached scopes and Proxy responses are private and no-store. The user reports all seven earlier shell checks passed; automated concurrent-caller tests cover isolation. Repeated identity and profile checks incur request overhead while preserving independent page authorization.

Email/password registration, mandatory email verification, login, local POST logout and username/display-name onboarding are implemented. The user reports successful live registration, verification, login, logout, cookie cleanup, onboarding and PostgreSQL profile persistence. The onboarding RPC uses the verified caller session and database RLS. Google OAuth with PKCE and password recovery are implemented within their documented trade-offs. Exact session-refresh timing, broader RLS for other tables, resource authorization, production SMTP and hosting log redaction remain unverified. Logout deactivates the session, clears the private QueryClient, disconnects the socket and uses full-page navigation. Never log tokens or credentials.

Password recovery: The user confirms localhost `/auth/recovery` is configured and reports successful recovery email, callback, password reset, old-password rejection and new-password login. Recovery-link reuse was inconclusive and cross-device revocation remains unverified. A subsequent recovery email was not received; a Supabase rate limit is suspected but not confirmed through logs. Defer remaining recovery checks to final authentication verification. Frontend authentication tests 17/17, Storybook 60/60, lint, typecheck and build passed, with the existing Avatar warning. Approved security limitations remain in DECISIONS.md.

User-reported Google OAuth verification: an existing email account linked successfully, a new Google user completed onboarding, repeat sign-in skipped onboarding, and abandoned sign-in did not grant access. The database contained exactly two users and two profiles. Actual Google cancellation callback behavior is covered by automated tests only; failed OAuth redirects to registration. Production OAuth configuration remains pending.

## 7. API Architecture

Private feature mutations must use `sessionMutationOptions` for mutation-level callbacks and `sessionMutationCallbacks` for every per-call callback, using the originating provider's `usePrivateSession()` lease. Put each cache update, navigation, notification or other application side effect inside the supplied synchronous `effects.commit` callback; after every `await`, call `commit` again before the next side effect. Do not pass raw callbacks to `useMutation` or `mutate`, or use an unguarded `mutateAsync` result to update state. A lease stays inactive after logout, including a subsequent login to the same account. This is a required coding convention, not automatic isolation of arbitrary callback code. An already submitted server mutation cannot be undone by clearing the cache; callbacks already executing can only be prevented from making later changes when they follow this convention. Feature-level and live browser verification remain required.

Step 6.3 uses the shared `@twitter-clone/shared` success, error and cursor contracts, sanitized Express errors and the authenticated browser API client. Private query keys include the verified viewer ID. The provider keeps a QueryClient per verified identity and invalidates it on detected session changes; same-user refresh preserves it. Defaults are 30-second stale time, five-minute garbage collection, stale refetch on focus/reconnect, no mutation retries and at most one retry for recognized 5xx errors. Ambiguous fetch failures are not retried because blocked redirects cannot reliably be distinguished from network failures. No cache persistence is used. Profile and text-post API checks were live-tested locally as user-reported; other feature API requests and production CORS remain pending.

The user confirms six manual browser checks: normal logout, protected access after logout, account switching, same-account login, cross-tab logout and cross-tab switching. These checks do not independently prove complete cache or mutation isolation. Automated Step 6.3 regression passed 31 frontend and 10 backend tests, lint, typecheck and both production builds; the existing Avatar and Storybook warnings remain.

### Step 6.4 — User profiles

The Express API provides authenticated, onboarded `GET /api/profiles/:username` and `PATCH /api/profiles/me`. Both use the verified request identity and caller-scoped Supabase client, RLS and no-store responses. Responses select and expose only `id`, `username`, `display_name`, `bio` and `avatar_url`, plus exact follower/following counts; avatar public IDs and other database columns are omitted from this API contract. Updates accept only username, display name and bio, with Unicode code-point and whitespace validation, protected-field rejection, safe uniqueness conflict handling and an explicit partial-success response if the profile cannot be reloaded after the write. The exact `FRONTEND_ORIGIN` CORS middleware runs before body parsing, routes and authentication; production requires an explicit HTTPS origin and deployed CORS has not been verified.

The authenticated `/profile/[username]` page independently checks the request-time verified viewer and onboarding. Its TanStack Query key includes viewer ID and username; responses use the runtime Zod `ProfileResponse` validator and the existing authenticated API client. The owner check compares verified viewer ID with returned profile ID. The responsive profile view supports owner-only text editing, username navigation, counts and paginated text posts; avatar management remains pending. Confirmed profile edits update and reconcile cached author references in the viewer's posts, replies and social lists; reconciliation defers post refetch during optimistic likes. Private cache isolation uses the existing session lease and mutation wrappers. A reproduced stale-refetch 404 lifecycle bug was corrected: after an ambiguous username update, the previous presentation is hidden while the dialog and recovery state remain mounted; logout, identity changes and route changes discard that state.

Live verification provenance: the user confirms 22/22 two-account Data API authorization checks passed and both accounts' original editable values were restored. Scenario A (logout during an in-flight update) was accepted with verification limitations; Scenario B (account switch) passed user verification. Scenario C recovery passed as user-reported: two browser PATCH requests resulted in one upstream write and one blocked replay, and the original username/display name were restored. This is not independent verification by this documentation task. The browser replay shows why future non-idempotent writes, especially post creation, should consider server-side idempotency. Temporary live-test routes, proxies, diagnostics and harness tests have been removed; permanent mounted regression tests remain.

Final recorded automated verification after cleanup: frontend Node tests 38/38 in normal React mode and 24/24 in the supported React server-condition subset; configured Vitest 90/90 (14 mounted profile tests and 76 Storybook tests); backend 45/45; lint, typecheck, API and web production builds, Storybook build and `git diff --check` passed. Existing Avatar and intentional full-page-navigation lint warnings, Storybook build warnings and expected mocked refresh-token diagnostics remain. These results are recorded from the implementation task, not rerun during documentation synchronization.

The final read-only review found zero confirmed Critical or High defects. Deferred production obligations include effective rate limiting, deployed HTTPS/CORS and OAuth/SMTP configuration, auth URL/body log redaction, migration-history reconciliation without reapplying the manual migration, and broader feature-specific authorization and session tests. Table-wide profile SELECT grants mean direct authenticated Supabase Data API reads can retrieve `avatar_public_id`, even though the Express response omits it; the ID is not an authentication credential. Direct Data API writes can also bypass the API's empty/whitespace-only bio-to-null normalization, while database length and ownership rules remain enforced. Revisit these database-policy/normalization choices with avatar/media work if these values must be hidden or normalized for every direct writer. Scenario A's limitation remains explicit. The source `PROJECT_BRIEF.pdf` was present but could not be read with available PDF tools; this review used `PROJECT_BRIEF.md` and does not claim independent verification of the PDF requirements.

### Step 6.5 — Text posts

Authenticated, onboarded callers use `POST /api/posts`, `GET /api/profiles/:username/posts` and `DELETE /api/posts/:id`. The caller-scoped Supabase client and RLS enforce ownership; deletion returns 204 for an owned post and non-disclosing 404 otherwise. The public Post contract excludes idempotency and media identifiers. Creation accepts strict text content up to 280 Unicode code points and a UUID `Idempotency-Key`; a unique `(user_id, idempotency_key)` index enables atomic do-nothing conflict handling, returning the same post for an exact replay and 409 for different content. Profile posts use 20-item descending timestamp-plus-ID cursors.

The composer uses an in-memory key per submission, unlocks the draft after known initial pre-write rejections and retains the original key/content after uncertain outcomes, including a later rejected retry. Reload or destruction of the authenticated shell loses the key and draft. An offline-paused mutation currently displays “Posting”; the user reports it resumed after reconnection. The profile list uses runtime response validation, viewer-scoped infinite queries, ordered deduplication, owner-only confirmed deletion and guarded session mutation effects. Cache clearing cannot cancel a submitted backend operation. Exact-origin CORS permits GET, PATCH, POST, PUT, DELETE and OPTIONS with Authorization, Content-Type and Idempotency-Key; deployed CORS remains unverified.

The shell, home, profile, posts and authentication screens use the approved classic Twitter-inspired visual direction, responsive account menu, loading skeletons and centralized light/dark neutral interaction tokens. The home feed renders viewer-scoped cursor pages and reconciles mutations under session guards. Media uploads and Cloudinary cleanup are implemented as described in the Phase 7 section. The full pgTAP suite requires an isolated database; migration history, original PDF verification and deployment security checks remain outstanding.

Acceptance provenance: the user reports creation API 9/9, retrieval/deletion API 14/14, frontend functionality 26/26, final UI 7/7, interaction styling 7/7, successful offline reconnection, deletion confirmation and cleanup for both accounts. Independently run at that handover: frontend Node 41/41, mounted browser 20/20, Storybook 84/84 and backend 47/47; lint, typecheck, API/web production builds, Storybook build and diff checks passed.

### Step 6.6 — Follow/unfollow and social lists

Authenticated, onboarded `PUT`/`DELETE /api/profiles/:username/follow` derive the follower from the verified caller, use the caller-scoped Supabase client and RLS, reject self-following and return the refreshed profile with exact counts and `isFollowing`. Insert-on-conflict-do-nothing and the existing composite key provide idempotent follow behavior; repeated deletes are also idempotent. A write may succeed before a subsequent profile refresh fails. The existing database trigger creates/removes persistent follow notifications; notification presentation and live delivery are implemented within the verification limits above.

`GET /api/profiles/:username/followers` and `/following` return `ApiPaginated<SocialListItem>` with page size 20, descending relationship timestamp and related-profile UUID cursor, batched public-profile/relationship reads, and viewer-relative `isFollowing`/`followsYou`. Protected frontend list pages validate responses, use viewer-scoped keys, deduplicate loaded rows and render loading, empty and retry states. Profile counts link to these lists. Follow controls use session mutation guards, optimistic profile/count/list updates, rollback and authoritative recovery; if refresh fails the affected control remains locked until reload. Late session effects are guarded, but a submitted backend operation is not cancelled by cache clearing.

The shell uses full-width mobile content below 768px, a flexible timeline beside the compact sidebar at 768–1023px, and a 600px timeline at 1024px and above. Home has a mobile account drawer and floating compose control; tablet/desktop retain the inline composer and sidebar compose entry. The session-scoped composer shares draft, pending state and idempotency key across entries; discard confirmation, modal focus and Escape handling are implemented. Physical-device keyboard and safe-area verification remains pending.

The user accepted Step 6.6 after reporting 46/46 live/manual checks (10 follow, 12 lists, 8 indicators, 16 responsive/drawer/composer/theme/keyboard). Targeted automated Test E passed backend 50/50, mounted Chromium 32/32, focused frontend Node 7/7 and Storybook 94/94; workspace typecheck, lint and diff checks passed. The 47-row multi-page test was synthetic and mock-backed, not live Supabase verification. These results were not rerun during documentation finalization. Live multi-page pagination, physical-device checks, in-memory draft/key persistence limitations and existing lint/Storybook warnings remain deferred. Step 6.7 Home Feed is next; this is not deployment acceptance.

- Use RESTful endpoints.
- Prefix application endpoints with /api.
- Use appropriate HTTP methods and status codes.
- Maintain consistent response and error formats.
- Separate routes, controllers, services and middleware where appropriate.
- Validate incoming request data with Zod.
- Use authenticated, user-scoped operations for protected resources.

## 8. Real-Time Architecture

The notification presentation uses outlined pink heart, blue follow and blue reply inline SVGs, clickable rows, equal-width All/Unread tabs with a full-width sharp 3px blue underline, and a compact borderless read action. Shared post images use borderless rounded clipping. Links and actions retain visible keyboard focus. For future UI work, prefer minimal flat surfaces, subtle separators and theme-aware hover, ghost secondary actions, consistent outlined Lucide-style icons and 150–200ms transitions with reduced-motion support; preserve functional borders, contrast and touch targets. Lucide is not installed, and adding dependencies still requires approval.

- Express hosts the Socket.io server.
- Frontend establishes an authenticated Socket.io connection.
- Backend emits notifications to authorized recipients.
- PostgreSQL stores persistent notifications.
- Socket.io delivers live updates.
- Frontend reconnects automatically after transient disconnects and accounts for Render cold-start delays.

Database triggers create notifications atomically. PostgreSQL LISTEN/NOTIFY delivers post-commit change hints to the dedicated listener; recipient-specific Socket.io events trigger authorized REST refetching. Signals are transient and are not replayed. No Redis, periodic polling or paid infrastructure is used.

## 9. Security Architecture

- Store secrets in environment variables.
- Provide .env.example files with placeholder values.
- Configure appropriate CORS policies.
- Validate inputs on the backend.
- Enforce resource ownership and authorization.
- Configure appropriate database access policies.
- Never expose privileged credentials to the frontend.
- Apply rate limiting, restricted CORS, HTTPS and safe error handling; validate every API endpoint with Zod.

## 10. Deployment Architecture

- Frontend: Vercel (public Storybook deployed separately at `https://twitter-clone-storybook.vercel.app`; main Twitter application not yet deployed)
- Backend: Render (not yet deployed)
- Database and authentication: Supabase
- Image storage: Cloudinary
- Source control: GitHub

Use free-tier services only.
Node.js 24.23.0 and npm 11.21.3 are the confirmed local runtime versions.
Supabase and Cloudinary free-tier quotas are considered suitable for MVP planning, subject to deployment testing.

Observed Supabase setup (user-reported): project `twitter-clone`, organization `Twitter Clone`, Free plan, South Asia Mumbai (`ap-south-1`); Data API enabled, `public` exposed, `graphql_public` exposure and automatic table exposure disabled, maximum API rows 1000, connection pool configured automatically. The `ensure_rls` event trigger exists and is enabled, but its actual automatic RLS coverage has not been tested. Workspace configuration and read-only Supabase connectivity were verified; authorized account eligibility remains unverified.

Email confirmation is enabled, as reported by the user. The initial migration explicitly enables RLS; the separate event trigger's automatic coverage remains untested.

## 11. Architecture Decisions

| Decision | Reason |
|---|---|
| Monorepo | Unified project context and coordinated development |
| npm workspaces | Simple dependency management |
| Separate Express backend | Clear separation of responsibilities |
| REST API | Predictable client-server communication |
| PostgreSQL | Relational data and integrity constraints |
| Supabase Auth | Managed authentication |
| TanStack Query | Server-state and cache management |
| Socket.io | Real-time notification delivery |
| Cloudinary | Dedicated image storage and delivery |
| Storybook | Isolated UI component development |

## 12. Design System Architecture

Use a classic Twitter-inspired visual theme.
Use `#1D9BF0` as the brand color, `#FFFFFF` for the light background and `#15202B` for the dark background.
Use Geist typography and rounded buttons.
Create centralized brand, neutral and semantic design tokens for responsive light and dark layouts.
Use Tailwind/CSS variables for colors, typography, spacing, radii and shadows.
Build reusable buttons, inputs, avatars, dialogs, post cards and notification items.
Document variants, sizes and applicable default, hover, focus, disabled, loading, empty and error states in Storybook.
Include colors and typography documentation and enforce readable contrast, keyboard operation and visible focus indicators.

shadcn/ui is initialized with the Radix Nova preset and CSS variables. Geist typography is preserved, and centralized light/dark semantic tokens define the brand, supporting surfaces, destructive, success, warning, spacing, radius, shadow and focus states.

Storybook 11.0.2 is configured in `apps/web` with the official `@storybook/nextjs-vite` framework, documentation, accessibility, theme and Vitest (`@storybook/addon-vitest` 11.0.2) addons. Its preview (`apps/web/.storybook/preview.tsx`) imports the shared design tokens and attaches Geist font variables directly to `document.documentElement` with reference-counted cleanup so both main stories and Radix portals (`Dialog`, `Dropdown Menu`, `Tooltip`) inherit Geist across light and dark modes. The Storybook-only theme selector applies the existing `.dark` class and both light and dark modes have been visually verified; this does not implement application-level theme switching.

Story discovery includes stories under both `apps/web/stories/` and `apps/web/components/`. A design-token verification story is in place. Root and web workspace scripts start Storybook locally on port 6006, build the static Storybook output and run `npm run test-storybook` via `apps/web/vitest.config.mts` (`vitest` 5.1.2, `@vitest/browser` 5.1.2, `@vitest/browser-playwright` 5.1.2, `playwright` 1.65.2 headless Chromium; requires Playwright Chromium installed locally).

Design System Component Batch 1 is complete: Button, Input, Textarea and Label are implemented with native HTML, semantic design tokens and the shared `cn` utility. Design System Component Batch 2 is complete: Avatar, Card, Badge, Separator and Skeleton are implemented with colocated Storybook stories. Skeleton uses a dedicated semantic `--skeleton` token (`#D3DEE6` in light mode and `#324253` in dark mode), mapped to Tailwind as `--color-skeleton`, with `motion-safe:animate-skeleton-pulse` (opacity 0.75 to 1 over 1.8s).

Design System Component Batch 3 is complete: Dialog, Dropdown Menu, Tooltip and Tabs are implemented using `radix-ui` (1.8.3) with colocated Storybook stories and interaction tests. Batch 3 includes viewport-aware vertical scrolling and close-button title clearance (`Dialog`), available-height submenu overflow handling (`Dropdown Menu`), narrow-screen horizontal scroll handling (`Tabs`), keyboard navigation and focus management, and `motion-safe:` reduced-motion support across all four components. At Batch 3, all 39 Storybook tests across 14 story files passed; the latest run passed 60 tests across 19 files.

Application-level theme switching (Step 4.9) is complete using `next-themes` (`0.4.6`). `apps/web/components/theme-provider.tsx` wraps the app with `attribute="class"`, `defaultTheme="system"`, `enableSystem`, `disableTransitionOnChange` and `storageKey="twitter-clone-theme"` inside the Server Component `apps/web/app/layout.tsx` (`suppressHydrationWarning` applied only to `<html>`). `apps/web/components/theme-toggle.tsx` reuses `Button`, `Dropdown Menu`, inline SVGs and semantic design tokens to support Light, Dark and System (default) modes with `useSyncExternalStore` hydration-safe mounting and CSS `.dark`-driven icon handling to minimize initial flash, while Storybook's independent theme selector remains unchanged. The authenticated shell includes the toggle on desktop and mobile.

Step 4.10 — Final Design System Verification is complete on an isolated temporary Git clone (`Node.js` `24.23.0`, `npm` `11.21.3`; `npm ci` installed `734` packages in `55 s` with `0` vulnerabilities; `esbuild` `0.28.2` executed without altering installation-script permissions). To fix fresh-install typechecking before a Next.js build (`LayoutProps`), `apps/web/package.json` updates `typecheck` to `"next typegen && tsc --noEmit"`, verified after removing `.next` across all three workspaces alongside passing application and Storybook production builds. Local Vite preview of the static Storybook output (`140` files, `8.14 MiB`; main iframe `2721.27 kB` / `820.85 kB` gzip; Axe `660.49 kB` / `188.15 kB` gzip) passed Firefox cache-disabled checks (`72` requests: `2.09 MB`, `354 ms` load / `1.14 s` network finish unthrottled; `2.07 MB`, `1.36 s` load / `3.86 s` finish on Regular 4G/LTE). Final regression passed `39/39` Storybook tests across `14` files in `8.49 s`.

Step 4.11 — Public Storybook Deployment and the overall Design System and Storybook milestone are complete. Storybook is deployed separately from the future Next.js application on Vercel Hobby (free tier) under project `twitter-clone-storybook` at `https://twitter-clone-storybook.vercel.app` from `harshshetty-422/twitter-clone` (`main` branch, commit `04e7118`; root directory `apps/web`, preset `Other`, build command `npm run build-storybook`, output directory `storybook-static`, default install command, no environment variables; initial production deployment completed in `27 s`). All five public manual verification checks passed (public access without login, design tokens rendering, Light and Dark themes, all 13 UI components, and Dialog and Dropdown Menu behavior). Firefox cache-disabled single-run production measurements passed and are accepted for MVP with no bundle optimization, paid add-ons or warning suppression (`72` requests, `7.19 MB` resources: unthrottled `2.09 MB` transferred, `DOMContentLoaded` `150 ms`, load `474 ms`, network finish `1.39 s`; Regular 4G/LTE `2.05 MB` transferred, `DOMContentLoaded` `107 ms`, load `1.47 s`, network finish `4.00 s`; external font request to `fonts.gstatic.com` observed). Automatic redeployment was subsequently verified as reported by the user; exhaustive accessibility compliance is not claimed, and the main Twitter application and backend remain undeployed.

Phase 5 and Step 6.4 are conditionally accepted for continued development; Phase 6 and Step 6.10 Core Integration are complete for MVP development within documented limits; the user confirms all five final manual acceptance checks passed, and Phase 7 media is complete; Phase 8 Socket.io notifications are implementation-complete and uncommitted. Replies use caller-scoped endpoints, timestamp/ID cursors, a security-invoker batched count RPC, and viewer-scoped mutation reconciliation in the protected post detail page. The user reports the Replies migration was applied to test and main, isolated rollback verification passed and five live acceptance checks passed. Main preflight output was not explicitly supplied; actual concurrent transactions and live multi-page reply pagination remain unverified; main-database notification integrity was unverified at that earlier checkpoint. Timing-dependent recovery and account isolation were simulated; durable idempotency is deferred. The feed API uses a verified caller-scoped client and security-invoker RPC, strict timestamp/ID cursors and the existing paginated Post contract; the frontend uses viewer-scoped infinite queries and guarded mutation reconciliation. The user reports main migration/security verification and 16/16 live API checks, 34/34 frontend checks and five final cache checks passed. Live multi-page HTTP pagination, migration-history reconciliation, production-scale performance and the existing lint warnings remain pending. This is not public-deployment acceptance. The final Step 6.4 review found zero confirmed Critical or High defects. Production rate limiting and auth URL/body log redaction remain unverified, along with the approved password-recovery trade-offs and other deferred checks. Live results are user-reported, not independently verified by this documentation update. See PROGRESS.md for feature-milestone and mandatory pre-deployment checks; existing Avatar and Storybook warnings remain.

## 13. Delivery and Verification

- Deploy the frontend to Vercel and backend to Render.
- Deploy public Storybook separately.
- Prepare two live test accounts for follow and notification demonstrations.
- Verify free-tier limits and runtime compatibility before implementation.
- Test Render cold starts and Socket.io reconnection behavior.
- Test responsive mobile and desktop layouts, keyboard operation and visible focus states.
- Maintain a public repository and 20–30 minute demo covering the app, Storybook, architecture and decisions.

## 14. Architecture Change Policy

Do not change approved architectural decisions without explicit approval.

Document significant technical decisions and their reasoning.

Implementation details that have not been finalized must be proposed and reviewed before implementation.
