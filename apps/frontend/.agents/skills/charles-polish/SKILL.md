---
name: charles-polish
description: "Takes a working interface from fine to exceptional: names the weakest thing, fixes the invisible details (states, hit areas, contrast, layout shift, type) and makes motion correct, checked frame by frame. Use when a screen works but feels off or unfinished, or to polish or review UI, motion, easing, or hover and press states. A screen that still looks AI-made goes to charles-unslop first."
compatibility: "The rules need nothing beyond the agent. The capture and measuring scripts need Node 18+ (npm install --prefix <skill>/scripts), Google Chrome or CHROME_PATH, ffmpeg for recordings, and Xcode's simctl for the iOS Simulator."
---

# Polish

Most work stops at level 3 of 10, because it works and it's easy to stop. The difference between fine and great is rarely the idea; it's how far the idea gets pushed. Most "something feels off" problems are one wrong note, so look, measure and name it before changing anything.

## Run it

1. **Render it,** at its real size and at the smallest size it will be seen. Capture each state and each motion as frames (Verify, below, has the scripts). Measure in the pixels people see: on a scaled stage, a 42 px button may be 37 px on screen.
2. **Score it:** walk the lenses in [critique.md](references/critique.md) over the captures, score against the anchors below, and name the weakest thing on screen in one sentence.
3. **Structure:** fix hierarchy and containers before details. Polishing the wrong structure is wasted work.
4. **States:** map every state, including empty, loading, error and success, and design the unhappy ones. An empty state names what will appear and offers the one action that adds it, at the filled state's size. Loading answers the press at once, shows a spinner only after 300ms and then for at least 500ms, and past 1s a skeleton the size of the result. An error says what happened and how to fix it, beside what failed. Success says what happened and what comes next.
5. **Details:** run the details table.
6. **Motion:** answer the three questions under Motion (should it animate, which curve, how long) for every animation, then storyboard anything with three or more stages and tune it live ([storyboard.md](references/storyboard.md)).
7. **Verify** frame by frame (below). Nothing is done until you've looked at the frames.
8. **Climb:** repeat steps 2–7, one level per pass (The climb, below), until two passes in a row find nothing that changes the score.

If you were asked to review and not to change anything, stop before step 8 and report the score, the weakest thing, and each finding as [critique.md](references/critique.md#write-each-finding) writes it. High means a state is broken or a promise the screen makes isn't kept. Medium means people notice. Low means only a designer does.

### Score anchors

| Score | It means |
| --- | --- |
| 3 | It works, and looks like everything else |
| 5 | Designed at rest, but unhappy states or motion are default |
| 7 | Every state is designed and motion is correct; nothing is memorable yet |
| 8 | One thing people would screenshot, no visible defect at the viewing size |
| 9 | That thing holds up in every state and input path, and a rival would copy it |
| 10 | Don't award this to your own work |

## The climb

Think in levels. Early levels fix what's broken, and you can see what to do. Later levels are invention, and you can't, so use a move:

| Stuck because | Move |
| --- | --- |
| You don't know what better is | **Zoom in.** Take one element at 3×. What if this were the only thing on screen? |
| It's busy | **Remove something.** Did you actually need it? |
| It feels off | **Name it** in one sentence, even before you know the fix |
| It's fine but plain | **Reference the best.** Find the world-class version and list what it does that yours doesn't |
| You keep tweaking one idea | **Generate more.** Make three genuinely different versions, compare at real size, keep one |
| You can't see it anymore | **Critique.** Hand the captures to a fresh critic ([the critic](references/critique.md#the-critic)), or re-read your own work as a rival would |

Rules for climbing:

- **Each level is one nameable move with a reason.** "Add a spring" isn't a reason; "it can be redirected mid-flight, so it never blocks you" is. If you can't say why in a sentence, the change isn't honest.
- **Make the first leap the biggest.** Going from default to designed must be obvious in a still. If before and after look alike, the default wasn't default enough or the change wasn't structural.
- **Each level is strictly better than the last.** Never ship a deliberately broken step; a demonstrated bug looks like a bug.
- **Name the thing people would screenshot.** If there isn't one, that's the next job.
- **Push the concept into the material,** not effects on top of it. If the idea is a pressure gauge, the needle is the loading state, not a spinner beside it.
- **Undo your own decisions** when they stop holding up. Restraint counts as a level.
- **Land success as the peak.** The end of a flow is what people remember. If success is only a label swap, push the concept into it: the thing the screen has been holding back happens now.
- **Every input path reaches the same ending.** Pointer, keyboard, a slow gesture and reduced motion may travel differently, but all of them end with the same state and the same best detail.

## Details

Absence is what gets noticed, so run all of these. If you're short on time, start with form behavior, hit area, contrast and layout shift, because those are the ones people feel. Express them in the project's own styling system.

| Check | Rule | Why |
| --- | --- | --- |
| Fonts | `-webkit-font-smoothing: antialiased`; subset files | Crisper text, nothing unused shipped |
| Field and button | A resting button and a field never share one fill. The field stays the brightest; a waiting button sits one tone down | Two identical white slabs hide which one you type in |
| Cast light | Window shadows and light patterns stop at an object's edge | Bars running unbroken from the table across paper read as seeing through the paper |
| Dynamic numbers | `tabular-nums` | Digits that change width make neighbors jiggle |
| Weight | Never change `font-weight` on hover or selection; use color | It reflows text |
| Layout shift | Fixed dimensions or `aspect-ratio` for skeletons, images, async content; reserve space for messages | Jumping content reads as broken |
| Typography | `…` `’` `“ ”`; `text-wrap: balance` on headings, `pretty` on body; 45–75ch measure; body leading 1.4–1.6, display ~1.1 | Punctuation and rag are where care shows |
| Tracking | Caps at any size +0.08em. Other text: none below 28px, −0.01em at 28–47px, −0.022em from 48px | Large type wants tighter, caps want air |
| Sizes | At most 5 type sizes, one vertical grid | Fewer things |
| Alignment | At most 2–3 dominant vertical lines; icons on a center spine, text on a left edge | Stray lines are what "off" usually is |
| Optical | Icon side of a button −2 to −3 px padding; play triangles 2 px toward the point; fix asymmetric icons in the SVG | Equal numbers often look unequal, so eyes win |
| Radius | Inner = outer − border − padding, never below half the outer, back to its own radius once the gap is twice the outer; one radius family | Mismatched nesting is visible |
| Borders | Transparent rings: `box-shadow: 0 0 0 1px rgb(0 0 0/.08)`; where translucent cells touch, one cell draws the shared edge | They adapt to any surface, and two 8% lines on one edge read as one 16% line |
| Images | A 1px inner outline at 10%: `outline: 1px solid rgb(0 0 0/.1); outline-offset: -1px`, white in dark mode | A light photo has no edge without it |
| Style | One icon style, one material, one neutral temperature | The odd one out reads as a bug |
| Color fit | Success and error marks are hues from the page's palette, or adjusted toward it. Real-world meanings stay (a delayed flight may be amber) | A stock green check on an ink page reads as borrowed |
| Contrast | Body and labels ≥4.5:1, large text and icons ≥3:1, measured over the real background. Nothing people must read under 12 px at the viewing size | "Legible" isn't a judgment call |
| Press | `scale(0.97)` on `:active`, never below 0.95, on a 150ms ease-out transition. Surfaces wider than 200px (cards, rows) change their background instead, and dense controls used all day (toolbars, editor chrome) darken with no transition | Tactile without exaggeration, and letting go halfway returns smoothly; 3% of a wide surface is a jump |
| Hover | A color or surface step on named properties, 150ms on `ease`, only inside `@media (hover: hover) and (pointer: fine)`, with no layout change. Anything that lifts or scales is a child under a parent that holds still | `transition: all` animates things you didn't choose; a tap fires hover and can leave it stuck; an element that moves itself slides off the cursor and flickers |
| Focus | Never remove it. A 2px ring at 3:1 or more against the surface it sits on and against the unfocused state; neutral (a text-role color) when that passes, otherwise the color that reaches 3:1 | Keyboard users lose their place without it (WCAG 1.4.11 and 2.4.13 ask for 3:1). Brand-colored rings often clash, so neutral comes first, but a grey ring on grey is invisible |
| Hit area | ≥44×44pt on iOS, ≥48×48dp on Android, ≥40×40px on desktop, via a pseudo-element; never overlapping; make whole surfaces the target | Small targets miss (Fitts's law), and each platform sets its own minimum |
| Stacking | `isolation: isolate` (always, on a component that uses `mix-blend-mode`) or a fixed z-index scale | `9999` means nobody knows, and an unisolated blend mixes with whatever sits behind the component |
| Fades | Overlapping things fade as one group (opacity on the parent) or each gets an opaque, dimmed colour. A swap in place fades only the top layer over an opaque bottom; if the bottom has see-through parts (an icon, a cut-out), both fade on `plus-lighter` at a and 1 − a, alone in an isolated wrapper with no background | Faded siblings show through each other, and two 50% fades cover only 75%, so the background shows mid-swap |
| Scrims | Ease the stops (a smoothstep sampled into about 15); fade content into the page with `mask-image`, not a coloured overlay | Straight stops leave a horizon line, and an overlay matches only one background |
| Decoration | `pointer-events: none`, `user-select: none` | It can't steal clicks |
| First paint | The first frame shows the real state, never a default that flips once storage or data loads | Prevents flashes |
| Forms | 16px inputs, real labels, `autocomplete`, Enter submits, errors keep what was typed | Don't punish; prevent |
| Overlap | When one element grows into another, fade the neighbor out and back | Collisions look like bugs |

Shadows on light surfaces are stacks of black layers at 5%, each offset equal to its blur and double the last: `0 1px 1px` to `0 8px 8px` for a raised card or control, `0 2px 2px` to `0 32px 32px` for anything floating. One big blur reads as a smudge. On a coloured ground, tint them toward its hue. On dark surfaces depth comes from lighter raised surfaces, softer text and calmer accents; pure black with neon is inversion, not design.

## Motion

### Should it animate?

```
What starts it, and how often?
├── The keyboard (arrow keys, shortcuts, Tab, focus moving), or 100+ times a day
│     → no animation, hover highlights included. Speed beats smoothness.
│       (Feedback while typing is allowed if it never delays a character.)
├── A few times a session (menu, popover, modal, drawer, toast) → animate, inside the How long? table.
└── Rare or once (success, reveal, onboarding) → may be choreographed: up to 500ms a move, 2.5s in all.
Then: does it answer a question (where did this come from? did that register? what caused this?)
├── No  → cut it.
└── Yes → continue.
```

### Which curve?

```
Follows a finger, or can be thrown or       → spring: duration 0.5, bounce 0.
redirected mid-gesture (drag, swipe,          Bounce 0.1–0.3 only for physical, playful things; never more.
sheet, slider, carousel)?
Entering or leaving the screen?             → ease-out: cubic-bezier(0.32, 0.72, 0, 1), in and out.
                                              It covers most of the distance in the first
                                              frames, so it reads as an instant answer.
Staying on screen while it moves            → ease-in-out: cubic-bezier(0.77, 0, 0.175, 1).
or resizes?
Hover or color?                             → ease, 150ms.
Constant, where the motion is time itself   → linear.
(spinner, marquee, hold-to-confirm ring)?
ease-in                                     → never in product UI; the slow start reads as lag.
```

Use these two curves, never the `ease-out` and `ease-in-out` keywords, which are too gentle to read as a decision.

### How long?

| What | Duration |
| --- | --- |
| Hover, press, color | 100–150ms |
| Tooltip | 125ms; once one is open, its neighbors show at once |
| Dropdown, popover, select | 150–250ms |
| Modal, drawer, sheet, toast | 200–300ms |
| Moving or resizing in place (a progress fill, a reorder, an expander) | 200–300ms |
| Page transition, shared-element move, something flying to a new place | 300–400ms |
| Rare, choreographed moment | up to 500ms a move and 2.5s in all, with no stretch standing still |
| Holding on words to be read | 250ms per word, at least 1.5s; never counts as dead time |

Within a range, bigger elements and longer distances take the longer end. Exits are 20–30% shorter than their entrance and quieter: a fade with at most an 8–16px nudge toward where it's going, except a drawer or a swiped card, which leaves the way it came. If it feels slow, shorten it before touching the curve.

### Rules

- Animate `transform` and `opacity` (color and `stroke-dashoffset` are fine too), and keep blur under 20px. Never animate width, height, top, left or margin: collapse a removed row with FLIP (measure, then animate the transform), and open an expander with grid rows (`0fr` → `1fr`). An element that jumps a pixel at the start or end of a move gets `will-change: transform`, and nothing else does.
- Interactive state uses transitions or springs, which retarget mid-flight. Keyframes restart, so use them for one-shots.
- **Interruptible by default:** never lock input during motion, and start the next motion from where it is on screen. Check where it ends too: a reversal aims at what's selected now, and has no long tail. An action that can't physically undo (a tear, a takeoff) may run to its end, as long as it's short and says so.
- Clicks assist (snap, spring); drags are direct (no easing under the finger). If a level promises something follows the finger, plot the value against drag position: it should change across the whole travel, not jump at the end. At bounds, rubber-band: the first 12px of overshoot hold at the bound, then a pull `d` px further moves it `64 × d / (d + 150)` px, nearing 64px without reaching it, and it springs back on release.
- Enter popovers and menus at `scale(0.95)`, tooltips and modals at `scale(0.97)`, always from `opacity: 0`; never from `scale(0)`, because real objects always have a shape.
- Cap how fast a thrown object can spin when it carries words.
- Scale from the trigger: point `transform-origin` at it (Radix and Base UI hand you that point in a CSS variable). A modal has no trigger beside it, so it scales from its center. Paired elements (modal and overlay, drawer and backdrop) share duration and easing.
- Disable color transitions during theme swaps, so each part doesn't fade at its own speed.
- Nothing repaints when a value's effective state doesn't change, such as switching between two settings that resolve to the same look.
- **Numbers roll per digit, through a blur.** Only the changed digits roll, all rising when the value grows and falling when it shrinks, in fixed `tabular-nums` cells with no overflow clip (a hard edge cuts the blurred digit in half). Typed values, and counts that change with every keystroke, update at once. Each changed digit travels 0.6em over 340ms on `cubic-bezier(0.33, 1, 0.68, 1)`, the leaving one blurring to 0.1em and gone by 70% of the roll, the arriving one sharpening from 0.1em; a gained or lost digit rolls in from or out to empty while the other cells glide to their places over 220ms on the same curve. Under reduced motion the changed digits cross-fade in place over 150ms.
- **Short labels morph when their meaning changes:** letters both words share glide to their new places on a 0.25s spring with no bounce, the rest fade on a 0.35s one, and the container resizes on the 0.25s spring with them. Key each letter by itself and its occurrence (the second "l" stays the second "l"), so shared letters keep their identity. Why: people notice the control now does something else.
- **Fluid, never cut.** Inside one region, the element people touched becomes its counterpart in the next state (a shared `layoutId` or `view-transition-name`) on a 0.35s spring with no bounce. Its content moves with it instead of stretching, arriving through a 4px blur over 200ms from 100ms into the morph, and both states have real radii: 999px balloons into an oval mid-morph. Decide what becomes what before laying out the second state.
- **No hand-offs between elements mid-morph.** Swapping a pill for a separate element mid-slide twitches. One shape continuously becomes the next (a button's fill narrows to a dot, the dot draws the check).
- Blur where two states overlap: 2px on icons, 4px on text and content, about 0.1em on large figures.
- An icon that changes with state swaps in place, both icons in one cell: scale 0.3 → 1 through the 2px blur, on a 0.35s spring with no bounce. A morph between two icons interpolates real paths on a spring, and must land on a readable icon.
- Loading is worth watching or invisible: no bouncing dots or generic waves. Use a calm shimmer, timed steps, or optimistic state.
- Respect `prefers-reduced-motion`: same information, no movement. Fades and color changes stay (a roll or a morph becomes a cross-fade in place), loops stop on their best frame, nothing autoplays, and only an indicator of work in progress (a spinner, a progress bar) keeps moving, because a frozen one looks like a hang. In Motion, `<MotionConfig reducedMotion="user">` wraps the app, because its default is `"never"`.
- Don't play entrances on things already at rest at page load.

### Physical motion and choreography

Honor the metaphor: if it's paper, it doesn't fade and doesn't pass through things. Then layer:

- **Anticipation,** only before a rare launch (a throw, a flip, a send-off): move 5–10% of the travel the opposite way, or dip to `scale(0.95)`, over 80–120ms. Never before anything people do often, because the wind-up adds latency.
- **Arcs:** a move whose ends differ by more than 40px on both axes bows 10–20% of its length off the straight line, because nothing thrown travels straight. It scales to at most 1.3 at the peak while its shadow grows, so it rises off the page. One-axis moves stay straight.
- **Follow-through and overlapping action:** when a container stops, its non-text parts settle a beat later, on a softer spring (damping ratio 0.7–0.85) or 20–40ms behind, overshooting under 4% of the travel. Text never lags, and nothing used many times a day gets it.
- **Squash and stretch,** only on things that bounce, land or are flung: stretch along the travel in step with speed and squash on impact, with scaleX × scaleY near 1 (a thumb of 64px or less may reach 1.3 × 0.85; anything larger stays within 15%), settled within 250ms. Never on text, inputs or layout containers.
- **Clear before coming forward:** an object leaves its container before it scales past it.
- **Compound motion,** on ambient objects and rare moments only: a small loop on top of the main motion, a drift within ±10px and a 1–3% scale on sine waves out of step, paused off screen. Never on anything people read or aim at.
- **A target at all times:** the eye always has somewhere to go. Empty sky between two beats is a dead stretch; cut it or give it a destination.

Layer simple parts rather than one clever effect: a value mapped to a range and eased, a wave with a phase offset, a gradient + noise + mask ([simple parts](references/storyboard.md#simple-parts)).

### Sound and haptics

Add them only to rare or physical moments. Every sound has a visible cause on that same frame (multimodal feedback only works in sync). Nothing on resets or passive state changes, and no key clicks by default; soft, short and consistent beats clever.

Choose each sound from the product's own world by naming the real object that makes it: a travel app has a cabin's switch, chime and air; a pottery shop has paper and a ceramic tink. If it could be a game's pickup sound, replace it, because bright UI-kit tones make a premium screen feel like a toy.

## Verify frame by frame

Motion you haven't looked at frame by frame isn't verified: an eye on a running page misses the one-frame pops that make it feel off. The scripts in `<skill>/scripts` capture and count for you. Install them once with `npm install --prefix <skill>/scripts`.

1. **Capture on a virtual clock.** `node <skill>/scripts/web-frames.mjs <url or file.html> --motion 1200 --trigger click:<selector> --widths 390,1440` writes one PNG per frame at 60 fps and a contact sheet labelled in ms. Time is faked and stepped exactly, so every run gives the same frames, where a real-time recording drops and doubles them. Triggers are `load`, `click:`, `hover:`, `scroll:<y>` and `js:<code>`; `--clip x,y,w,h` zooms in, and `--reduced-motion` and `--scheme dark` cover the other paths. Without `--motion` it captures stills at every width. Every run writes `console.txt`, which must be empty.
2. **Plot before you read.** `node <skill>/scripts/frame-diff.mjs <frames folder>` plots how much each frame changes from the last. A pop, a flash or a swap is a red spike with still frames around it, and a dead stretch between two moves is shaded grey. Read the frames it names first, then the whole contact sheet. Hundreds of frames are too many to eyeball; the plot tells you where to look.
3. **Recordings** (the iOS Simulator, a device, anything ffmpeg reads): `<skill>/scripts/sim.sh start out.mp4`, do the interaction, `sim.sh stop out.mp4`, then `node <skill>/scripts/sheet.mjs out.mp4 sheet.png --auto --keep frames/` and `frame-diff.mjs frames/`.
4. **Measure, don't eyeball.** `node <skill>/scripts/edges.mjs <capture.png> --rows y0-y1 --scale 2` prints each element's edges and the gaps between them in points, for the alignment, hit area and spacing rows of the details table.
5. **Scrubbed controls:** drag each one slowly out and back and read every frame on the way back. A value going to zero must get there continuously: scale a feather, blur or stroke with the shape it belongs to, because at a fixed width it stays on screen as a soft dot until the shape pops off. When two layers hand over, close the inner one fully before fading the outer one.

Run one capture at a time, because screenshots time out on a busy machine. Check:

- [ ] **First frame:** the response starts at once. A simulated network wait, a press being held or a scripted hand reaching isn't a dead frame, but the wait still shows something happening.
- [ ] **Origin:** if something emanates from a trigger, measure it. The start point equals the trigger's center in screen space, including under any camera or scale transform. Print the numbers. Motion that reads in order, like a chart filling left to right, is exempt.
- [ ] **Last frame:** it settles with no pop, snap or re-layout.
- [ ] **No flash:** no frame shows a wrong state. Test every state pair, e.g. all six transitions among three themes, under both OS schemes, with pixel probes where the risk is real.
- [ ] **Readable:** hold words long enough to read before the camera or the next beat moves on.
- [ ] **No twitch:** no backward jump or element swap mid-move.
- [ ] **No collisions:** nothing overlaps or clips by accident.
- [ ] **Text survives:** where text passes through refraction or a transform, glyphs bend without shattering or fringing.
- [ ] **Reversal:** where it can be undone, interrupt it halfway. It returns smoothly, to the right place.
- [ ] **Numbers and labels:** step each number up, down, across a carry (99 → 100 → 99) and fast. Only the changed digits move, in the value's direction, and nothing beside them shifts. Morph each label both ways; its container's edge moves with the letters.
- [ ] **Same ending:** pointer, keyboard and reduced motion finish on the same state.
- [ ] **Empty submit and stopped states** say something in words.
- [ ] **Reduced motion,** keyboard path, and no console errors.

Then check at the final viewing size: the smallest important text is legible, and the change you're proud of is visible there. If it's only visible at full size, move the camera or redesign it.

Final read: what's the weakest thing on screen now? If fixing it would change the score, you aren't done. If it wouldn't, stop.
