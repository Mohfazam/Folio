# Motion

Contents: [should it move](#should-it-move) · [pick the tool](#pick-the-tool) · [curve, duration or spring](#curve-duration-or-spring) · [fluid, physical motion](#fluid-physical-motion) · [materials and depth](#materials-and-depth) · [write it as a storyboard](#write-it-as-a-storyboard) · [tune it live, then bake it](#tune-it-live-then-bake-it) · [native apps](#native-apps) · [sound and haptics](#sound-and-haptics) · [reduced motion](#reduced-motion)

How to decide, build and tune every animation to this skill's bar. Read it before designing any motion, and again
before building it.

## Should it move

```
How often will it be triggered?
├── 100+ times a day, or from a keyboard shortcut → no animation. Speed beats smoothness.
├── Tens of times a day (hover, moving through a list) → barely: fast and subtle, or nothing.
├── Occasionally (modal, menu, drawer, toast) → standard, under 300ms.
└── Rarely or once (success, reveal, onboarding) → where the signature moment lives, up to ~2.5s.
```

Then name its purpose in one word: **feedback** (it heard you), **origin** (where it came from or went), **state**
(what changed), **continuity** (bridging something that would otherwise jump), **explanation** (how it works:
marketing and onboarding only) or **delight** (rare moments only). No word, no animation. Data people are reading or
acting on never moves for style.

## Pick the tool

The cheapest one that does the job:

| Need | Web | Native (Expo, React Native) |
| --- | --- | --- |
| Hover, press, a toggle set by a class or state | CSS transition | Reanimated CSS transition |
| Plays on mount, no state | `@starting-style`, or a CSS animation | Reanimated CSS animation, or layout `entering` / `exiting` |
| Has to keep playing while scripts load | CSS animation (the compositor runs it, not the main thread) | |
| Started from code, with no dependency | WAAPI (`element.animate()`) | |
| A spring, a layout change, an exit, or anything under a finger | Motion (`motion/react`) | Shared values, Gesture Handler and `useAnimatedStyle` |
| Moving between screens, sheets, tabs, menus | View transitions or Motion's `layoutId` | The native stack, `presentation: 'formSheet'`, native tabs and menus: never rebuilt in JS |

## Curve, duration or spring

Animate `transform` and `opacity` (and `clip-path`), never width, height, top, left or margin, which re-run layout
every frame. Enter from `scale(0.95)` and `opacity: 0`, never `scale(0)`: real things always have a shape. Scale from
the trigger (a centered modal stays centered). In Motion, animate the full `transform` string on busy pages: its `x`,
`y` and `scale` shorthands run on the main thread and stutter when it's busy.

| Moving | Use |
| --- | --- |
| Something a finger drives, or that can be redirected mid-flight | a spring: Motion `{ type: "spring", duration: 0.5, bounce: 0 }` |
| Entering or leaving | ease-out, `cubic-bezier(0.32, 0.72, 0, 1)`: the fast start reads as an instant response |
| Already on screen, and moving or changing size | ease-in-out, `cubic-bezier(0.77, 0, 0.175, 1)` |
| Hover or color | `ease`, about 150ms |
| Constant (spinner, marquee, a hold-to-confirm ring) | linear |
| ease-in alone | never in product UI: the slow start reads as lag |

| What | Duration |
| --- | --- |
| Press, hover, color | 100–150ms |
| Tooltip | 125ms |
| Dropdown, popover, select | 150–250ms |
| Modal, drawer, sheet, toast | 200–300ms |
| Moving or resizing in place (a progress fill, a reorder, an expander) | 200–300ms |
| Page transition, a shared element flying to a new place | 300–400ms |
| A rare, choreographed moment | up to 500ms a move and ~2.5s in all, with no stretch standing still |

Exits are 20–30% shorter than their entrance. If it feels slow, cut the duration before touching the curve. Marketing
pages may spend more on feel (a calm or luxury brand up to 1.5× these, on `ease`); product UI never does, because
people use it all day.

Springs: think in damping ratio (1 means no overshoot) and response (how fast it arrives; a spring doesn't run for a
set time). Default to no bounce. Add bounce (damping about 0.8, Motion `bounce` 0.1–0.3) only when the person put
speed into it, like a flick or a throw. A card someone threw can overshoot and settle; a menu that just appeared has
no momentum to spend, so an overshoot there looks like a glitch. Apple's own values (damping, response): moving
something 1.0 and 0.4, rotating it 0.8 and 0.4, a sheet 0.8 and 0.3.

## Fluid, physical motion

Fluid means it behaves like a real object: it answers at once, follows the finger, carries momentum, resists at its
edges and can be caught mid-flight. This is what separates award work from fine work.

- **Answer on press-down, not on release,** and keep answering through a drag, never only when it ends.
- **Track one to one** from where it was grabbed: keep the grab offset (snapping to the center breaks the illusion),
  and capture the pointer (`setPointerCapture`) so a drag that leaves the element keeps going. Commit to a direction
  only after about 10px of movement, and judge every possible gesture from the first move.
- **Interrupt from where it is.** Never lock input during motion. On new input, start from the value on screen (the
  presentation value), never from the old target: starting from the target makes it jump. Anything people can
  trigger again before it finishes uses a transition or a spring, because keyframes restart from zero.
- **Hand off the finger's velocity.** When the finger lets go, the spring starts at the finger's speed, so there's no
  seam between dragging and animating. An API that wants relative velocity takes `v / (target − current)`.
- **Project momentum.** Work out where the flick would coast to, and settle on the snap point closest to that spot:
  `projected = current + (v / 1000) × d / (1 − d)`, with `d` 0.998 (0.99 for snappier). Decide commit or cancel from
  the velocity's direction, not the position alone.
- **Rubber-band at the edges** instead of stopping hard: past a bound by `x`, move `x × size × 0.55 / (size + 0.55 ×
  |x|)`. Stopping dead feels like the app froze.
- **Leave the way you came,** toward the thing that opened it, and mirror the curve on a reversible transition.
- **Point the in-between frames at the outcome,** the way Control Center's modules grow toward the finger.
- **Move in 2D as two springs,** one for x and one for y, so a diagonal throw doesn't desync.
- **Speak Disney's principles:** each animation names the one it uses (anticipation, arcs, follow-through, squash and
  stretch, staging, exaggeration and the rest). Very fast motion can stretch slightly in its direction instead of
  strobing.

## Materials and depth

- Chrome (bars, sheets, toolbars) floats as a translucent layer with content scrolling under it. Heavier materials
  separate regions; lighter ones mark what you can touch. One light translucent layer per stack: a second on top of
  it turns both to mush.
- Bigger surfaces read as thicker: more blur and a deeper shadow than a small chip.
- A task that blocks everything else dims what's behind it. A panel that works alongside the page slides over it
  undimmed, so people keep their place.
- Text on a material gets more contrast and a little more weight, never flat grey, and color sits on a solid layer.
- Where content meets floating chrome, fade it with a small mask instead of a 1px divider, and only where they
  overlap.
- Materialize, don't fade: a glass surface animates its blur and scale together as it arrives and leaves.

## Write it as a storyboard

A sequence of three or more stages is written so anyone can follow it without reading the code:

1. A comment at the top listing what happens when: ms after the trigger, one line per stage.
2. One object of start times (`AT`), each counted from the trigger, never from the stage before. Times live nowhere
   else, and the comment always matches it.
3. One config object per animated element, named in capitals after it (`SHEET`, `DETAILS`), holding all of its values
   and its spring, so the markup holds no bare numbers. Repeated items are an array the markup maps over.
4. One `step` number, advanced by timers that read only `AT` and are cleared on unmount, compared with `>=` so stages
   add up, and replayed from a `replay` key while you tune.

```tsx
/* Timeline, ms after the booking is confirmed
 *    0  sheet rises 24px into place
 *  250  date tile settles in from 0.95
 *  400  details rise 8px, 60ms apart
 */
const AT = { sheet: 0, date: 250, details: 400 };

const SHEET   = { rise: 24, spring: { type: "spring", duration: 0.5, bounce: 0 } };
const DATE    = { from: 0.95, spring: { type: "spring", duration: 0.4, bounce: 0 } };
const DETAILS = { rise: 8, gap: 0.06, spring: { type: "spring", duration: 0.45, bounce: 0 } };
```

Start each spring at `{ type: "spring", duration: 0.5, bounce: 0 }` and tune from there: shorter for small pieces,
longer for big surfaces.

## Tune it live, then bake it

Feel can't be judged from code. While tuning, put every value that matters on a live control: each `AT` entry,
each distance and scale, each spring. Add a replay button and a slow-motion switch for reading the in-between frames.
Use DialKit (the `dialkit` package on npm) when the project allows a dev dependency, and otherwise a small
fixed panel of range inputs bound to the config objects. Replay at full speed and slowed down, try both extremes of
each range, then decide. Write the chosen values back into the constants and remove the panel: it never ships.

## Native apps

- **Reanimated on the UI thread,** never core `Animated`. Keep gesture and scroll handlers out of React state: a
  re-render every frame is the most common cause of jank. Don't call back into JS from `onUpdate` (do it in `onEnd`,
  or from a reaction when a value crosses a threshold), and never read or write a shared value during render.
- **Springs take Apple's parameters:** a plain settle `{ duration: 400, dampingRatio: 1 }`; a dragged item springing
  home `{ duration: 400, dampingRatio: 0.8, velocity }`; a sheet `{ duration: 300, dampingRatio: 0.8, velocity }`.
  Add `overshootClamping` where it must not pass an edge.
- **Only `transform` and `opacity` are free;** anything else re-runs layout for the element and its siblings. Don't
  animate Android `elevation` or a `BlurView`'s intensity: cross-fade a layer that already has them.
- **Press, not hover:** shrink to 0.97 over 100–150ms as the finger lands and act when it lifts. Targets are 44pt,
  reached with `hitSlop` rather than a bigger visual.
- **Navigation is the platform's:** its stack transitions, `formSheet`, tabs and menus.
- **120fps:** on ProMotion iPhones, `CADisableMinimumFrameDurationOnPhone` must be set (recent Expo SDKs add it); the
  frame budget is then 8ms.
- **Judge the feel on the oldest device you support, in a release build.** Expo Go and dev builds run JavaScript far
  slower than release, so what you feel there isn't what people get.

## Sound and haptics

Three rules: **cause** (it fires on the event that caused it, with a weight that matches it), **sync** (sound, haptic
and picture on the same frame; a lag reads as a glitch) and **restraint** (only moments that matter: a commit, a
snap, a success or an error; never on scroll, per frame or on an entrance nobody caused). One per action, and never
the only feedback, because many people have haptics and sound off.

Native haptics by moment: a value clicks past a notch → selection; something snaps home or a drag commits → a light
impact; a heavy landing or a destructive action → a medium impact; success or failure → a notification.

## Reduced motion

It ships with the animation, not after it. Under `prefers-reduced-motion`, the same information without movement:
fades and color changes stay; slides, springs, parallax and overshoot go; loops stop on their best frame; nothing
autoplays. Under `prefers-reduced-transparency`, materials go solid. Under `prefers-contrast: more`, surfaces get solid
backgrounds and defined borders. Avoid full-screen moving backgrounds and slow loops near one cycle every five seconds.
