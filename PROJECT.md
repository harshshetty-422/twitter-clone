# Twitter Clone — Project Specification

## Pass 2 readiness update

The user reports all nine migrations structurally verified and main migration history reconciled; restricted-role audits recorded 12 PASS, 8 reviewed and zero FAIL, with both roles NOINHERIT. CAPTCHA client environment bundling is fixed; the enabled production build and mocked-provider browser checks passed. Isolated Gmail SMTP confirmation and recovery verification resolved the prior confirmation callback gap. Turnstile, Google OAuth and Cloudinary provider readiness and pending production checks are recorded in PROGRESS.md. Production credentials, OAuth publication, main SMTP activation and deployment acceptance remain pending.

## Pass 7 — Long-term sustainability and disaster recovery

Target 5–6 years of maintainable operation with zero additional infrastructure expenditure, subject to provider policies. Plan secure database and media backups, restoration testing, quota monitoring, dependency maintenance, credential recovery and provider migration procedures. Do not promise uninterrupted availability or permanent free-tier access. This requirement is approved but not yet implemented or verified.

Earlier phase status statements in this document are historical and are superseded by the current progress update.

## Production Readiness Pass 1

Pass 1 is implementation- and automation-complete, not production-ready. It uses bounded zero-cost local rate limits (API 240/minute/source, mutations 60/5 minutes/user, media 12/10 minutes/user, Socket.io 30/5 minutes/source, OAuth 10/10 minutes/source per Vercel instance), Turnstile-ready email-auth protection, redacted operational logs and conservative security headers. Limits expire and fail closed at 10,000 entries, but are not distributed across processes/instances. Production requires provider configuration and verification for CAPTCHA/rate limits, WAF, proxy forwarding, OAuth, SMTP, HTTPS and logs.

## 1. Project Objective

Build and deploy a functional Twitter-like social media application using the approved technology stack and guided AI development.

The application must be maintainable, secure, responsive and understandable to the developer.

## 2. Approved Technology Stack

| Category | Technology |
|---|---|
| Language | TypeScript |
| Frontend | Next.js App Router |
| Styling | Tailwind CSS |
| UI Components | shadcn/ui |
| Component Documentation | Storybook |
| Data Fetching and Server State | TanStack Query |
| Frontend Hosting | Vercel |
| Backend Runtime | Node.js |
| Backend Framework | Express.js |
| Backend Hosting | Render |
| Database | Supabase PostgreSQL |
| Authentication | Supabase Auth |
| Real-time Notifications | Socket.io |
| Image Hosting | Cloudinary |

## 3. Mandatory MVP Features

### Authentication
- Registration, login and logout
- Protected routes and backend identity verification

### User Profiles
- Display name, username and biography
- Avatar
- User posts
- Follower and following counts

### Posts
- Create text posts up to 280 characters
- Allow at most one optional image per post
- View posts in reverse chronological contexts
- Delete own posts

### Feed
- Show posts from followed users
- Reverse chronological order
- Infinite scrolling

### Likes
- Like and unlike posts
- Update counts immediately in the interface

### Replies
- Create replies
- Display a post together with its replies

### Follow System
- Follow and unfollow other users

### Notifications
- Live follow, like and reply updates without refresh

All eight feature areas must work in the deployed app. Direct messages, reposts, quote posts, hashtags, trends, search, video, bookmarks, verification, ads and recommendation algorithms are out of scope until all required features are deployed and working.

## 4. Non-Functional Requirements

- Responsive mobile and desktop interface
- Secure authentication and authorization
- Schema-based input validation on every API endpoint
- Loading, empty and error states for every data-fetching screen
- Reusable, accessible UI components
- Customized shadcn/ui design system using centralized Tailwind/CSS tokens
- Light and dark modes with readable contrast and visible keyboard focus
- Storybook coverage for reusable components and applicable states
- Consistent coding standards
- Maintainable folder structure
- Complete README and architecture documentation
- Three-week delivery target and repeated deployments

### Phase 9.1 authentication experience status

The approved Twittr landing page and responsive authentication experience are implemented and manually accepted. Signed-out visitors receive a public landing page at `/`; authenticated users retain the protected home and incomplete users retain onboarding routing. Login, registration, Google OAuth, email confirmation, password recovery/reset and profile onboarding preserve their existing Supabase Auth, callback, validation and security behavior. Desktop authentication is route-driven in an accessible centered dialog, while mobile uses a single dedicated full-screen form. This implementation is complete but remains uncommitted and is not deployment acceptance. The supplied bird artwork is approved for local educational development only until public-use branding clearance or replacement is recorded.

## 5. Development Approach

Follow guided AI development:

Plan → Build → Test → Understand → Document → Commit

Use one consolidated implementation and verification cycle per feature, prioritizing mandatory MVP completion and deployment. Defer non-blocking refinements without reducing required features or security. Preserve technical decisions and implementation rationale in project documentation. Detailed codebase learning and mentor preparation follow development and deployment.

ChatGPT acts as architect, planner, mentor and reviewer; Codex is the primary implementation assistant, GitHub Copilot the secondary assistant and Google Antigravity the backup. Use these within the zero-additional-expenditure constraint.

Phase 5 decisions expand the planned MVP: verified email/password authentication, Google OAuth and shared profile onboarding; profile and social lists; accessible post image handling and post details; and persistent, filterable notifications. Phase 7 is complete and committed at `3be0051`. Phase 8 notifications are implementation-complete and ready for an explicitly approved commit, with live and deployment limitations in PROGRESS.md. Profile pinning remains deferred. This is not public-deployment acceptance; the MVP exclusions above remain in effect.

Proposed Phase 8.5 is user discovery and a responsive three-column right sidebar, including user search, who-to-follow suggestions, existing follow/unfollow integration and profile navigation. It is planned, not implemented; architecture review and scope confirmation are required, and discovery remains deferred until the mandatory MVP is deployed and working.

Implement one approved feature at a time. Research and compare the five major choices before feature coding. Deploy during week one and repeatedly thereafter.

## 6. Cost Constraints

- Additional project expenditure: ₹0.
- Use free-tier hosting and infrastructure.
- Use free AI coding tools.
- Do not activate paid services.
- Report infrastructure and usage limitations.

## 7. Definition of Completion

- All eight mandatory feature areas are implemented and tested.
- Frontend and backend are deployed.
- Database and external services are integrated.
- Source code is maintained on GitHub.
- A separately deployed public Storybook is available.
- A live app has two prepared test accounts.
- DECISIONS.md, README architecture documentation and demo materials are complete.
- The developer can explain the architecture, code and technical decisions.

## 8. Scope Management

The MVP feature list is mandatory and must not be reduced without explicit approval.

Do not introduce additional features or change the approved technology stack without explicit approval.

## 9. Suggested Three-Week Timeline

| Week | Work | Milestone |
|---|---|---|
| 1 | Research, five decisions, data model, setup, theme, base Storybook components, authentication | Registration and login work on the deployed app |
| 2 | Profiles, image posts, follow, feed, likes, replies | Features 1–7 work online |
| 3 | Real-time notifications, polish, README, architecture diagram, demo preparation | All eight features and all five deliverables ready |
