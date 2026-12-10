# Twitter Clone — Project Specification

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

## 5. Development Approach

Follow guided AI development:

Plan → Build → Test → Understand → Document → Commit

Use one consolidated implementation and verification cycle per feature, prioritizing mandatory MVP completion and deployment. Defer non-blocking refinements without reducing required features or security. Preserve technical decisions and implementation rationale in project documentation. Detailed codebase learning and mentor preparation follow development and deployment.

ChatGPT acts as architect, planner, mentor and reviewer; Codex is the primary implementation assistant, GitHub Copilot the secondary assistant and Google Antigravity the backup. Use these within the zero-additional-expenditure constraint.

Phase 5 decisions expand the planned MVP: verified email/password authentication, Google OAuth and shared profile onboarding; profile and social lists; accessible post image handling and post details; and persistent, filterable notifications. Authentication, profile retrieval/editing, Step 6.5 text posts, Step 6.6 follow/unfollow, Phase 6.7 Home Feed, Step 6.8 Likes and Step 6.9 Replies are complete for MVP development within documented verification limits. Step 6.10 Core Integration is next. Avatar management, post images and notifications remain required. Profile pinning is a deferred enhancement requiring separate planning. This checkpoint is not public-deployment acceptance. See ARCHITECTURE.md for security boundaries and DECISIONS.md for outstanding details. The MVP exclusions above remain in effect.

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
