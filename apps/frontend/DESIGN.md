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

## Phase 1 foundations

Use src/app/globals.css for values and src/components/ui for shared React behaviour. Read [the visual audit](docs/design/phase-1.md) before changing page composition.

| Role | Rule |
| --- | --- |
| Display | Newsreader for expressive headings. Use italics sparingly for a single phrase. Preserve the current logo. |
| UI type | Space Grotesk at 16px for body, 13px for labels and controls, 12px for helpers. Editable controls below 40rem use 16px. Keep specialised code inputs large. |
| Layout | Start with a 4px spacing grid. Use 6px for label gaps, 8px between icon and text, 16px control insets and 24px section gaps. |
| Breakpoints | Start at 320px. Tailwind sm 40rem, md 48rem, lg 64rem and xl 80rem stay at their defaults. Change layout when the content needs it. |
| Shape | 6px radius for controls. Aim for 12px on grouped panels and 16px on major containers. Reserve full rounding for avatars, indicators and pills. |
| Depth | Use canvas and elevated surfaces first. Separate groups with hairlines. The control shadow is a subtle 1px offset. Avoid stacking shadows inside cards. |
| Iconography | Prefer existing SVGs with matching stroke weights. Use 16px icons within 44px actions. Keep third-party brand marks intact. Hide decorative icons from assistive technology. |
| Feedback | Use the 140ms feedback curve for background and border changes. Show keyboard focus immediately. The global reduced-motion rule remains in force. |

### Component contract

- Use Button for ordinary primary and secondary actions. Native props and refs pass through. Set loading while submitting and supply meaningful pending text. Keep routing and authentication decisions outside the primitive.
- Use Input for single-line fields. Pass an explicit id for external anchors or let React generate one. Pass error to connect the visible message. Existing aria-describedby references are retained.
- Use fo-field, fo-label and fo-control on specialised controls that need their own behaviour. Keep native textarea resizing available vertically. Use fo-error for short actionable messages.
- Keep decorative borders separate from interactive field edges. Use the focus token on light surfaces. Test focus against the actual surface before adopting it on dark backgrounds.
- Use existing layout utilities for responsive widths. Do not blanket-style every input or button in the app. Review dense workspace controls in context before migrating them.
