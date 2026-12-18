<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->


## Foolioo frontend workflow

For the design overhaul, read [the handoff](docs/design/HANDOFF.md) and [design guidance](DESIGN.md) first. Compare them with the current branch, git status and recent commits. Use the latest user decisions and verified repository state when they differ. Update the handoff in each subsequent design patch with changes, reversals, checks, open issues and the next phase.

Scope this guidance to apps/frontend. Keep service contracts, auth, billing and call behaviour unchanged during design work. Flag cross-service dependencies separately.

Before UI work, read DESIGN.md and inspect the route, feature and shared components. Check src/app/globals.css and feature styles before adding tokens. Reuse existing controls and hooks. For UI changes, read the relevant .agents/skills/<name>/SKILL.md and its required references.

- Use charles-design-principles for layout or new components.
- Use charles-unslop when copy or visual patterns feel generic.
- Use charles-color-analysis when changing palette or contrast.
- Use charles-ux-animation for feedback, navigation or motion.
- Reserve charles-unreasonable-craft for a deliberate signature interaction.
- Use charles-polish for the final visual review. Skip visual skills for logic-only work.

For audits, report route, evidence, user impact and proposed fix. Separate observed defects from hypotheses. For implementation, keep changes focused on the requested flow. Compare before and after at desktop and mobile widths, check keyboard access and reduced motion, and report inaccessible states. Use test data. Avoid live calls, messages or charges during visual checks.

From apps/frontend run pnpm lint, pnpm exec tsc --noEmit and pnpm test as appropriate. Run pnpm build for release checks. Report failures and skipped checks accurately.
