# Twitter Clone

A full-stack Twitter-inspired social media application built using TypeScript and guided AI development.

**Public Storybook:** https://twitter-clone-storybook.vercel.app

## Project Status

The npm-workspaces monorepo is initialized. The Next.js App Router frontend, Express TypeScript API, shared package and Supabase migration directory are scaffolded.

shadcn/ui is initialized in `apps/web` with the Radix Nova preset and CSS variables. The centralized Twitter-inspired light/dark design tokens preserve Geist typography and define semantic colors, spacing, radius and shadows.

Current milestone: Design System and Storybook **complete** (including Step 4.11 public Storybook deployment). The main Twitter application, backend deployment, authentication and application feature implementation have not started; database integration and authentication planning are next, subject to approval.

Design System Component Batches 1–3 (13 reusable UI components), Step 4.9 application-level theme switching (`next-themes` `0.4.6` with Light, Dark and System default modes and `twitter-clone-theme` persistence; `ThemeToggle` temporarily mounted on `apps/web/app/page.tsx`, which still uses starter-template colors until application layout implementation), Step 4.10 verification (clean-clone `npm ci`, `"next typegen && tsc --noEmit"` fresh-clone typecheck, `39/39` Storybook tests across `14` files in `8.49 s`), and Step 4.11 public Storybook deployment are complete. Storybook is deployed separately from the future Next.js app on Vercel Hobby (free tier) at https://twitter-clone-storybook.vercel.app (`twitter-clone-storybook`, `harshshetty-422/twitter-clone` `main`, commit `04e7118`, `apps/web`, `npm run build-storybook`, `storybook-static`, `27 s` initial build). All five public manual verification checks passed (public access without login, design tokens, Light/Dark themes, all 13 UI components, Dialog and Dropdown Menu), and single-run Firefox cache-disabled production performance (`72` requests, `7.19 MB` resources; unthrottled `2.09 MB` transferred / `150 ms` DOMContentLoaded / `474 ms` load / `1.39 s` finish; Regular 4G/LTE `2.05 MB` / `107 ms` DOMContentLoaded / `1.47 s` load / `4.00 s` finish; `fonts.gstatic.com` request observed) is accepted for MVP without bundle optimization, paid add-ons or warning suppression. Exhaustive accessibility compliance and automatic redeployment on future pushes are not claimed as verified.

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

Copy `.env.example` to `.env` when local environment configuration is needed:

```text
Copy-Item .env.example .env
```

Do not commit `.env` or secrets. The current placeholders are:

- `PORT=3001` for the Express API
- `NEXT_PUBLIC_API_URL=http://localhost:3001` for the frontend API base URL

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

The project follows guided AI development with manual review and verification.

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