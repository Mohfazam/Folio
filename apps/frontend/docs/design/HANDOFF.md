# Foolioo frontend overhaul handoff

Last verified 18 December 2026 on design-overhaul at 974f8f7 (handoff applied). The latest UI commit is b4c6dda. Phases 0 through 3.1 are accounted for. Phase 4 is next. Phase 4 initial shell and overview patch delivered for local review; not yet verified as applied.

## Resume here

Work from the Folio monorepo. Scope design changes to apps/frontend. Paths below are relative to that directory. Read AGENTS.md and DESIGN.md, then inspect git status -sb and git log -12 --oneline. Check newer changes before selecting a baseline. The user applies patches locally, so local commit IDs can differ from those in patch envelopes. Never replay an already applied patch. Check git status for an interrupted git am before starting.

Foolioo is an AI calling and communication product. Preserve auth, API contracts, routing, permissions, call dispatch, saved data, credit accounting and billing. Keep existing copy, claims, prices, labels and flow order unless asked to change them. Use the local Charles skills under .agents/skills as mapped in AGENTS.md. The original Phase 1 audit is historical evidence, not an outstanding task list.

## Decisions and actual branch history

| Phase | Applied commit | Outcome |
| --- | --- | --- |
| 0.1 and 0.2 | 1a7565c | Installed six Charles skills and skills-lock.json in the frontend. Kept them tracked for team use. Added frontend guidance. |
| 0.3 | Skipped | Preliminary audit reviewed in chat. Do not apply the old audit patch. Its footer and lazy audio proposals were rejected. |
| 0.4 | 51c69d0 | Precomputed 96 peaks per demo, versioned audio caching, follow-up labels, onboarding readability and AI Studio keyboard controls. |
| 1 | da94001 | Scoped shared buttons, inputs and design tokens. See [audit](phase-1.md). |
| 2 | 7ab209b | Responsive landing page, player, navigation, showcase, pricing and FAQ. Later revisions supersede parts of this patch. |
| 2.1 | e863478 | Restored the enterprise headline and supporting copy. Removed dark metrics and the alternate product background. |
| 2.2 | 52fa05f | Removed section dividers, testimonial gradient and yellow safety step. The estimator starts at Growth with 1,000 calls, steps by 50 and ends at 2,400. Free Trial remains a separate card. |
| 3 | f284b90 | Authentication and onboarding pass. Retain the authentication work, including conditional email access and Google OAuth. |
| 3.1 | b4c6dda | Restored the entire original onboarding file from 52fa05f. This supersedes the Phase 3 questionnaire, styling and onboarding accessibility changes. |

## Decisions to carry forward

- Preserve the headline "Enterprise communication automation across every channel and workflow." Preserve the original supporting sentence. The three sample languages do not define the product's language coverage.
- Keep eager loading for all three sample recordings, no autoplay, transcript sync, seeking, switching and browser caching. If replacing MP3s, run python generate-hero-peaks.py from apps/frontend with PyAV and NumPy, then test the generated hashes. Cache retention depends on the browser.
- Leave the footer destinations and static health display alone for now. They are known limitations. The display does not establish actual service health. The user reports health endpoints in admin. Do not wire them into the public site without a new request.
- Keep the approved phone CTA and estimator gradients. No testimonial background, dark statistics band, yellow safety card or repeated full-width rules. Preserve all approved landing page text.
- Keep the restored six-question onboarding, original welcome and completion screens, wording, typography, selections and visuals. Do not redo Phase 3. The original onboarding is the user's reference for the authenticated workspace. Preserve its look if accessibility improvements are later requested.
- Keep the active authentication configuration. Never enable paused flows as a side effect of a styling change.

## Next work

| Phase | Scope |
| --- | --- |
| 4 | Dashboard layout, sidebar, top navigation, active and collapsed states, mobile drawer, search, user menu, settings entry points and overview hierarchy. |
| 5 | Core workflows including agents, campaigns, contacts, calls, follow-ups, analytics, billing and settings. Verify messaging availability on the current branch first. |
| 6 | Motion and interaction review, including reduced motion, focus, dismissal and responsiveness. |
| 7 | Release review across routes, accessibility, responsive layouts, visual regression and performance. |

Start Phase 4 with src/app/(dashboard)/dashboard/layout.tsx and page.tsx in the same folder. Trace src/components/dashboard/dashboard-shell.tsx, overview-dashboard.tsx, accessible-dialog.tsx and setup-wizard-modal.tsx. Treat the setup wizard and the restored onboarding as separate surfaces. Inventory routes, permission branches and existing navigation before making changes.

Capture the current dashboard with safe sample data, including narrow mobile and desktop. Compare with src/components/onboarding/onboarding-flow.tsx. Preserve the route map, keyboard shortcuts, search results, account actions and existing data fetching. Test mobile navigation, active routes, keyboard-only search and Escape, focus restoration, long workspace names, empty states, errors and loading. Avoid changes to other services. Do not trigger live calls, messages, payments or account changes.

## Delivery contract

1. Work in an isolated checkout based on the user's current revision. Leave the user's checkout untouched. Deliver a Git format-patch file only, no ZIP. Use MD Mubashiruddin <mubashiruddinmd@gmail.com> for authorship and the same identity for the committer. git am uses the applying machine's committer configuration, so verify it or give per-command overrides. Never change global Git settings.
2. Before recommending application, explain each issue, existing behaviour, exact fix, scope, decisions, file-level additions and deletions, risks, remaining work and test results. Provide real before and after screenshots for UI changes. Clearly label fixtures. Do not report untested production behaviour as verified.
3. Run the checks in AGENTS.md as applicable. Verify git diff --check, git apply --check --index against the real baseline, and git am in a disposable checkout. Compare the applied tree to the reviewed result. Supply a download link, PowerShell command and rollback instructions. Use git revert on the specific applied commit for rollback.
4. Keep this handoff current. Record the prior applied commit from the real branch and label the current patch as delivered until verified. Do not invent a future commit ID.

## Phase 4 initial delivery

Archive snapshot supplied by owner; actual Git history is absent. Updated dashboard shell navigation selections, search and settings surfaces, overview hierarchy and loading shell geometry. Preserved route map, copy, setup actions, API calls and onboarding. No new signature animation. Remaining: rendered desktop/mobile review, keyboard and focus checks, permission branches, top navigation review and setup wizard review. Owner will run the application locally. No production build or browser checks performed. Continue Phase 4 review before Phase 5.

## Verification limits

Earlier previews used local Chromium with simulated authentication, routing and API responses. Previous tests covered sample playback and transcript seeking, slider boundaries and mocked onboarding. Phase 3 onboarding results do not certify the restored Phase 3.1 UI. Production OAuth, live payments, calls, authenticated dashboard rendering, a complete production build and Lighthouse remain unverified. A previous full type check saw stale .next route references to messaging. Recheck the current branch and regenerate build output in isolation if needed. Prior source-only checks excluded generated route types. Existing lint findings included media element mutations, auth effects and restored JSX text. Compare against the actual baseline.

## Keeping this record current

For each later phase update DESIGN.md for the approved result and this file for history. Keep reversals visible here. Use the local check in AGENTS.md against the pre-patch commit. Review TS-only behaviour changes, screenshots and copy manually even when the file check passes. Keep project-specific decisions out of the installed skills.

Record the phase, verified baseline, changed surfaces, decisions retained or superseded, evidence, unverified risks and next task. Distinguish delivered patches from applied commits.
