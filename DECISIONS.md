# Technical Decision Log

## 1. Database — Supabase PostgreSQL

**Chosen:** Supabase PostgreSQL

**Rejected:** Neon PostgreSQL and MongoDB Atlas.

**Reason:** The application contains interconnected entities such as users, posts, likes, follows and notifications. PostgreSQL provides foreign keys, joins and integrity constraints that suit this relational data model. Supabase was preferred over Neon because its integrated authentication aligns with the project brief and reduces integration complexity.

**Trade-off:** Free-tier resource limits and inactivity-based project suspension.

## 2. Backend — Node.js, Express and Render

**Chosen:** Node.js with Express, hosted on Render.

**Rejected:** Serverless architecture and Railway hosting.

**Reason:** Express provides a dedicated backend for REST APIs, middleware, authentication, validation and business logic. A persistent server architecture also supports Socket.io connections more naturally than short-lived serverless functions. Render is selected to target zero hosting expenditure.

**Trade-off:** Render's free service can sleep during inactivity, causing cold starts and interrupted real-time connections.

## 3. Authentication — Supabase Auth

**Chosen:** Supabase Auth.

**Rejected:** Clerk and Better Auth.

**Reason:** Supabase Auth integrates with the selected database platform and manages registration, login, sessions and access tokens. Express will verify access tokens and enforce authorization before processing protected requests. This reduces authentication implementation complexity.

**Trade-off:** Dependency on Supabase's authentication ecosystem.

## 4. Real-Time Notifications — Socket.io

**Chosen:** Socket.io.

**Rejected:** Periodic polling and Supabase Realtime.

**Reason:** Socket.io enables event-driven communication between the Express backend and frontend. Notifications can appear immediately without refreshing the page. Persistent notifications will be stored in PostgreSQL, while Socket.io delivers live updates.

**Trade-off:** Requires connection management, reconnection handling and authenticated socket connections.

## 5. Image Hosting — Cloudinary

**Chosen:** Cloudinary.

**Rejected:** Cloudflare Images.

**Reason:** Cloudinary provides image uploads, storage, transformations, optimization and CDN delivery. Its free-tier offering is suitable in principle for a small MVP containing avatars and post images.

**Trade-off:** Usage quotas and dependency on an external image hosting provider.

## 6. Repository Architecture — Monorepo

**Chosen:** Monorepo with npm workspaces.

**Rejected:** Separate frontend and backend repositories, Turborepo and Nx.

**Reason:** A single repository simplifies shared types, documentation, coordinated development and AI context management without introducing unnecessary build orchestration tools.

## 7. API Architecture — REST

**Chosen:** REST API.

**Rejected:** GraphQL.

**Reason:** REST provides predictable endpoints and HTTP methods suitable for the application's CRUD operations while keeping the architecture understandable and maintainable.

## 8. Design System

Pending theme selection and design token definition.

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

The stack is retained for planning, but the following items remain pending verification and final approval:

- Supabase PostgreSQL free-tier limits and inactivity behavior.
- Render free-tier limits and cold-start impact on Socket.io.
- Socket.io compatibility with the selected backend hosting.
- Cloudinary upload and free-quota feasibility.
- Node.js LTS compatibility and runtime versions.
- Theme selection and design-token definition.

No stack change is approved unless explicitly requested and approved.