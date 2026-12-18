# Values that follow values, and motion that means something

Contents: map range · clamping · easing a mapping · rubber banding · mapping to colour · waves · many elements · loops · arcs · compound motion · swaps and chains · interruptible · semantic motion · timing defaults · checks

Most dynamic UI is one question: when this value changes (scroll, pointer, drag, time, load), by how much should that
one change? Answer it with one small function instead of hand-tuned special cases.

## Map range

```js
const mapRange = (v, [inMin, inMax], [outMin, outMax], clamp = true) => {
  let t = (v - inMin) / (inMax - inMin);   // where v sits, 0…1
  if (clamp) t = Math.min(1, Math.max(0, t));
  return outMin + t * (outMax - outMin);
};
```

Anything that follows the pointer, scroll or a drag is almost always this function:

- A header that shrinks on scroll: `fontSize = mapRange(scrollY, [0, 128], [32, 16])`.
- A card that tilts toward the pointer: map the pointer's 0…1 position across the card to −14…14° for `rotateY`,
  and to 14…−14° for `rotateX` (inverted), so the centre is flat.
- A dock that magnifies near the cursor: map distance (reach → 0) to 0…1, ease it, then map to scale 1…max.

Write values that change every frame straight onto the element (a ref and `style.transform`, or a custom property
on that element), never through framework state or a variable on a parent that many children read. Why: a state
update per frame re-renders the whole subtree 60 times a second, and the drag slows as the list grows.

## Clamping

Clamp the fraction `t`, never the output. Clamp whenever the input can run past its range; leave it unclamped only
when overshoot is the point. Example: group tickets at $20 a head with a flat $240 from 12 people: the slider still
goes to 20, the total stops at $240.

## Easing a mapping

A mapping doesn't have to be linear. Map the input to `t`, ease `t`, then map to the output:
`mapRange(ease(t), [0, 1], [outMin, outMax])`. Why: magnification, parallax and fades feel natural on a curve and
mechanical on a line.

## Rubber banding

Past a bound, give resistance instead of a wall: `t = pull / (pull + k)` approaches 1 and never reaches it, and
`offset = t × max`. `k` is the pull, in px, at which you reach halfway: bigger is stiffer (150 is a good start, with
a 64px ceiling). Hold the first ~12px at the bound, and spring back on release.

## Mapping to colour

A colour is three numbers, so it maps like any value. For a status that runs good → bad (load, battery, budget),
use stops: 0–50% green → amber, 50–100% amber → red, each mixed in OKLCH (`color-mix(in oklch, …)`), so the middle
stays bright instead of going brown.

## Waves

`Math.sin(2π·t)` runs −1…1 and loops forever without a seam. Three dials: amplitude (how much), frequency (how
fast), phase (where it starts). Map the −1…1 output onto any property with `mapRange`. Other shapes when needed:
triangle, sawtooth, square, `|sin|` for a bounce, and a decaying `sin(8πt)·e^(−3t)` for a settle.

For an organic, less mechanical loop, add octaves: `(sin(2πt) + p·sin(4πt) + p²·sin(8πt)) / (1 + p + p²)`, where
the persistence `p` (0.1–0.9) sets how lively it gets.

## Many elements

Run the same wave on every item, offset each item's phase by a small spread (0.05–0.1 of a cycle). Use this
for loaders, skeleton shimmer, breathing grids and cycling colour, instead of a plain time delay per item. Why: a
phase offset reads like breathing; delays read like a queue. To cycle colour, swing the hue inside a band of about
60–150°, never the whole wheel, and offset the phase across swatches.

## Loops

Drive looping motion with a wave, not alternating keyframes. Why: keyframes show a seam where they turn around; a
sine is smooth at every point, and its amplitude effectively sets the easing.

## Arcs

Things that travel through the air move on curves. When start and end differ by more than 40px on both axes, bow
the path 10–20% of its length off the straight line: x moves linearly, y adds `−sin(π·t) × peak`. If it lifts off
the page, scale it up to at most 1.3 at the peak and grow its shadow with it (from `0 2px 4px` to `0 24px 32px`),
then settle back. Moves along one axis stay straight.

## Compound motion

Build the base motion first, then layer a small loop on top with its own timing: a vertical drift within ±10px and a
1–3% scale, on sine waves out of step with each other and with a period that doesn't divide the base motion's (so
the sum never repeats exactly). The path still reads as A to B to C, but it looks alive. Only on ambient objects and
rare moments, never on text or anything people aim at.

## Swaps and chains

- **Replacing one element with another** (an icon swap, a label change, a step in a flow): run the exit and the
  entrance together, and take the leaving element out of layout at once (stack both in one grid cell, or
  `AnimatePresence mode="popLayout"` in Motion). Never wait for the exit to finish. Two layers fading in one spot
  are a cross-fade, so keep the coverage at 100% ([layers.md](layers.md#cross-fades)).
- **Several copies of one element entering** (menu items, list rows, cards): chain them 40–70ms apart rather than
  moving them as one block.

## Interruptible

Every transition can be interrupted: a second tap reverses it from where it is, at the speed it has. Use transitions
or springs for anything that toggles (they retarget); keyframes restart, so keep them for one-shots. Never lock
input while something animates.

## Semantic motion

Motion should carry meaning; never animate for its own sake, and never make content wait for a scroll to fade in. Counting numbers roll digit by digit like an odometer,
in the direction of the change. A slider thumb may stretch along its travel and settle round when it stops, on small
playful controls only. If something represents paper, it doesn't fade and doesn't pass through things.

## Timing defaults

| What | Duration | Curve |
| --- | --- | --- |
| Hover, press, colour | 100–150ms | `ease` |
| Menus, popovers, tooltips | 150–250ms | ease-out `cubic-bezier(0.32, 0.72, 0, 1)` |
| Modals, drawers, sheets, toasts | 200–300ms | the same ease-out |
| Moving or resizing in place | 200–300ms | ease-in-out `cubic-bezier(0.77, 0, 0.175, 1)` |
| Something flying to a new place | 300–400ms | ease-out, on an arc |

Exits run 20–30% shorter than entrances. Actions people repeat 100+ times a day, and anything driven by the
keyboard, don't animate; nor does anything already on screen at first paint. Never `ease-in` in product UI. Animate `transform` and `opacity`, never width, height,
top, left or margin. Respect `prefers-reduced-motion`: the same information, with fades instead of movement.

## Checks

- [ ] Every value that follows another goes through one clamped mapping, and per-frame values skip framework state.
- [ ] Loops run on waves with a phase offset per item, only on ambient things.
- [ ] Every transition can be interrupted from where it is.
- [ ] Durations and curves come from the table; exits are shorter; nothing frequent or keyboard-driven animates.
- [ ] Reduced motion keeps the fades and drops the movement.
