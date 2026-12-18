# Layers: compositing, masks and depth

Contents: paint order · isolation · fading groups · shared translucent edges · cross-fades · glass · shadows · masks · reveals · drawing in code · checks

Every interface is a stack of layers, and many subtle bugs (and many clever details) come down to how those layers
combine.

## Paint order

Before styling a component, list its layers from the bottom: shadow, surface, media, scrim, content, hairline. Then
put each effect on the layer it belongs to. The hairline goes last, on top of the media, so the edge stays crisp
where a photo meets the frame.

## Isolation

Anything inside a component that uses `mix-blend-mode` blends with everything painted behind it, the page included:
a badge picks up the background, a highlight reacts with the photo underneath. Put `isolation: isolate` on the
component's root so its layers combine first and the finished result lands on the page. It also gives the component
its own stacking context, so its z-index values stop leaking. Inside the isolated group a blend still combines with
everything painted before it there, the root's own background included.

## Fading groups

Overlapping siblings faded one by one show through each other where they overlap (an avatar stack, a carousel whose
side cards dim, stacked cards).

```
Do the faded items overlap?
├── No  → fade each item.
├── Yes, and they fade together (an avatar stack, a toolbar)  → put opacity on the parent, never the children.
└── Yes, and each fades by its own amount (a carousel dimming with distance)
                                     → give each item an opaque backing in the surface colour (a pseudo-element)
                                       and fade only its contents on top of it.
```

See-through overlap is occasionally the point; decide it, don't inherit it.

## Shared translucent edges

Translucent borders add up where two of them touch, so a grid of cells with a border on every side shows darker
lines inside than around it. Give each shared edge to exactly one cell: rows take a top border except the first,
cells take a right and a bottom border, and the container draws the outside.

## Cross-fades

Two layers at 50% opacity cover 75% of the pixel, not 100% (the second layer lets half of the first through), so the
background bleeds into the middle of the fade and washes it out.

```
Is the bottom layer opaque everywhere the top one will cover it (two photos, two full panels)?
├── Yes → keep the bottom at opacity 1, fade only the top in, and remove the bottom once the top reaches 1.
└── No (icons, text, cut-outs: anything with see-through parts, so both must fade)
      → put the two layers alone in a wrapper with `isolation: isolate` and no background, and give both
        `mix-blend-mode: plus-lighter` at opacity a and 1 − a: they add up to 100% at every frame.
```

Why the wrapper holds nothing else: `plus-lighter` adds every layer in the group, so a background in there (the
container's own included) is added on top of the art, and the middle of the fade turns bright and grey.

## Glass

Blur alone looks flat. Add saturation: `backdrop-filter: blur(16px) saturate(1.8)` on a fill of the surface colour at
40–70% opacity. Use glass only where something worth seeing moves behind it; a frosted panel on a flat background
has no reason to be glass. Test the text on it against the darkest (or lightest) thing that can scroll underneath; if
it fails 4.5:1, raise the fill's opacity until it passes, or make the bar solid.

## Shadows

A real shadow has two parts: a tight, dark edge where the object meets the surface, and a wide, soft falloff. One
`box-shadow` can only draw one blur, so stack several. A recipe that works on light surfaces: every layer black at
5%, offset equal to blur, doubling; the small one for a raised card or control, the large one for a menu, popover or
dialog.

```css
--shadow-sm: 0 1px 1px rgb(0 0 0 / .05), 0 2px 2px rgb(0 0 0 / .05), 0 4px 4px rgb(0 0 0 / .05),
             0 8px 8px rgb(0 0 0 / .05);
--shadow-lg: 0 2px 2px rgb(0 0 0 / .05), 0 4px 4px rgb(0 0 0 / .05), 0 8px 8px rgb(0 0 0 / .05),
             0 16px 16px rgb(0 0 0 / .05), 0 32px 32px rgb(0 0 0 / .05);
```

Define two or three sizes and use only those. On a coloured ground, tint the shadow toward the ground's hue instead
of black. On dark surfaces, show depth with lighter raised surfaces and a hairline; shadows barely read there.

## Masks

A mask hides part of an element by a shape or by an alpha channel, without changing the element.

- **Crisp edge:** `clip-path` (`circle()`, `inset()`, `polygon()`).
- **Soft edge:** `mask-image` with a gradient (plus `-webkit-mask-image`).
- **Fade the edges of a scroller or marquee** instead of chopping it at the container:
  `mask-image: linear-gradient(to right, transparent, #000 14%, #000 86%, transparent)`.
- **Fade content into the page with a mask, not an overlay.** A gradient overlay is a colour, so it's right in one
  theme and a fog in the other. A mask fades the content itself to transparent and works on any background.
- **Type as a window:** `background-clip: text` with `color: transparent` puts an image or video inside the letters,
  for large display moments. Never a decorative gradient in a headline.

## Reveals

`clip-path` animates cleanly and reads as more deliberate than a fade:

- Wipe: `inset(0 100% 0 0)` → `inset(0 0 0 0)`.
- Iris: `circle(0% at X Y)` → `circle(150% at X Y)`, centred on the thing that triggered it.
- Going inside something (a card into a slot, a letter into an envelope): clip the part of the object that has
  crossed the opening with `clip-path: inset()` on that edge, and draw the opening's front lip above the object. It
  reads as going in, not sliding behind.

## Drawing in code

Build interface graphics (badges, avatars, empty-state art, icons with state, charts) from shapes and variables in
code instead of exported images. Anyone can maintain them, and they can animate, change with the theme and be
customised. A whole badge set can be one shape, one highlight layer (`mix-blend-mode: soft-light`), stacked drop
shadows and a single hue variable: `oklch(0.62 0.19 var(--hue))`.

## Checks

- [ ] Every component with a blend mode inside is isolated.
- [ ] No overlapping siblings fade separately.
- [ ] No shared edge is drawn twice.
- [ ] Every cross-fade keeps 100% coverage: the top fades over an opaque bottom, or both fade on plus-lighter alone in
  an isolated wrapper.
- [ ] Shadows come from the defined sizes, and each is layered.
- [ ] Content fades into the page with a mask, so both themes work.
