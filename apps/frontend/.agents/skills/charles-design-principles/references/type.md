# Typography

Contents: faces · measure and leading · scale · rhythm · tracking · weight and rendering · numbers · wrapping and truncation · characters · fitting and trimming · font features and files · checks

Interfaces are mostly text, so most of their finish is typography. Apply the first five sections anywhere there is
text; the rest when the case comes up.

## Faces

- One family, or two that clearly differ (a serif with a sans, a wide display face with a plain text face). Never
  two similar sans faces: they look like a mistake. Three is the ceiling.
- Make one deliberate type decision per product: a display face with character, an unusual size contrast, or one
  pairing. One is enough. Why: no other single change removes as much of the default look.
- A display face is for large headlines only, never labels or buttons.

## Measure and leading

- Lines of reading text run 45–75 characters: `max-width: 66ch`. Why: long lines make the eye's trip back to the
  next line hard; short ones make it hop. One-line fragments (a setting's title and description, a hero subhead) can
  run narrower.
- Line height is unitless and falls as size rises: display 1.05–1.15 (the lines read as one unit), subheads
  1.25–1.3, body 1.5. Body goes to 1.4 in tight interface text and 1.6 in long reading. A wider column wants the
  upper end. Round each line height to the base unit below: the grid wins over the exact ratio, staying within about
  0.1 of it (15px at 1.4 is 21 → 20).
- Space paragraphs by one line height.

## Scale

- At most 5 sizes on a screen. Build them from a base and a ratio (16 × 1.25 = 20, 25), with a bigger ratio for an
  editorial feel and a smaller one for tools.
- Step down more gently than you step up: above the base a ratio near 1.5 (16, 24, 36); below it near 1.2 (13, 11).
  Why: one ratio both ways shrinks small text to nothing.
- Name sizes by role (caption, body, title), not by size. A framework's long list of sizes is a menu, not a
  requirement.
- Floors: 16px for reading text and every input on a phone (smaller inputs make iOS zoom); 14–15px for dense app UI;
  12–13px for labels and meta; nothing people must read under 12px.

## Rhythm

Pick a base unit tied to the body line height (4 or 8) and make every vertical measure a multiple of it: line
heights, padding, margins and gaps. Two sizes on 22/29 and 14/19 with gaps of 21, 19 and 13 become 22/28 and 14/20
with gaps of 24, 16 and 8. Decide once; afterwards nothing sits off the grid. Baseline grids are for long reading,
not dense product UI.

## Tracking

Tracking runs opposite to size, set in em:

| Text | Tracking |
| --- | --- |
| Capitals, at any size (eyebrows, labels) | +0.06 to +0.08em |
| Below 28px | 0 |
| 28–47px | −0.01em |
| 48px and up | −0.022em |

Never turn kerning off.

## Weight and rendering

- `-webkit-font-smoothing: antialiased` and `-moz-osx-font-smoothing: grayscale`, once, at the root. Why: macOS
  renders text heavier without them.
- Light text on a dark ground blooms and reads heavier: with a variable font, drop the weight about 20 in dark mode
  (400 → 380).
- Never change weight on hover or selection. Why: the text reflows and the layout moves. Show state with colour.
- No light weights under 16px: thin strokes disappear.
- Store text in sentence case and capitalise with `text-transform` when needed. Bold for emphasis in interfaces;
  italic for titles and stress in prose. Underline only links.

## Numbers

- `font-variant-numeric: tabular-nums` on every number that changes (counters, timers, prices, scores) and in
  every column of figures. Why: proportional digits change width and shove their neighbours.
- Right-align number columns so the places line up.
- Proportional figures in prose and for single static numbers; old-style figures suit editorial text; a slashed zero
  (`font-variant-numeric: slashed-zero`) for codes and IDs.
- Monospace only for code and for strings people compare character by character.

## Wrapping and truncation

- `text-wrap: balance` on headings (it handles up to about 4 lines; check three-line headlines by eye, where a
  manual break can win). `text-wrap: pretty` on blurbs, card text and body copy, to stop a lone word on the last line.
- `white-space: nowrap` on badges, buttons and key-value labels. `overflow-wrap: break-word` wherever a link or
  user-entered word could escape.
- Truncate on purpose: one line with `text-overflow: ellipsis`, several with `line-clamp`, file names in the middle
  so the extension stays (`Quarterly_rep…final.pdf`). Every truncation has a way to the full text, and IDs are never
  cut.
- Hang opening quotes into the margin so the letters line up with the text above (`hanging-punctuation: first`,
  or a negative indent).

## Characters

`…` not `...`; curly quotes and apostrophes in prose, straight ones in code; an en dash for ranges (2014–2024); an
em dash for a break; `×` for dimensions; a non-breaking space between a number and its unit. Why: typed characters
look typed, and serifs show it most.

## Fitting and trimming

- Headlines that must fit their container scale with it: `font-size: clamp(1.375rem, 6cqi, 2.75rem)` inside a size
  container, instead of jumping at one breakpoint.
- Labels sit truly centred in buttons and badges with `text-box: trim-both cap alphabetic` (a progressive
  enhancement). Why: font metrics add uneven space above and below the letters.

## Font features and files

- Use the high-level properties (`font-variant-numeric`, `font-variant-caps`, `font-optical-sizing: auto`) before
  raw `font-feature-settings`. Why: they degrade cleanly when a fallback font renders.
- Use real small caps, fractions and superscripts only when the font has them; set `font-synthesis: none` so a
  missing bold or italic shows instead of a fake. Comment what each stylistic set changes.
- Open the font's specimen: character variants (a single-storey a, a tailed l) and stylistic sets change a face's
  personality for free.
- Ship `woff2` only, only the weights used, subset to the languages needed; preload the main face and match the
  fallback's metrics so nothing shifts when it arrives.

## Checks

- [ ] At most 5 sizes; every line height unitless and every vertical gap on the base unit.
- [ ] No reading line over 75 characters.
- [ ] Tracking follows the table; capitals are tracked out.
- [ ] Every changing number is tabular.
- [ ] Headings balanced, body pretty, no `...` or straight quotes in copy.
- [ ] Nothing people must read is under 12px; inputs are 16px on phones.
