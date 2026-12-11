# Twitter Clone MVP — requirements reference

**Implementation handover (not a change to the brief):** Phase 7 media implementation and verification are complete based on the recorded and user-reported checks. Commit and push remain pending approval. Phase 8, real-time notifications using Socket.io, is the next implementation milestone. The original PDF remains authoritative and has not been independently verified in this environment.

Paraphrased from the official brief dated November 30, 2026. The original PDF remains authoritative.

## Objective and assessment
Deliver a working Twitter-style MVP within three weeks of receiving the brief, with a live site, public repository and demo. Assessment covers deployed functionality, polished original visual design, ability to explain choices and code, and a clean repository that others can run.

## Required features
1. Accounts: registration, login, logout and protected routes.
2. Profiles: display name, username, bio, avatar, user posts, follower and following counts.
3. Posting: text up to 280 characters, at most one optional image, deletion of own posts.
4. Follow and unfollow other users.
5. Home feed: posts by followed users, reverse chronological order, infinite scrolling.
6. Likes: like/unlike with immediate count updates in the interface.
7. Replies: create replies and display a post with its replies.
8. Notifications: live updates without refresh for follows, likes and replies.

All eight must function on the deployed app. Defer direct messages, reposts, quote posts, hashtags, trends, search, video, bookmarks, verification, ads and recommendation algorithms until all eight are deployed and working.

## Technology requirements
| Layer | Brief options | Status |
|---|---|---|
| Language | TypeScript on both sides | Fixed |
| Frontend | Next.js App Router, Tailwind CSS | Fixed |
| UI | shadcn/ui customized into an original design system | Fixed |
| Component documentation | Storybook | Fixed |
| Server data/state | TanStack Query | Fixed |
| Frontend hosting | Vercel | Fixed |
| Backend | Node.js/Express persistent server or serverless | Choice |
| Backend hosting | Render or Railway for Express | Choice |
| Database | PostgreSQL (Neon or Supabase) or MongoDB Atlas | Choice |
| Auth | Supabase Auth with Supabase; otherwise Clerk or Better Auth | Depends on database |
| Real-time | Socket.io suggested; alternatives permitted | Choice |
| Images | Cloudinary or Cloudflare Images; no AWS S3 | Choice |

The brief expects free-tier deployment without payment; independently verify current limits.

## Research and decision log
Before feature coding, research and record five mutually compatible choices in DECISIONS.md:
- Database: model users, posts, follows, likes, replies and notifications first; evaluate database suitability for common queries.
- Backend: compare persistent servers and serverless execution, costs and limitations.
- Authentication: understand sessions and backend identity verification.
- Real-time: investigate Socket.io hosting requirements and compatibility; consider alternatives if needed.
- Images: compare uploads, delivery and free quotas for Cloudinary and Cloudflare Images.

Record chosen and rejected options with reasons, plus other significant decisions including theme rationale.

## Design system
Plan tokens and required components before building screens. Customize shadcn/ui rather than shipping its default appearance. Centralize brand, neutral and semantic colors (success, warning, error), typography, spacing, radii and shadows in Tailwind/CSS variables. Support light and dark modes using shared tokens. Compose reusable components including buttons, inputs, avatars, dialogs, post cards and notification items with variants, sizes and states. Pages must use tokens and components, not hard-coded colors, font sizes or spacing. Storybook must document all reusable components and applicable default, hover, focus, disabled, loading, empty and error states; include a colors and typography page. Ensure readable contrast, keyboard operation and visible focus indicators.

## Engineering standards
- TypeScript throughout; do not use any to suppress errors.
- Schema-based input validation on every API endpoint (e.g. Zod).
- Environment variables for secrets; commit a placeholder .env.example, never secrets.
- Small, clear Git commits pushed from day one.
- Loading, empty and error states for every data-fetching screen.
- Responsive mobile and desktop layouts.
- README with purpose, architecture and local setup/run instructions.

## Five deliverables
1. Live app URL with two prepared test accounts for demonstrating follows and notifications.
2. Public GitHub repository meeting engineering standards.
3. Separately deployed public Storybook URL documenting theme and all reusable components.
4. DECISIONS.md documenting the five choices, rejected alternatives, reasoning and other significant decisions.
5. README architecture diagram showing frontend, backend, database, external services and communication.

## Suggested timeline
| Week | Work | Completion milestone |
|---|---|---|
| 1 | Research, five decisions, data model, setup, theme, base Storybook components, authentication | Registration and login work on deployed app; initial decision log |
| 2 | Profiles, image posts, follow, feed, likes, replies | Features 1–7 work online |
| 3 | Real-time notifications, polish, README, diagram, demo preparation | All eight features and five deliverables ready |

Deploy during week one and repeatedly thereafter.

## Working rules and demo
AI may assist learning, debugging and implementation, but the developer must understand every line and decision. Consult official documentation and attempt solutions before asking for help; report attempts and findings when blocked. Own and defend technical choices. Prepare a 20–30 minute live walkthrough of the deployed app, Storybook, architecture diagram and decision log, including questions about choices and possible improvements.
