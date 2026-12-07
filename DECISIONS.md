# Technical Decision Log

## 1. Database — Supabase PostgreSQL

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

Exact RLS policies, deletion rules and profile creation behavior must be finalized before relevant implementation.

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

**Backend verification:** Express must verify Supabase-issued access tokens rather than trusting a user ID supplied by the frontend. Final token verification middleware, claims handling and user-scoped database access must be completed and reviewed before protected API implementation.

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

Batch 1 is complete with 16 component stories and one Design Tokens story. All 17 stories received accessibility scans in both light and dark themes (34 story/theme scans); settled results reported zero violations. Batch 2 completion and verification are recorded below; the overall Design System milestone remains in progress. Application-level theme switching, public Storybook deployment and large-chunk performance evaluation remain pending.

**Batch 2 component implementation:** Avatar, Card, Badge, Separator and Skeleton use native HTML/React elements, semantic design tokens and the shared utility rather than adding component-library dependencies. This keeps these straightforward primitives lightweight while retaining native image, layout and separator behavior.

Avatar intentionally uses a native `<img>` so arbitrary image URLs, direct image-failure fallback and Storybook previews work without Next.js image-domain configuration. This triggers the Next.js ESLint warning; it is accepted for now. Review `next/image` optimization after Cloudinary URL patterns and production image requirements are established.

**Targeted visual refinements:** Card uses a 20% foreground-opacity outer border and a 15% footer separator; these component-scoped values improve boundary visibility without darkening shared border or muted tokens. Skeleton uses its own light/dark semantic token (`#D3DEE6` / `#324253`) and a 1.8-second, 0.75–1 opacity pulse with reduced-motion support. The shared border and muted tokens were not changed for these refinements.

**Batch 3 component implementation and Storybook testing:** Dialog, Dropdown Menu, Tooltip and Tabs use the approved `radix-ui` (`1.8.3`) package for accessible modal focus trapping, portal positioning, keyboard navigation and menu/tab primitives, while preserving semantic design tokens and `motion-safe:` reduced-motion animations/transitions. Storybook interaction testing is configured with pinned Vitest/Playwright dependencies (`@storybook/addon-vitest` `11.0.2`, `vitest` `5.1.2`, `@vitest/browser` `5.1.2`, `@vitest/browser-playwright` `5.1.2`, `playwright` `1.65.2`) in `apps/web/vitest.config.mts`, executed via `npm run test-storybook` (requires Playwright Chromium installed locally).

**Storybook root typography fix:** `apps/web/.storybook/preview.tsx` applies Geist font variable classes directly to `document.documentElement` with reference-counted cleanup instead of an inner wrapper `<div>`, preserving existing root classes (such as `.dark`) and ensuring portaled Dialog, Dropdown Menu and Tooltip content inherits Geist.

**Batch 3 verification:** Typecheck passed; ESLint passed with the one previously accepted Avatar `<img>` warning; all 39 Storybook tests across 14 files passed; application and Storybook production builds passed; manual light/dark and mobile visual checks passed; and no persistent accessibility violations were reported (transient and inconclusive accessibility findings remain documented). Detailed learning and code walkthroughs for Batch 3 are deferred for later review.

**Application-level theme switching (Step 4.9):** Chosen `next-themes` (`0.4.6`) for class-based theme management (`attribute="class"`), `System` default (`defaultTheme="system"`, `enableSystem`), `twitter-clone-theme` `localStorage` persistence, `disableTransitionOnChange` and initial-load flash minimization. `apps/web/components/theme-provider.tsx` is integrated into `apps/web/app/layout.tsx` (Server Component, `suppressHydrationWarning` on `<html>` only). `apps/web/components/theme-toggle.tsx` uses `useSyncExternalStore` for hydration-safe mounting, CSS `.dark` icon states, and reuses `Button`, `Dropdown Menu`, inline SVGs and semantic design tokens; Storybook's independent theme selector remains unchanged. The temporary homepage (`apps/web/app/page.tsx`) still uses starter-template colors that will be replaced during application layout implementation. All seven manual theme switching checks, typecheck, ESLint (one existing Avatar warning), 39 Storybook tests across 14 files, application/Storybook production builds and tracked `git diff --check` passed; browser microtask and unused preload warnings were observed with no hydration errors.

**Final design system verification (Step 4.10):** Verified a clean installation on an isolated temporary Git clone (`Node.js` `24.23.0`, `npm` `11.21.3`): `npm ci` installed `734` packages in `55` seconds with `0` vulnerabilities, and `esbuild` `0.28.2` executed successfully despite the installation-script warning without modifying npm script permissions. Because fresh clones lack generated Next.js `LayoutProps` types prior to `next build`, `apps/web/package.json` updates `typecheck` to `"next typegen && tsc --noEmit"`, verified after deleting `.next` in the temporary clone with all three workspaces passing typecheck and both production builds passing. Static Storybook output (`140` files, `8.14 MiB`; main iframe bundle `2721.27 kB`, gzip `820.85 kB`; Axe bundle `660.49 kB`, gzip `188.15 kB`) was evaluated via local Vite preview in Firefox with cache disabled (`72` requests: `2.09 MB`, `354 ms` load / `1.14 s` network finish unthrottled; `2.07 MB`, `1.36 s` load / `3.86 s` network finish on Regular 4G/LTE) and accepted for MVP with no bundle optimization or warning suppression. Final regression passed `39/39` Storybook tests across `14` files in `8.49` seconds, retaining existing manual responsive and accessibility results without claiming exhaustive accessibility compliance. Step 4.11 — Public Storybook Deployment is next; public deployment performance and overall Design System completion remain pending.

**Build and installation warning decisions:** Large JavaScript chunks are accepted temporarily; evaluate loading performance before public deployment. Next.js module-level `"use client"` warnings are accepted as dependency-related and will be monitored during upgrades. The runtime instance registry `EPERM` warning is deferred because ordinary development and static deployment are unaffected; do not modify Windows permissions. A pending `esbuild` installation-script warning from npm dependency installation is also recorded as open without altering npm script approval settings. Warning investigation is documented, and warnings have not been eliminated.

## 9. Input Validation and Database Security

**Chosen:** Zod for API input validation, Supabase Auth for identity, Express token verification, RLS and user-scoped database access.

**Reason:** Zod provides schema-based validation for API payloads, while Supabase Auth and RLS provide identity and database authorization primitives. Express verifies the access token so protected backend operations use the authenticated identity.

**Trade-off:** RLS policies and backend authorization must be designed and tested consistently to avoid authorization gaps. User-scoped access must be enforced at both the API and database layers where applicable.

**Pending before relevant implementation:**

- Finalize exact RLS policies for every table.
- Finalize deletion rules, including post, profile and dependent-record behavior.
- Finalize profile creation on registration or first authenticated access.
- Finalize Supabase access-token verification, claims and middleware behavior.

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

The following infrastructure assumptions require deployment testing:

- Supabase PostgreSQL free-tier limits and inactivity behavior.
- Render free-tier limits and cold-start impact on Socket.io.
- Cloudinary upload and delivery quotas.

The following implementation decisions remain pending:

- Exact RLS policies.
- Deletion rules and cascade behavior.
- Profile creation behavior.
- Supabase token verification details.
- Step 4.11 — Public Storybook Deployment (next task) and deployed-environment loading-performance verification.
- Pending `esbuild` installation-script warning and accepted Storybook warning follow-up.
- Implementation-level verification of responsive layouts, exhaustive accessibility and deployed behavior.

No stack change is approved unless explicitly requested and approved.