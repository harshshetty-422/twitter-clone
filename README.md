# Twitter Clone

A full-stack Twitter-inspired social media application built using TypeScript and guided AI development.

**Public Storybook:** https://twitter-clone-storybook.vercel.app

## Project Status

The npm-workspaces monorepo is initialized. The Next.js App Router frontend, Express TypeScript API, shared package and Supabase migration directory are scaffolded.

shadcn/ui is initialized in `apps/web` with the Radix Nova preset and CSS variables. The centralized Twitter-inspired light/dark design tokens preserve Geist typography and define semantic colors, spacing, radius and shadows.

Current milestone: Design System, Storybook and Step 5.6 environment configuration are **complete**. The user reports the initial migration was manually applied in Supabase SQL Editor and all 52 SQL security assertions passed. Next: Step 5.7 — Supabase frontend and backend integration; connectivity, authentication, features and main app/backend deployment remain pending. See ARCHITECTURE.md and PROGRESS.md for limits and open decisions.

Design System Component Batches 1–3 (13 reusable UI components), application-level theme switching, clean-clone verification and public Storybook deployment are complete. The last documented regression passed 39 Storybook tests across 14 files. Storybook is deployed separately on Vercel Hobby at https://twitter-clone-storybook.vercel.app. Automatic redeployment was subsequently verified as reported by the user; exhaustive accessibility compliance is not claimed. See ARCHITECTURE.md and PROGRESS.md for verification details and remaining warnings.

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

- `apps/web/.env.local`: `NEXT_PUBLIC_API_URL`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`.
- `apps/api/.env`: `PORT`, `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`.

Next.js loads its workspace file automatically. The API's `dev` and `start` scripts load its optional `.env` using Node.js 24; existing process environment variables take precedence. The API defaults to port 3001 if `PORT` is absent. Restart development servers after changes. `NEXT_PUBLIC_` values are public and embedded at build time; set them before building. Supabase clients and connection testing are not yet implemented.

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
