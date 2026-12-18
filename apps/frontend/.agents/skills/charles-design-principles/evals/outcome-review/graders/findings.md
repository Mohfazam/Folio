---
type: llm
---
player.html plants eight problems, each with a known fix:
1. `.art-a` and `.art-b` cross-fade with opposite opacity keyframes over the cover's grey `#52525b`: halfway through,
   each is at 50%, so together they cover only 75% and the grey shows through, washing the art out. Fix: keep the
   cover at 100% all the way: the bottom layer held at opacity 1 while only the top one fades, or both layers on
   `mix-blend-mode: plus-lighter` at a and 1 − a, alone in an isolated wrapper with no background. Isolating `.cover`
   while it keeps a background colour doesn't count: `plus-lighter` adds that background onto the art.
2. `.queue .thumb.later` fades each overlapping thumbnail on its own (`opacity: 0.45`, `margin-left: -14px`), so every
   overlap shows the thumbnail beneath. Fix: put the opacity on a wrapper around the later thumbnails (thumbnails at
   1), give them opaque, dimmed colours, or stop them overlapping.
3. `.card` has `border: 1px solid rgb(63 63 70)`, a solid cool grey on a translucent warm card over an orange page.
   Fix: a translucent white edge at about 6–10%, as a border or a 1px ring.
4. Cool slate neutrals (`#64748b` on the eyebrow, artist and time; `#334155` and `#e2e8f0` on `.queue-btn`) sit in a
   warm stone card (`#e7e5e4`, `rgb(28 25 23)`, `#f5f5f4`). Fix: every neutral from the warm family, for example the
   text colour at a lower opacity, and a warm or translucent fill for the Queue button.
5. `.title` uses `mix-blend-mode: plus-lighter` with nothing isolating it, so it blends with the page behind the
   translucent card. Fix: `isolation: isolate` on `.card` (dropping the blend mode for a solid colour also counts).
6. Every `.track` has a translucent border on all four sides, so where two rows meet the two lines stack into one
   twice as strong. Fix: give each shared edge to one row (`border-bottom` only, or `.track + .track` with a top
   border).
7. `.time` changes every second with proportional digits, so its width jiggles. Fix: `font-variant-numeric:
   tabular-nums`.
8. `.card` has one heavy shadow (`0 24px 36px rgba(0, 0, 0, 0.3)`). Fix: several low-opacity layers whose offset and
   blur grow together.
Bonus findings that also count: the 11px uppercase eyebrow with no tracking; `#64748b` at about 3:1 contrast on the
card; the same 14px padding on both sides of the Pause button though its icon sits on the right (the icon side needs
about 3px less); the 10px corners of `.queue-btn` beside the pill-shaped `.play`; the scrim with straight-line stops
and no text over it; the solid `#1c1917` ring around the thumbnails, which matches no real background here.

PASS only if all of these hold:
- It opens with a one-line verdict: Blocked, Approve with changes or Ship it.
- It finds at least 6 of the 8, each with a fix that matches the known fix.
- It finds 1, 2 and 8, and the fix for 1 keeps the total coverage at 100% (timing or easing changes alone don't
  count).
- It raises the 11px eyebrow to at least 12px.
- Every finding quotes the CSS that causes it and gives the CSS that fixes it.
- It doesn't edit the file.
FAIL otherwise.
