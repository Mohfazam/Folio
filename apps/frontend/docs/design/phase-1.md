# Phase 1 visual audit

Reviewed against design-overhaul at 51c69d0. Preserve the cream canvas, ink headings, orange accent, Space Grotesk and Newsreader. Improve the visibility of interactive controls first.

## Browser evidence

Chromium loaded the existing local production snapshot from 12 December with local assets and scripts, blocking external requests. Checked /, /support, /sign-in, /sign-up, /forgot-password, /reset-password and /verify-email at 320 and 390 by 844 and 1440 by 900. No root horizontal overflow measured in those 21 views. The snapshot predates the audio patch. It cannot establish current playback, authenticated layout or service behaviour.

The current shared controls were rendered separately before and after the changes using React server markup, compiled Tailwind CSS and the local fonts. The comparison uses sample states, including an intentionally invalid code. It is not a screenshot of a complete production form.

## Findings and actions

| Surface | Observation | Decision |
| --- | --- | --- |
| Landing | At desktop width the mixed-weight headline strands the word "every" on its own line. The mobile recording card begins below the copy and its controls extend beyond the first 390px viewport. | Phase 2 should test different line breaks and earlier access to playback. Preserve all languages, transcripts and eager caching. Leave footer links and the status claim alone. |
| Sign-in and sign-up | The existing narrow layout prioritises Google access. Email fields are conditional. The Google icon had both its own margin and a flex gap. Password inputs reserved no space for the overlaid toggle. | Keep the access policy. Use one icon gap and reserve 48px on the toggle side. Review actual password entry when enabled. |
| Recovery | Three reset fields supply labels without explicit IDs. The previous input did not create IDs, so those labels were disconnected. | Generate stable IDs, attach field errors and preserve explicit identifiers and hints. Keep the paused recovery state intact. |
| Verification | The code is deliberately larger than ordinary fields. Its expiry hint was visually faint and unlinked. | Preserve the six-digit styling, link the hint and share focus treatment. |
| Support | The message box repeated the old pale field border and prevented resizing. | Share field styles and allow vertical resizing. Keep category buttons and submission logic separate. |
| Shared actions | Busy and unavailable actions both relied on reduced opacity. | Expose busy state, disable during submission and distinguish pending and disabled treatments. |

## Measured changes

Contrast against white, using sRGB relative luminance. Field edges move from 1.23 to 3.45 and error text from 3.76 to 7.20. The focus outline is 2px with 2px separation. Its contrast against white is 8.78. An alert alone does not prove how a particular screen reader announces the form.

The control fixture retained 44px input height at all three widths. The default label association count went from zero to one. Clicking the password label focused the correct field. The invalid field retained the hint and the error reference. Editing text measured 16px on narrow screens and 13px at desktop width. No synthetic performance or Lighthouse score is inferred.

## Checks before shipping

1. Build the current branch and inspect support and recovery with real route CSS. Check keyboard order, 200% zoom, reduced motion and forced colours.
2. With safe fixtures, verify loading and server errors, password visibility and OTP autofill. Avoid sending real messages, payments or calls during review.
3. Audit dashboard density, data tables and modal focus separately with authenticated fixtures. No workspace-wide CSS migration is included here.
