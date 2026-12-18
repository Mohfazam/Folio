# Foolioo frontend design

Help an operator answer three questions quickly. What happened on the call? What needs attention? What can I do next?

## Current decisions

Verified against the implementation through Phase 3.1. The owner approves product wording and visual direction. Preserve both unless asked to change them. The Charles skills guide critique and execution. Apply them within these decisions. Read the [handoff](docs/design/HANDOFF.md) for history and the next task.

### Landing page

- Keep the original headline "Enterprise communication automation across every channel and workflow." Preserve the supporting paragraph and badges in src/components/hero.tsx. Keep the demo before signup on mobile, with language selection, playback controls, real waveforms and transcript seeking. Preload all three samples.
- Keep a continuous cream canvas. No full-width divider lines or dark metrics band. Internal separators can group controls. The testimonial has no coloured background. Use neutral safety rule cards without a yellow warning treatment.
- Reserve the rounded peach gradient (#FFF9EE through #FFECD9 to #FFD3B9, border #E9D6BF) for the pricing calculator and phone CTA only.
- The calculator starts at 1,000 connected calls and advances by 50 to 2,400. Recommend Growth through 1,100, Pro through 1,650 and Scale above that. Keep one volume-based recommendation. The trial remains separately available. Do not alter billing logic.
- Keep the existing footer destinations and static status per owner direction. A visible status label is not monitoring evidence.

### Authentication and onboarding

- Keep the Phase 3 cream authentication shell, dark Google action, orange heading accents, animated desktop preview, shared controls and recovery states. Respect the existing email access flags.
- Phase 3.1 restored the entire onboarding file. Keep the blurred preview, floating welcome artwork, six questions, original copy, selection styles, progress, animations and completion state. The Phase 3 replacement was rejected. Do not propagate the authentication treatment into onboarding.
- The dashboard direction below is approved design intent for Phase 4. Phase 4 initial shell and overview changes are delivered for local review.

## Shared foundation

Use src/app/globals.css as the source of truth. Reuse surface-canvas (#FBF9F2), surface-elevated (#FFFFFF), surface-subtle (#F5F3EC) and border-hairline (#E9E8E1). Use text-primary (#1B1C18), text-secondary (#525552) and text-muted (#5F6360) according to hierarchy. Reserve brand-accent (#FD7032) for emphasis. Check contrast before pairing it with text. Prefer dark labels on orange. Never rely on colour alone for status.

Use Space Grotesk for controls and data. Use Newsreader for editorial emphasis on marketing pages and for selected workspace headings, following the restored onboarding. Use tabular numerals for durations, credits and counts. Match nearby spacing and type scales before introducing a new value.

## Product surfaces

- Marketing. Let visitors hear the agent. Keep language, playback state, elapsed time and the primary action visible. Avoid autoplay and decorative waveforms that imply real playback.
- Onboarding. Preserve entered values after errors. Explain prerequisites and any credit cost before a test call. Show progress through to the actual outcome.
- Dashboard. Keep filters, totals and row actions aligned. Make failed calls and pending follow-ups easy to find. Preserve search and scroll position when returning from detail views.
- Messaging. Distinguish queued, sent, delivered and failed only when backed by service data. Show a useful recovery action for failures. Never imply a booking from a requested callback.
- Mobile. Prioritise contact, status and next action. Keep secondary details accessible without squeezing every desktop column onto the screen.

## Interaction checks

Design loading, empty, partial, error, success and disabled states. Keep focus visible and return it after dialogs close. Reserve space for async content. Respect reduced motion. Verify long names, large counts, narrow screens and keyboard-only use. Meet WCAG AA contrast targets for text.

These are baseline guidelines. Validate proposals against rendered screens before changing the shared system.

## Shared control defaults

Use src/app/globals.css for values and src/components/ui for shared React behaviour. The [Phase 1 audit](docs/design/phase-1.md) records historical findings. Later decisions above take precedence. These defaults apply to shared controls. Preserve the restored onboarding exceptions.

| Role | Rule |
| --- | --- |
| Display | Newsreader for expressive headings. Use italics sparingly for a single phrase. Preserve the current logo. |
| UI type | Space Grotesk at 16px for body, 13px for labels and controls, 12px for helpers. Editable controls below 40rem use 16px. Keep specialised code inputs large. |
| Layout | Start with a 4px spacing grid. Use 6px for label gaps, 8px between icon and text, 16px control insets and 24px section gaps. |
| Breakpoints | Start at 320px. Tailwind sm 40rem, md 48rem, lg 64rem and xl 80rem stay at their defaults. Change layout when the content needs it. |
| Shape | 6px radius for controls. Aim for 12px on grouped panels and 16px on major containers. Reserve full rounding for avatars, indicators and pills. |
| Depth | Use canvas and elevated surfaces first. Use hairlines within components where useful. The control shadow is a subtle 1px offset. Avoid stacking shadows inside cards. |
| Iconography | Prefer existing SVGs with matching stroke weights. Use 16px icons within 44px actions. Keep third-party brand marks intact. Hide decorative icons from assistive technology. |
| Feedback | Use the 140ms feedback curve for background and border changes. Show keyboard focus immediately. The global reduced-motion rule remains in force. |

### Component contract

- Use Button for ordinary primary and secondary actions. Native props and refs pass through. Set loading while submitting and supply meaningful pending text. Keep routing and authentication decisions outside the primitive.
- Use Input for single-line fields. Pass an explicit id for external anchors or let React generate one. Pass error to connect the visible message. Existing aria-describedby references are retained.
- Use fo-field, fo-label and fo-control on specialised controls that need their own behaviour. Keep native textarea resizing available vertically. Use fo-error for short actionable messages.
- Keep decorative borders separate from interactive field edges. Use the focus token on light surfaces. Test focus against the actual surface before adopting it on dark backgrounds.
- Use existing layout utilities for responsive widths. Do not blanket-style every input or button in the app. Review dense workspace controls in context before migrating them.

## Dashboard direction for Phase 4

Keep the landing page cream (#FBF9F2) with orange accents. Reserve the peach gradient for the pricing estimator and final phone CTA. Avoid full-width dividers between sections. Keep existing copy unless the user requests edits.

For the dashboard, use [the restored onboarding](src/components/onboarding/onboarding-flow.tsx) as the visual reference. Its warm surfaces, Newsreader headings, Space Grotesk labels, lavender selections and rounded choices are intentional. Sample values include #B8A8D8 for selected borders, #F5F1FA for selected surfaces and #7852D6 for accents. Check contrast in context. Preserve data density. Use blur behind actual dialogs only. Keep changes scoped so dashboard work cannot restyle onboarding, authentication or marketing.

See [the project handoff](docs/design/HANDOFF.md) for the implementation history, rejected directions and review workflow.

The initial Phase 4 patch uses lavender selections with dark purple text across navigation, opaque mobile navigation, blur behind search and settings dialogs, and a 16px workspace container. Overview metrics use tabular Space Grotesk numerals and visible View links. The loading shell matches the 232px desktop rail and content insets. Rendered verification remains pending.

## Shared tokens

Source: src/app/globals.css. Update this table when token values change.

| Variable | Value |
| --- | --- |
| --surface-canvas | #FBF9F2 |
| --surface-elevated | #FFFFFF |
| --surface-subtle | #F5F3EC |
| --border-hairline | #E9E8E1 |
| --text-primary | #1B1C18 |
| --text-secondary | #525552 |
| --text-muted | #5F6360 |
| --brand-accent | #FD7032 |
| --brand-accent-soft | #FDAD86 |
| --border-control | #898B82 |
| --action-hover | #373932 |
| --action-pressed | #10110E |
| --focus-ink | #514276 |
| --error-ink | #A12D25 |
| --type-helper | 0.75rem |
| --type-control | 0.8125rem |
| --type-body | 1rem |
| --field-gap | 0.375rem |
| --control-gap | 0.5rem |
| --control-inset | 1rem |
| --control-height | 2.75rem |
| --control-radius | 0.375rem |
| --control-shadow | 0 1px 2px rgb(27 28 24 / 0.05) |
| --feedback-duration | 140ms |
| --feedback-ease | cubic-bezier(0.2, 0, 0, 1) |
