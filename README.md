# Twitter Clone

A full-stack Twitter-inspired social media application built using TypeScript and guided AI development.

**Public Storybook:** https://twitter-clone-storybook.vercel.app

## Project Status

The npm-workspaces monorepo is initialized. The Next.js App Router frontend, Express TypeScript API, shared package and Supabase migration directory are scaffolded.

shadcn/ui is initialized in `apps/web` with the Radix Nova preset and CSS variables. The centralized Twitter-inspired light/dark design tokens preserve Geist typography and define semantic colors, spacing, radius and shadows.

Current milestone: Step 6.3 API and TanStack Query foundation is complete within documented limits. Step 6.4 — User profiles is next. Phase 5 is conditionally accepted for core development, not production readiness.

The foundation provides shared API contracts, sanitized backend errors, an authenticated frontend API client and identity-scoped QueryClient and keys. Private mutation callbacks require the session-aware wrappers and `effects.commit` described in ARCHITECTURE.md. The user confirms six browser checks covering logout and account switching, including cross-tab cases; these do not independently prove cache or mutation isolation. Final automated regression passed 31 frontend and 10 backend tests, lint, typecheck and both production builds. Live feature API requests, production CORS and feature-level mutation isolation tests remain pending.

The user reports successful live authentication, independent logout isolation and overnight session persistence beyond the configured access-token lifetime; exact renewal timing was not inspected. Limited two-account checks verified profile visibility and own-post creation/deletion; the temporary RLS harness was removed. The user previously reported all 52 pgTAP assertions passed using simulated roles. Step 6.2 automated regression passed 20 frontend, 9 backend and 64 Storybook tests, lint, typecheck, both production builds and diff checks. The Avatar lint warning and Storybook module-directive/plugin-timing warnings remain.

The authenticated shell includes responsive navigation, theme and logout controls and a protected placeholder homepage. An initial omission of account information was corrected: the verified caller's profile supplies the name, handle and avatar or initials without shared caching. The user confirms all seven corrective manual checks passed, separately from automated testing. Notifications and Profile navigation remain disabled pending implementation.

The final security review found no confirmed Critical or High defect. Effective rate limiting and auth URL/body log redaction remain unverified; approved password-recovery trade-offs and outstanding live checks remain. Before deployment, establish rate limiting, HTTPS, restricted CORS, production OAuth/SMTP and log redaction, reconcile migration history, and verify deployment security. PROGRESS.md assigns recovery, session, RLS and feature-specific checks to their remaining milestones.

Design System Component Batches 1–3 (13 reusable UI components), application-level theme switching, clean-clone verification and public Storybook deployment are complete. The latest regression passed 64 Storybook tests across 21 files. Storybook is deployed separately on Vercel Hobby at https://twitter-clone-storybook.vercel.app. Automatic redeployment was subsequently verified as reported by the user; exhaustive accessibility compliance is not claimed. See ARCHITECTURE.md and PROGRESS.md for verification details and remaining warnings.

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

## Planned Features

- User authentication
- User profiles
- Text and image posts
- Likes and replies
- Follow and unfollow
- Personalized feed
- Real-time notifications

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
- `apps/api/.env`: `PORT`, `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`.

Next.js loads its workspace file automatically. The API's `dev` and `start` scripts load its optional `.env` using Node.js 24; existing process environment variables take precedence. The API defaults to port 3001 if `PORT` is absent. Restart development servers after changes. `NEXT_PUBLIC_` values are public and embedded at build time; set them before building. Supabase clients, the response-aware cookie adapter and Zod 4.6.7 validation are in place. The onboarding Suspense boundary uses `connection()` so authentication and profile checks run at request time without sharing private cached data; the user reports the fix is live-verified.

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

```text
npm run typecheck
npm run lint
npm run build
npm run build-storybook
npm run test-storybook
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
