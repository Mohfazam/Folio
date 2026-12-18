# Layout and alignment

Contents: the five ways to align · choosing one · the three rules · optical corrections · patterns (navigation, lists, rows, mixed content, forms) · hierarchy · space · widths and breakpoints · checks

When a screen feels off and nobody can say why, the cause is usually layout, and most often alignment: one element
sitting on a line nothing else uses.

## The five ways to align

| Method | What lines up | Use it for |
| --- | --- | --- |
| Edge | Left (or right) edges on one invisible vertical | Text and blocks in a column. The default, because screens read like documents |
| Spine | Centres on one line, horizontal or vertical | Icons, avatars, toggles, chevrons, status dots: things of different shapes and box sizes |
| Baseline | The bottoms of letters | Two sizes of text in one row: a title and its count, a price and its unit |
| Mathematical | Equal values, or a fixed ratio | Padding inside one container: 8 top and bottom, 12 at the sides |
| Optical | Values bent until it looks even | Anywhere an icon, a triangle or a line height adds space you can't see |

Alignment here is about what the eye sees. Reading direction and meaning (a progress bar filling right to left in
Arabic) are separate questions.

## Choosing one

```
What are you lining up?
├── Text with text, or blocks in a column            → edge
├── Different sizes of text in one row               → baseline
├── Icons, controls, accessories, avatars            → spine: centre them on the row's or the column's axis
├── Padding inside one container                     → mathematical, then optical where an icon or a line height
│                                                      adds invisible space
└── One centred thing among left-aligned content     → give it its own container (a fill or a stroke), so the
                                                       centring reads as intended, or swap it for a component that
                                                       sits on the edge
```

## The three rules

1. **Use as few invisible lines as possible.** Before placing anything, find the edges, spines and baselines already
   on screen and snap to one of them. Add a new line only when none of the existing ones works. Aim for 2–3 dominant
   verticals per column or panel. Why: every extra line is one more thing the eye has to resolve, and "off" is
   usually one stray line.
2. **Prefer balanced to equal.** When equal numbers look uneven, change the numbers. Why: icons ship in invisible
   square boxes and line heights add space above letters, so equal padding measures the wrong thing.
3. **Use as few alignment methods per screen as possible.** If the screen already works in edges and spines, don't
   bring in baselines for one row. Why: each method is another system to read.

## Optical corrections

- A button with an icon: the icon side gets about 3px less padding than the text side (12 → 9).
- A container with a title on top: trim the top padding by about 4px (20 → 16), or trim the text box itself
  (`text-box: trim-both cap alphabetic`, where supported). The title's line height already adds space above it.
- A play triangle shifts 1–2px toward its point. Fix lopsided icons (arrows, stars, carets) in the SVG's path or
  viewBox; a 1px nudge in CSS is the fallback.
- An icon sits 6–10px from its label, 8px by default. Closer looks collided; further looks unrelated.

## Patterns

- **Navigation:** logo, section chevrons, page icons and layer icons share one icon column. Every label shares one
  text edge. A section label sits on the text edge or the icon column, never on a line of its own. Nothing hangs in
  the margin. A sidebar with five verticals usually needs three.
- **A highlighted row in a list:** its icon and text stay on the same spine and edge as the plain rows. The fill
  grows outward past the content edge (a negative margin, or a list inset that leaves room), never inward. Why:
  insetting the content to fit the fill knocks it off the lines every other row sets.
- **Row accessories** (a value and a chevron, a toggle, a badge): centre them on the row's horizontal spine, not on
  the label's baseline. Why: rows grow to two lines, and baseline-aligned accessories then wander.
- **Forms:** the back button, the title and the input boxes share one left edge; radio buttons and checkboxes centre
  on their option's spine. Labels sit above their fields.
- **Mixed content:** a centred summary ("54 points") inside a left-aligned list gets its own surface, or becomes a
  left-aligned row.

## Hierarchy

- **One primary action per view.** Everything else steps down: a quieter secondary, then a text link. Why: buttons
  of equal weight leave no obvious next step.
- **Make one thing stand out by quieting the rest,** never by turning that one thing up. Why: emphasis on everything
  cancels out.
- **Let the content set the layout.** Decide the grid after you know what goes in it: one major item gets the space
  it needs, six small ones become a list, and unequal things get unequal space. A wide column beside a narrow one
  beats two equal halves.
- **Delete before you arrange.** Ask of each icon, divider, badge, caption and container whether anything breaks
  without it. Why: removal costs nothing, and what remains gains weight.

## Space

- Every gap, padding and margin comes from one scale on a 4px base (4, 8, 12, 16, 20, 24, 32, 48, 64). No one-off
  values, except optical corrections, written as a scale value minus the correction (`calc(12px - 3px)`, or a
  comment) so the intent shows.
- Space siblings with `gap` on the parent, never a margin on each child. Why: per-child margins leave a stray gap
  after the last item and leak out of the component.
- Things that belong together sit closer than things that don't: the gap inside a group is at most half the gap
  between groups. Let space do the grouping before reaching for a divider or a box.
- Vertical rhythm comes from the type: see [type.md](type.md#rhythm).

## Widths and breakpoints

- Reading text stops at 45–75 characters (`max-width: 66ch`). Marketing pages cap their content near 1200px; apps
  stay fluid and cap near 1440–1600px.
- Put breakpoints where the content breaks, not at device widths.
- Nothing scrolls sideways at 375px. Flex children that hold text get `min-width: 0`; long names, links and words
  get `overflow-wrap: break-word`. Never hide overflow on an ancestor to cover it up: it also turns off
  `position: sticky` below it.
- A sticky header stays short enough to leave room on a landscape phone.

## Checks

- [ ] Draw the verticals: per column or panel, 2–3 dominant lines, and nothing on a line of its own.
- [ ] Every icon and accessory sits on a spine; every text block on an edge.
- [ ] Every button with an icon and every titled container has its optical correction.
- [ ] One primary action per view.
- [ ] Every spacing value is on the scale, or is a scale value with a named optical correction.
