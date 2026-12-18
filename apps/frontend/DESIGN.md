# Foolioo frontend design

Help an operator answer three questions quickly. What happened on the call? What needs attention? What can I do next?

## Existing foundation

Use src/app/globals.css as the source of truth. Reuse surface-canvas (#FBF9F2), surface-elevated (#FFFFFF), surface-subtle (#F5F3EC) and border-hairline (#E9E8E1). Use text-primary (#1B1C18), text-secondary (#525552) and text-muted (#5F6360) according to hierarchy. Reserve brand-accent (#FD7032) for emphasis. Check contrast before pairing it with text. Prefer dark labels on orange. Never rely on colour alone for status.

Use Space Grotesk for controls and data. Keep Newsreader for selective editorial emphasis on marketing pages. Use tabular numerals for durations, credits and counts. Match nearby spacing and type scales before introducing a new value.

## Product surfaces

- Marketing. Let visitors hear the agent. Keep language, playback state, elapsed time and the primary action visible. Avoid autoplay and decorative waveforms that imply real playback.
- Onboarding. Preserve entered values after errors. Explain prerequisites and any credit cost before a test call. Show progress through to the actual outcome.
- Dashboard. Keep filters, totals and row actions aligned. Make failed calls and pending follow-ups easy to find. Preserve search and scroll position when returning from detail views.
- Messaging. Distinguish queued, sent, delivered and failed only when backed by service data. Show a useful recovery action for failures. Never imply a booking from a requested callback.
- Mobile. Prioritise contact, status and next action. Keep secondary details accessible without squeezing every desktop column onto the screen.

## Interaction checks

Design loading, empty, partial, error, success and disabled states. Keep focus visible and return it after dialogs close. Reserve space for async content. Respect reduced motion. Verify long names, large counts, narrow screens and keyboard-only use. Meet WCAG AA contrast targets for text.

These are baseline guidelines. Validate proposals against rendered screens before changing the shared system.
