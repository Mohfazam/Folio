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

## Design documentation review

For every design patch, compare the actual diff and rendered result with DESIGN.md. Update the affected section in place and remove superseded guidance. When a change preserves the visual rules, record the specific example that confirms them. Update docs/design/HANDOFF.md with the applied baseline, changes, owner decisions, rejected alternatives, evidence, remaining risks and next task. Update this file only for workflow changes. Do not edit downloaded Charles skills to store product preferences. Review upstream updates separately with skills-lock.json.

Before delivery, run node scripts/check-design.mjs from apps/frontend in the isolated checkout. Use node scripts/check-design.mjs <base-commit> after committing to compare the whole patch against its starting point. Include the result and a manual decision-by-decision review in the patch summary. Fix stale guidance rather than making a cosmetic edit to pass the check. This local check is not a CI gate and cannot judge whether the prose or screenshots are accurate.
