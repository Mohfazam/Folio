# Recipes

Contents: [the curves](#the-curves) · [exit timing in CSS](#exit-timing-in-css) · [modal](#modal) · [drawer and sheet](#drawer-and-sheet) · [popover and dropdown](#popover-and-dropdown) · [tooltip](#tooltip) · [toast](#toast) · [entrances](#entrances) · [exits](#exits) · [expanders](#expanders) · [icon swaps](#icon-swaps) · [async buttons](#async-buttons) · [press](#press) · [number roll](#number-roll) · [text morph](#text-morph) · [fluid morphs](#fluid-morphs) · [progress bar](#progress-bar) · [sliders](#sliders) · [carousels](#carousels) · [theme switch](#theme-switch)

Values for the usual components, following SKILL.md. Keep the numbers and write them in the project's stack. Under reduced motion each keeps only its opacity and colour changes (SKILL.md, Verify).

## The curves

```css
:root {
  --ease-out: cubic-bezier(0.32, 0.72, 0, 1);      /* entering and leaving */
  --ease-in-out: cubic-bezier(0.77, 0, 0.175, 1);  /* moving or resizing on screen */
}
```

There's no ease-in token on purpose: nothing in product UI uses one. In a Tailwind v4 project, read [curves](techniques.md#curves) before putting these in `@theme`.

## Exit timing in CSS

A transition runs with the timing declared on the state the element is heading to. So the open state carries the entrance's duration, and the closed (base) state carries the shorter exit. Every recipe below is written that way.

## Modal

220ms in, 160ms out, both on `--ease-out`: opacity 0 → 1 and scale 0.97 → 1 from its centre. Don't slide a modal in from off screen, grow it from nothing or bounce it: it interrupts people, so it arrives without fuss.

```css
.overlay, .modal {
  opacity: 0;
  pointer-events: none;
  transition-property: opacity, transform;
  transition-duration: 160ms;
  transition-timing-function: var(--ease-out);
}
.modal { transform: scale(0.97); }
.overlay[data-open], .modal[data-open] {
  opacity: 1;
  pointer-events: auto;
  transition-duration: 220ms;
}
.modal[data-open] { transform: none; }
```

Set `inert` on the modal while it's closed.

## Drawer and sheet

280ms in, 200ms out, on `--ease-out`, sliding all the way back to its edge, because where it goes is the point. The backdrop fades on the same timings, and the drawer's contents ride in with it as one piece. A sheet people drag runs on a spring, `{ type: "spring", duration: 0.5, bounce: 0 }`, so it carries on at the speed the finger let go. A quick flick closes it even when it has barely moved: past a release velocity (distance over time) of about 0.1px/ms, dismiss it whatever the distance.

```css
.drawer { transform: translateX(100%); transition: transform 200ms var(--ease-out); }
.drawer[data-open] { transform: translateX(0); transition-duration: 280ms; }
```

Set `inert` on the drawer while it's closed.

## Popover and dropdown

160ms in, 120ms out: a fade, a scale from 0.95 and a 4px drift, growing out of the trigger. Arrow keys move the highlight inside it with no transition.

```css
.dropdown {
  transform-origin: var(--transform-origin, var(--radix-dropdown-menu-content-transform-origin, top));
  opacity: 0;
  transform: translateY(-4px) scale(0.95);
  transition-property: opacity, transform;
  transition-duration: 120ms;
  transition-timing-function: var(--ease-out);
}
.dropdown[data-open] { opacity: 1; transform: none; transition-duration: 160ms; }
```

## Tooltip

125ms in, 90ms out: a fade and a scale from 0.97, from the trigger. While one is open, the next opens with no delay and no transition: Base UI marks that tooltip `data-instant`, and Radix gives it `data-state="instant-open"`. The open and close selectors below are Base UI's; with Radix, animate on `data-state`.

```css
.tooltip {
  transform-origin: var(--transform-origin);
  transition-property: opacity, transform;
  transition-duration: 125ms;
  transition-timing-function: var(--ease-out);
}
.tooltip[data-starting-style], .tooltip[data-ending-style] { opacity: 0; transform: scale(0.97); }
.tooltip[data-ending-style] { transition-duration: 90ms; }
.tooltip[data-instant], .tooltip[data-state="instant-open"] { transition: none; }
```

Without a library, put the delay on the open state only, so a closing tooltip never lingers, and keep one "warm" flag for the whole group. The group turns warm once a tooltip has shown and cools 300ms after the pointer leaves its triggers; while it's warm, tooltips skip the delay and the transition.

```css
.tooltip {
  opacity: 0;
  scale: 0.97;
  transition: opacity 90ms var(--ease-out), scale 90ms var(--ease-out);
}
.has-tip:hover .tooltip {
  opacity: 1;
  scale: 1;
  transition-duration: 125ms;
  transition-delay: 600ms; /* on the open state only */
}
.has-tip:focus-visible .tooltip { opacity: 1; scale: 1; transition: none; }
.tips-warm .tooltip,
.tips-warm .has-tip:hover .tooltip { transition: none; }
```

```js
let cooling;
group.addEventListener("transitionend", (event) => {
  if (event.target.classList.contains("tooltip")) group.classList.add("tips-warm");
});
group.addEventListener("pointerover", () => clearTimeout(cooling));
group.addEventListener("pointerout", () => {
  cooling = setTimeout(() => group.classList.remove("tips-warm"), 300);
});
```

Gate the hover rule with `@media (hover: hover) and (pointer: fine)`, as SKILL.md says.

## Toast

240ms in, 170ms out, rising 16px from its screen edge with a fade, and leaving the same way. When toasts stack, the older ones move with `transform` on `--ease-in-out`, never by reflowing. Swiping one away uses a spring. A toast with an action (Undo, Retry) stays at least 5s, and its timer pauses while the pointer is over it or the tab is hidden.

```css
.toast {
  opacity: 0;
  transform: translateY(16px);
  transition-property: opacity, transform;
  transition-duration: 170ms;
  transition-timing-function: var(--ease-out);
}
.toast[data-open] { opacity: 1; transform: none; transition-duration: 240ms; }
```

## Entrances

Only for content that arrives on its own, never inside a container that's already moving. Don't move one wrapper; animate its pieces. A section's heading, copy and actions start 90ms apart, a hero headline goes word by word 80ms apart, and copies of one element start 40–70ms apart, the first 6 only. The softest entrance pairs a fade with an 8px rise and a 2px blur that clears.

```tsx
// Motion
const group = { shown: { transition: { staggerChildren: 0.09 } } };
const part = {
  hidden: { opacity: 0, y: 8, filter: "blur(2px)" },
  shown: { opacity: 1, y: 0, filter: "blur(0px)", transition: { duration: 0.35, ease: [0.32, 0.72, 0, 1] } },
};

<motion.section variants={group} initial="hidden" animate="shown">
  {pieces.map((p) => <motion.div key={p.id} variants={part}>{p.content}</motion.div>)}
</motion.section>
```

```css
/* CSS: give each piece its place in line, style="--order: 0", 1, 2… */
@keyframes arrive { from { opacity: 0; translate: 0 8px; filter: blur(2px); } }
.arriving > * {
  animation: arrive 350ms var(--ease-out) both;
  animation-delay: calc(var(--order, 0) * 90ms);
}
```

## Exits

A fade with a nudge of about 8px toward where it's going, plus a 2px blur if it looks abrupt, in about 150ms on `--ease-out`. When the leaving item has siblings (a list row, a toast in a stack, a tag), wrap them in `AnimatePresence mode="popLayout"`, so the rest close the gap with transforms while it leaves.

```tsx
<motion.li exit={{ opacity: 0, y: -8, filter: "blur(2px)", transition: { duration: 0.15, ease: [0.32, 0.72, 0, 1] } }} />
```

## Expanders

The one layout animation allowed: a one-cell grid whose row goes from `0fr` to `1fr`, which animates the content's real height without measuring it. Only the expanding element does this. It resizes in place, so it runs on `--ease-in-out`, 250ms open and 190ms closed.

```css
.expander { display: grid; grid-template-rows: 0fr; transition: grid-template-rows 190ms var(--ease-in-out); }
.expander[data-open] { grid-template-rows: 1fr; transition-duration: 250ms; }
.expander > .inner { min-height: 0; overflow: hidden; }
```

Set `inert` on `.inner` while it's closed.

## Icon swaps

An icon that changes with state (play and pause, copy and check, like and liked) cross-fades into the next one, never a hard toggle:

- Scale 0.3 → 1. The old icon shrinks far as the new one grows, so one reads as becoming the other; a small change (0.8 or 0.9) looks like a flicker.
- Opacity 0 → 1, with the scale.
- Blur 2px → 0.
- A spring with no bounce, `{ type: "spring", duration: 0.35, bounce: 0 }`, because an icon isn't a toy.

```tsx
const swap = {
  away: { opacity: 0, scale: 0.3, filter: "blur(2px)" },
  here: { opacity: 1, scale: 1, filter: "blur(0px)" },
};

<AnimatePresence mode="popLayout" initial={false}>
  <motion.span key={done ? "check" : "copy"} variants={swap} initial="away" animate="here" exit="away"
    transition={{ type: "spring", duration: 0.35, bounce: 0 }}>
    {done ? <Check /> : <Copy />}
  </motion.span>
</AnimatePresence>
```

Without Motion, keep both icons in one grid cell and toggle a class on the button. Nothing unmounts, so the swap back animates too, and the cell never changes size:

```css
.swap { display: inline-grid; }
.swap > svg {
  grid-area: 1 / 1;
  transition-property: opacity, scale, filter;
  transition-duration: 250ms;
  transition-timing-function: var(--ease-out);
}
.swap > .next, .swap.done > .current { opacity: 0; scale: 0.3; filter: blur(2px); }
.swap.done > .next { opacity: 1; scale: 1; filter: none; }
```

Worth it on state toggles, actions that appear on hover, contextual toolbars and loading-to-done states; not on navigation icons that never change, or on text.

## Async buttons

States: idle → pending → success or error, plus retry and reset. Design the change between each pair, and build a dev-only page that shows every state, with a switch that forces the failure, so the error gets designed too.

- The button disables on press and keeps its size: the label, the spinner and the check share one grid cell, so a swap never changes its width.
- Each swap cross-fades both layers at once in 150ms, the leaving one shrinking to 0.9 as it fades and the arriving one growing from 0.9.
- Success swaps to the check. An error swaps back to the label and puts the message beside the button.
- Hide the inactive layers from screen readers (`aria-hidden`) and announce the result in an `aria-live` region.

```css
.async-button { display: inline-grid; }
.async-button > * {
  grid-area: 1 / 1;
  place-self: center;
  opacity: 0;
  scale: 0.9;
  transition: opacity 150ms var(--ease-out), scale 150ms var(--ease-out);
}
.async-button[data-state="idle"] > .label,
.async-button[data-state="pending"] > .spinner,
.async-button[data-state="success"] > .check { opacity: 1; scale: 1; }
```

```js
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// The spinner appears only after 300ms, and once it appears it stays at least 500ms.
async function submit(button, action) {
  button.disabled = true;
  let spinnerSince = 0;
  const showSpinner = setTimeout(() => {
    button.dataset.state = "pending";
    spinnerSince = performance.now();
  }, 300);
  const settle = async () => {
    clearTimeout(showSpinner);
    if (spinnerSince) await sleep(Math.max(0, 500 - (performance.now() - spinnerSince)));
  };
  try {
    await action();
    await settle();
    button.dataset.state = "success";
  } catch (error) {
    await settle();
    button.dataset.state = "idle"; // and show the message beside the button
    throw error;
  } finally {
    button.disabled = false;
  }
}
```

## Press

The press rule from SKILL.md, with the opt-out built into the button:

```css
.button { transition: scale 150ms var(--ease-out); }
.button:active:not(:disabled, [data-dense]) { scale: 0.97; }
```

```tsx
// dense: toolbars and editor chrome, pressed all day, skip the scale
function Button({ dense = false, className, ...props }) {
  return <button data-dense={dense || undefined} className={cn("button", className)} {...props} />;
}
```

## Number roll

A per-digit blur roll. Build it in this order, because each step fixes what the one before leaves:

1. **Cells.** One cell per character, counted from the right, so ones always replace ones. Digits in `tabular-nums`, so a changing digit never moves its neighbors.
2. **Roll the changed cells only.** A cell whose character is the same holds still.
3. **Direction from the value.** Bigger: every changed character rises (the old one leaves upward, the new one comes up from below). Smaller: they fall.
4. **Travel and blur.** Each travels 0.6em over 340ms on `cubic-bezier(0.33, 1, 0.68, 1)`. The leaving one blurs 0 → 0.1em and is fully transparent at 70% of the roll; the arriving one goes from 0.1em blur and opacity 0 to sharp and opaque.
5. **Gaining or losing a digit.** The cell rolls in from empty, or out to empty, and the other cells glide to their new places over 220ms on the same curve as the number re-centers.
6. **No clip, no queue.** No `overflow: hidden` on the cells or the line: a hard edge cuts the blurred digit in half and turns the roll into a slot window. A new change starts at once, and digits still leaving keep leaving.
7. **Reduced motion:** the changed characters cross-fade in place over 150ms, with no travel, blur or glide.
8. **A number tied to a slider** rolls a step each time the thumb crosses one.
9. **Screen readers get the final value once:** the cells are `aria-hidden`, and the visually hidden copy of the value sits in an `aria-live="polite"` region when the change matters to them.

```tsx
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useEffect, useRef } from "react";

const EASE = [0.33, 1, 0.68, 1]; // ease-out cubic
const ROLL = { duration: 0.34, ease: EASE };
const GLIDE = { duration: 0.22, ease: EASE };

const roll = {
  enter: (dir) => ({ y: `${0.6 * dir}em`, opacity: 0, filter: "blur(0.1em)" }),
  center: { y: "0em", opacity: 1, filter: "blur(0em)" },
  leave: (dir) => ({
    y: `${-0.6 * dir}em`,
    opacity: 0,
    filter: "blur(0.1em)",
    // Gone at 70% of the roll, so the two digits never read as one smudge.
    transition: { ...ROLL, opacity: { duration: 0.34 * 0.7, ease: EASE } },
  }),
};
const fade = { enter: { opacity: 0 }, center: { opacity: 1 }, leave: { opacity: 0 } };

/** `slots`: the most characters it will show, separators included ("12,345" is 6). */
export function RollingNumber({ value, slots = 6, format = (n) => n.toLocaleString("en-US") }) {
  const reduce = useReducedMotion();
  const last = useRef(value);
  const dir = value >= last.current ? 1 : -1; // the value decides the direction, never the digit
  useEffect(() => {
    last.current = value;
  }, [value]);
  const text = format(value);
  // One cell per slot, counted from the right, so ones always replace ones.
  const cells = Array.from({ length: slots }, (_, k) => text.charAt(text.length - slots + k));

  return (
    <span className="rolling-number">
      <span className="sr-only">{text}</span>
      <span aria-hidden="true">
        {cells.map((ch, k) => (
          <motion.span key={k} className="cell" layout={reduce ? false : "position"} transition={GLIDE}>
            <AnimatePresence mode="popLayout" initial={false} custom={dir}>
              <motion.span
                key={ch}
                className="glyph"
                custom={dir}
                variants={reduce ? fade : roll}
                initial="enter"
                animate="center"
                exit="leave"
                transition={reduce ? { duration: 0.15 } : ROLL}
              >
                {ch}
              </motion.span>
            </AnimatePresence>
          </motion.span>
        ))}
      </span>
    </span>
  );
}
```

```css
.rolling-number { font-variant-numeric: tabular-nums; white-space: nowrap; }
.rolling-number .cell { position: relative; display: inline-block; } /* popLayout places the leaving glyph in its cell */
.rolling-number .glyph { display: inline-block; }
```

`sr-only` is the usual visually hidden class (1px, `clip-path: inset(50%)`, `overflow: hidden`, absolute). Without Motion, keep the same cells and use WAAPI: on a change, make the old glyph `position: absolute` and animate it with `[{ transform: "none", opacity: 1, filter: "blur(0px)" }, { opacity: 0, offset: 0.7 }, { transform: "translateY(-0.6em)", opacity: 0, filter: "blur(0.1em)" }]` (flip the sign when the value falls), remove it on `finish`, append the new glyph and animate it in from `translateY(0.6em)`, then FLIP the cells: measure their left edges before and after the change and translate each from the difference to 0 over 220ms.

## Text morph

A short label that changes in place morphs letter by letter:

- **Keys.** Key each letter by itself and which occurrence of it this is, so the letters both words share keep their identity. "Follow" → "Following" keeps F, o, l, l, o and w and fades in i, n and g. Keys are case-sensitive.
- **Motion.** Kept letters glide to their new places on a spring of 0.25s with no bounce, and new and leaving letters fade on a 0.35s spring with no bounce. `AnimatePresence mode="popLayout"` takes leaving letters out of the flow at once, and `initial={false}` keeps the first render still.
- **The container moves with them.** The button or pill around the label gets `layout` with the same 0.25s spring and its `borderRadius` in `style`, so its edge travels with the letters instead of jumping to the new width on the first frame.
- **Reduced motion:** no `layout`, so letters cross-fade in place.

```tsx
import { AnimatePresence, motion, useReducedMotion } from "motion/react";

const MOVE = { type: "spring", duration: 0.25, bounce: 0 };
const FADE = { type: "spring", duration: 0.35, bounce: 0 };

// Each letter is keyed by itself and which occurrence it is, so "Follow" → "Following"
// keeps F, o, l, l, o, w (the second "l" stays the second "l") and fades in i, n, g.
function lettersOf(text) {
  const seen = {};
  return [...text].map((ch) => {
    seen[ch] = (seen[ch] ?? -1) + 1;
    return { ch: ch === " " ? " " : ch, key: `${ch}${seen[ch]}` };
  });
}

export function MorphText({ children }) {
  const reduce = useReducedMotion();
  return (
    <span className="morph-text">
      <span className="sr-only">{children}</span>
      <span aria-hidden="true">
        <AnimatePresence mode="popLayout" initial={false}>
          {lettersOf(children).map(({ ch, key }) => (
            <motion.span
              key={key}
              layout={reduce ? false : "position"}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ ...MOVE, opacity: FADE }}
              style={{ display: "inline-block" }}
            >
              {ch}
            </motion.span>
          ))}
        </AnimatePresence>
      </span>
    </span>
  );
}

// The pill grows with its letters. Its radius is half its 48px height.
<motion.button layout transition={MOVE} style={{ borderRadius: 24 }} onClick={toggle}>
  <MorphText>{following ? "Following" : "Follow"}</MorphText>
</motion.button>
```

Give `.morph-text` `white-space: nowrap`. Without Motion, FLIP the letters: before the change, measure each keyed letter's left edge; after it, translate each kept letter from its old place to 0, fade new letters in, and pin each leaving letter with `position: absolute` where it was while it fades out.

## Fluid morphs

An element that becomes its counterpart in the next state (SKILL.md, Fluid interface): a button that opens into a panel, a card that opens into its detail, a highlight that moves to the next tab.

- **One shared element.** Both states carry the same `layoutId`, and Motion morphs position and size between them on a spring of 0.35s with no bounce. Wrap the two in `AnimatePresence mode="popLayout" initial={false}`, so the old state leaves the flow at once instead of pushing the new one aside.
- **Real radii on both states,** set in `style` so Motion keeps corners round while it scales: a pill's radius is half its height, never 999px. Why: Motion animates the number, and 999 → 16 balloons the shape into an oval halfway through.
- **Content never stretches.** Everything inside the morphing shape gets `layout="position"` (or its own `layoutId`), so it moves with the shape instead of scaling with it. It arrives through opacity and a 4px blur over 200ms, starting 100ms into the morph, and leaves in 100ms.
- **Shared text keeps its width.** A label in both states shares its own `layoutId`, and keeps its natural width in the new layout (`justify-self: start` in a grid), or the grid stretches its box and the text squashes and stretches on the way.

```tsx
import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";

const MORPH = { type: "spring", duration: 0.35, bounce: 0 };
const SHOW = { duration: 0.2, delay: 0.1 }; // content arrives once the shape is mostly open

// Content inside the morphing shape: it moves with the shape, never stretches with it,
// and fades through a blur.
const content = {
  layout: "position",
  initial: { opacity: 0, filter: "blur(4px)" },
  animate: { opacity: 1, filter: "blur(0px)" },
  exit: { opacity: 0, filter: "blur(4px)", transition: { duration: 0.1 } },
  transition: { layout: MORPH, opacity: SHOW, filter: SHOW },
};

export function NoteButton() {
  const [open, setOpen] = useState(false);
  return (
    <AnimatePresence mode="popLayout" initial={false}>
      {open ? (
        <motion.form
          key="panel"
          layoutId="note"
          className="note-panel"
          style={{ borderRadius: 16 }}
          transition={MORPH}
          onSubmit={(e) => {
            e.preventDefault();
            setOpen(false);
          }}
        >
          <motion.span layoutId="note-label" className="note-label" transition={MORPH}>
            Add note
          </motion.span>
          <motion.textarea {...content} autoFocus />
          <motion.button {...content} type="submit">
            Save
          </motion.button>
        </motion.form>
      ) : (
        <motion.button
          key="button"
          layoutId="note"
          className="note-button"
          style={{ borderRadius: 20 }} // half its 40px height: a real radius, never 999
          transition={MORPH}
          onClick={() => setOpen(true)}
        >
          <motion.span layoutId="note-label" className="note-label" transition={MORPH}>
            Add note
          </motion.span>
        </motion.button>
      )}
    </AnimatePresence>
  );
}
```

Without Motion, the View Transitions API does the same: give both states one `view-transition-name`, change the state inside `document.startViewTransition()` (in React, inside `flushSync`), and time `::view-transition-group(<name>)` to 350ms on the ease-in-out curve.

## Progress bar

A step progress bar grows from its last value, never from 0: `transform: scaleX(value)` with `transform-origin: left` (never `width`), on `--ease-in-out` over 300ms. It never moves backward while a task runs, and once people have done something, it never reads 0%.

## Sliders

- The whole track is the target. The label and the value sit inside it, the value in `tabular-nums` or a monospace face so its digits hold still.
- The thumb shows on hover or drag by growing out along its x axis, not by fading. When it crosses the label or the value, they fade and shrink aside, then spring back once it has passed.
- Hover or drag raises the track's brightness a little. Ticks every 10% show only on hover.
- Past 0 or 100%, after a small dead zone, the whole control stretches toward the pull with diminishing returns, and springs back on release ([rubber banding](techniques.md#rubber-banding)).
- A fast jump stretches the thumb along its travel ([squash and stretch](../SKILL.md#squash-and-stretch)).
- Holding the value for about 800ms turns it into a field for an exact number.
- Keyboard: `role="slider"` with `aria-valuenow`, `aria-valuemin` and `aria-valuemax`. Arrows move one step, Shift with an arrow or Page Up and Page Down move 10%, Home and End go to the ends. Reduced motion drops the spring and the stretch.

## Carousels

- On release, a spring carries the drag's velocity to the nearest item.
- Items fade with distance from the centre through their wrapper, never child by child ([cross-fades and groups](techniques.md#cross-fades-and-groups)).

## Theme switch

Switch transitions off for the frame the theme changes, then back on, so every colour lands at once instead of each fading at its own speed:

```css
.theme-changing,
.theme-changing *,
.theme-changing *::before,
.theme-changing *::after { transition: none !important; }
```

```js
const root = document.documentElement;
root.classList.add("theme-changing");
setTheme(next);
// Keep transitions off until the new colours have painted once, then turn them back on.
requestAnimationFrame(() => requestAnimationFrame(() => root.classList.remove("theme-changing")));
```
