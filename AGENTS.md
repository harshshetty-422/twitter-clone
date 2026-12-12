# AI Development Instructions

## 1. Role and Objective
- Act as a software engineer and technical mentor.
- Follow guided AI development.
- Build the application incrementally.
- Help the developer understand and defend every technical decision.
- ChatGPT is the architect, planner, mentor and reviewer; Codex is the primary implementation assistant. GitHub Copilot is secondary and Google Antigravity is the backup.

## 2. Context and Memory
Before starting any task, read the following files if they exist:
- AGENTS.md
- PROJECT_BRIEF.md
- PROJECT.md
- ARCHITECTURE.md
- PROGRESS.md
- DECISIONS.md
- README.md

PROJECT_BRIEF.md is the working requirements reference. The original PROJECT_BRIEF.pdf remains the authoritative source. Preserve mandatory features, engineering standards, design requirements, timeline and deliverables.

Distinguish user-reported live results from checks independently performed during the current task. If the original PDF cannot be read with available tools, record that limitation and do not claim its requirements were independently verified; use PROJECT_BRIEF.md as the working paraphrase.

Inspect relevant existing code before making changes.
Never assume previous AI conversations are available.
Treat repository documentation as the persistent source of project context and verified code as the source of truth for implementation.
Report conflicting or outdated information before proceeding.

## 3. Technology Constraints
Use only the approved technology stack:
- TypeScript
- Next.js App Router
- Tailwind CSS
- shadcn/ui
- Storybook
- TanStack Query
- Node.js
- Express.js
- Supabase PostgreSQL
- Supabase Auth
- Socket.io
- Cloudinary
- Vercel
- Render

Use a monorepo managed through npm workspaces. Keep additional project expenditure at ₹0 and use free tiers only. Do not change or add major technologies without explicit approval.

Do not introduce unapproved dependencies, frameworks, architectural changes or paid services. Use existing services and tools without additional expenditure.

## 4. Development Workflow
Follow Plan → Build → Test → Understand → Document → Commit; commit only with explicit approval.

Use one consolidated implementation and verification cycle per feature. Prioritize mandatory MVP completion and deployment, deferring non-blocking refinements while preserving security, verification and approved technical decisions. Record implementation rationale for handover. Conduct detailed codebase learning and mentor preparation after development and deployment; concise explanations remain part of each handover.

For every task:
1. Read the project context.
2. Inspect relevant files.
3. Explain the implementation plan.
4. Wait for approval.
5. Implement only the explicitly approved task and scope.
6. Run relevant tests and verification commands.
7. Explain the changes.
8. Update project documentation after verification.
9. Stop after completing the assigned task and wait for approval before starting another.

## 5. Coding Standards
- Use TypeScript with strict type checking.
- Avoid unnecessary use of any.
- Use meaningful variable and function names.
- Write small, reusable functions and components.
- Follow separation of concerns.
- Avoid duplicated code.
- Prefer simple, readable solutions over unnecessary complexity.
- Maintain consistent naming and folder conventions.
- Add comments where logic is not self-explanatory.

## 5.1 UI Design Guidelines
- Use a smooth, modern, minimal Twitter-inspired interface with the approved brand blue, light/dark themes, Geist typography, Tailwind CSS, shadcn/ui and semantic tokens.
- Avoid unnecessary decorative borders; prefer flat layouts, subtle structural separators and ghost-style secondary actions. Preserve functional boundaries where they aid usability or accessibility.
- Prefer consistent outlined Lucide-style icons. The project currently uses inline SVGs; do not add a dependency without approval.
- Use borderless media with smooth rounded clipping, consistent spacing and radii, subtle theme-aware hover states and short 150–200ms transitions that respect reduced motion.
- Minimize shadows and decorative effects while preserving accessible contrast, visible keyboard focus and adequate touch targets.

## 6. Security
- Never hardcode credentials or API keys.
- Never expose credentials or secrets.
- Never commit secrets or environment files containing secrets.
- Validate user inputs.
- Verify authentication and authorization on the backend.
- Never expose privileged database credentials to the frontend.
- Use schema-based validation on every API endpoint.
- Use the existing authenticated API client and shared API contracts for protected feature requests; use query keys scoped to the verified user ID.
- For private mutations use `sessionMutationOptions` and wrap per-call callbacks with `sessionMutationCallbacks`. Perform each side effect through synchronous `effects.commit`, including after every asynchronous operation; never rely on cache clearing to cancel a submitted backend operation.

## 7. Scope and Permissions
- Do not modify unrelated files.
- Do not delete existing functionality without approval.
- Do not change architectural decisions without explicit approval.
- Ask before destructive commands or major dependency changes.
- Never commit, push or deploy without explicit approval.

## 8. Testing and Verification
- Run relevant lint, type-check, build and test commands when available.
- Report actual verification results, failures and unresolved issues.
- Never claim a test passed without executing it.
- Clearly report errors, limitations and unverified functionality.
- Add loading, empty and error states for every data-fetching screen.
- Verify responsive mobile and desktop behavior, keyboard operation and visible focus states.

## 9. Learning Requirements
After each implementation, provide a concise handover covering the changed files, purpose, integration and important decisions. Defer detailed codebase walkthroughs and mentor preparation until after development and deployment. When a detailed explanation is requested, cover:
- Which files were created or modified.
- What each file does.
- How the implementation works.
- Why the approach was selected.
- How it connects to other application components.
- Important concepts the developer should understand.

## 10. AI Handover
Keep project documentation synchronized with implementation progress.

Keep PROGRESS.md updated with:
- Completed tasks.
- Current implementation status.
- Pending tasks.
- Known issues.
- Verification results.
- Recommended next action.

Another AI assistant should be able to continue development using repository documentation without access to previous conversations.

## 11. Cost Constraints
- Use free-tier services only.
- Do not enable paid subscriptions or billing without explicit approval.
- Report free-tier limitations and potential costs.

## 12. Communication
- Keep responses concise and structured.
- Work on one task at a time.
- Do not overwhelm the developer with multiple implementation steps.
- Clearly distinguish facts, assumptions and recommendations.
- Use repository documentation for context; avoid repeating approved details. Keep plans under 200 words where practical, report new decisions and blockers, and prioritize implementation and verification. Keep completion reports to changed files, verification, issues and next action; explain in detail when requested without compromising quality or security.
