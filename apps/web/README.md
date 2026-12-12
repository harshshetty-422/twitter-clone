# Web workspace

Next.js App Router frontend for the npm-workspaces Twitter clone. Use the repository root [README](../../README.md) for setup, environment variables, verification and project status.

Run `npm run dev --workspace apps/web` from the repository root and open `http://localhost:3000`. The API must also be running for authenticated features.

Phase 8 notifications are implemented but uncommitted. The protected notifications page uses caller-scoped REST for data and a session-owned Socket.io connection for invalidation signals. Live and deployment limitations are recorded in [PROGRESS.md](../../PROGRESS.md).

The UI uses Geist, Tailwind CSS, semantic light/dark tokens and customized shadcn/ui components. Prefer minimal flat layouts, subtle separators and hover states, outlined Lucide-style icons, borderless rounded media and reduced-motion-aware 150–200ms transitions. Maintain functional boundaries, keyboard focus, contrast and touch targets. The current project uses inline SVGs; do not add an icon dependency without approval.
