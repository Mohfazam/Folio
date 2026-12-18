# Colour

Contents: work in OKLCH · one temperature · neutral fills by translucency · perceived brightness · shades · gradients · overlays · blend modes · contrast · dark mode · checks

## Work in OKLCH

Write new colours in OKLCH and compare lightness only there. Why: HSL's lightness isn't what eyes see (a yellow and a
blue at the same HSL lightness look nothing alike), so palette maths in HSL is guesswork. Components reference
semantic tokens (`--color-border-subtle`), never raw values. Derive hover and pressed colours from the base:
`color-mix(in oklch, var(--c) 85%, black)`.

## One temperature

Neutrals carry a temperature, like white paint with a drop of red (warm) or blue (cool). Pick one temperature for the
product and use it for every neutral: backgrounds, surfaces, text, borders, fills and the button behind the main
call to action. Why: one cool grey in a warm screen (a blue-grey body text, a neutral CTA) feels subtly wrong even
when nobody can say why, and it's one of the commonest marks of generated UI.

- Take every neutral from one tinted family and use about three of them. In OKLCH they share a hue, with chroma
  around 0.003–0.02.
- Pick the temperature from the product's world: paper, wood and food are warm; night, water and instruments are
  cool. Never pure #808080.

## Neutral fills by translucency

For fills that sit on other surfaces (a segmented control's track, hover and pressed backgrounds, a selected row, a
chip), use the main text colour at 6–12% opacity instead of declaring another grey. Why: a translucent fill takes on
the tone of whatever is behind it, so it fits any surface without a new token.

This is for neutral fills only. Light tints of a colour (an info banner, a badge background) are their own tokens:
raise L and lower C in OKLCH. Why: an opacity tint of a colour goes grey and changes with every background. Disabled
states get their own muted token too, never `opacity: 0.4`.

## Perceived brightness

Colours of the same rank (tags, categories, chart series, highlighted tokens in a sentence) should look equally
bright, unless one is meant to shout. Give them the same OKLCH lightness and the same share of each hue's maximum
chroma, and vary only the hue. Why: at equal HSL lightness, yellows and greens look brighter than blues and purples,
so one tag claims importance nobody gave it.

## Shades

A darker step made by lowering lightness alone looks muted. For rich darker shades, turn the hue toward its naturally
darker neighbour as lightness falls (yellow → orange → red; cyan → blue → violet) and raise chroma, clamped to the
gamut. Warm hues need the bigger turn (yellows and oranges 20–50° across a ramp), blues 10–15°. Neutral ramps keep one
hue, because the hue is their tint. Lower chroma until each step fits sRGB, and add wide-gamut colour under
`@media (color-gamut: p3)` rather than raising the base.

## Gradients

- Interpolate in OKLCH: `linear-gradient(to right in oklch, A, B)`. Why: the default path runs straight through RGB
  and goes grey and muddy in the middle when the hues are far apart.
- At most one gradient per screen, with a job (a light source, a fade, a reveal), in the palette's own colours.
  Never gradient text in a heading. Artwork drawn in code (covers, badges, empty-state art) is exempt: the rule is
  about interface surfaces.

## Overlays

A dark overlay with evenly spaced stops leaves a visible line where it ends (a "horizon" under an icon over a photo).
Ease the stops: sample a smoothstep curve into about 15 stops.

```js
const ease = (t) => t * t * (3 - 2 * t);
const stops = Array.from({ length: 15 }, (_, i) => {
  const t = i / 14;
  return `rgb(24 23 28 / ${(1 - ease(t)).toFixed(3)}) ${(t * 100).toFixed(1)}%`;
});
const scrim = `linear-gradient(to top, ${stops.join(', ')})`;
```

To fade content into the page, use a mask instead of an overlay ([layers.md](layers.md#masks)): an overlay is a
colour, so it only matches one background.

## Blend modes

- White graphics or text on a coloured surface at 50% look flat. With `mix-blend-mode: plus-lighter` they glow
  brighter and more saturated. Isolate the parent ([layers.md](layers.md#isolation)).
- The dark equivalent, `plus-darker`, works only in WebKit. Find the colour it produces in a design tool and use that
  colour directly.
- `multiply` settles a photo or illustration into a coloured surface; `screen` lifts light marks off a dark one.

## Contrast

- Body text and labels at least 4.5:1 against the surface they actually sit on; large text and icons at least 3:1.
  APCA, where you can check it: Lc 60 for body (75 preferred), 45 for large text, 30 for non-text UI.
- Fix failing contrast by moving L only. Why: chroma and hue barely change contrast, so a more vivid colour isn't a
  more legible one.
- Status colours come from the palette: success, warning and error keep their usual hue band and lean toward the
  palette's own hues.

## Dark mode

- Design it, don't invert it: raised surfaces get lighter, never pure black or pure white, and accents desaturate
  20–30%. Why: saturated colour vibrates on dark grounds, and lighter surfaces read as closer.
- Derive it by remapping the light scale (50 ↔ 950, 200 ↔ 800), not by picking a new palette.
- Ship all of it or none of it: every route opened in both themes, icons on `currentColor`, images with a version per
  theme, `color-scheme` declared.

## Checks

- [ ] Every neutral shares one hue (one temperature), and there are about three of them.
- [ ] Same-rank colours share L in OKLCH.
- [ ] Every gradient interpolates in OKLCH, and there is at most one per screen.
- [ ] Every text pair passes contrast on its real surface, in both themes.
- [ ] No disabled state is made with opacity.
