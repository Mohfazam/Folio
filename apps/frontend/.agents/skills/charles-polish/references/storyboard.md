# Storyboards and live tuning

Contents: [write the storyboard](#write-the-storyboard) · [drive it from the storyboard](#drive-it-from-the-storyboard) · [tune it live, then bake it](#tune-it-live-then-bake-it) · [simple parts](#simple-parts)

Motion with three or more stages is written so anyone can read it without the code, then tuned by feel on live controls.

## Write the storyboard

Write it before the animation code, top to bottom in time order:

1. **Stages.** One line for each thing that changes: what moves, and from what to what ("receipt rises 16px and fades in", "rows rise 8px, 70ms apart"). A change that can't animate (a z-index swap, one element replacing another, a sound, focus moving) is a stage too.
2. **Timings,** in ms after the trigger (the tap, the mount, the scroll into view), never after the stage before, so moving one stage never shifts the rest. Each move stays inside its band in SKILL.md's How long? table, and nothing stands still between beats. Motions that follow from one another chain: each starts as the one before lands, so one thing leads at a time. Distinct pieces of one section (a heading, its copy, its actions) start 80–100ms apart, and copies of one element (rows, cards) 40–70ms apart, the longer gap when there are only 3 or 4, with only the first 6 offset. Content riding on a container that's still moving arrives with it, in one piece.
3. **Named values.** The start times go in one object, `AT`, in time order. Every other value goes in one object per element, named in capitals after it (`RECEIPT`, `NEXT`): its start and end states, distances, stagger gap and spring. Repeated items are an array in that object, rendered with a loop.

```tsx
/* Timeline, ms after the order is placed
 *    0  button's fill narrows to a dot
 *  250  dot draws the check
 *  450  receipt rises 16px and fades in
 *  540  next-step rows rise 8px, 70ms apart
 */
const AT = { dot: 0, check: 250, receipt: 450, next: 540 };

const DOT = { size: 40, spring: { type: "spring", duration: 0.25, bounce: 0 } }; // px across
const CHECK = { draw: 0.2 }; // seconds to draw the stroke
const RECEIPT = {
  from: { opacity: 0, y: 16 },
  to: { opacity: 1, y: 0 },
  spring: { type: "spring", duration: 0.5, bounce: 0 },
};
const NEXT = {
  rise: 8,
  gap: 0.07, // seconds between rows
  spring: { type: "spring", duration: 0.4, bounce: 0 },
  items: ["Track the order", "Change the address", "Contact the shop"],
};
```

- The comment and `AT` always match: change one, change the other in the same edit.
- The markup holds no bare numbers. It reads every value from its element's object.
- Springs are written as duration and bounce, starting at 0.5s with no bounce: shorter for small pieces, longer for big surfaces. Keep stiffness and damping only where the code already uses them.

## Drive it from the storyboard

One `step` number drives every element. Timers read only `AT`, each one advances `step`, and all of them are cleared on unmount and before a replay. Each element compares with `>=`, so stages add up and a later stage never undoes an earlier one.

```tsx
const [step, setStep] = useState(0);
useEffect(() => {
  setStep(0);
  const timers = Object.values(AT).map((ms, i) => setTimeout(() => setStep(i + 1), ms));
  return () => timers.forEach(clearTimeout);
}, [replay]); // bump replay to play it again while tuning

// The receipt is stage 3, so it reads step >= 3.
<motion.div initial={RECEIPT.from} animate={step >= 3 ? RECEIPT.to : RECEIPT.from} transition={RECEIPT.spring} />
```

Without React, each timer adds a class named after its stage to the root (`.at-receipt`), so stages add up the same way, and CSS transitions read them (`.at-receipt .receipt { … }`). If people can interrupt the sequence, clear the timers and set `step` back (or remove the classes): every element runs on a transition or a spring, so each turns around from where it is.

Place each change that can't animate by its frames: capture around it (Verify frame by frame, in SKILL.md) and move its time until it lands on a frame where nothing shows it. Too early or too late, a z-index swap shows as a jump.

## Tune it live, then bake it

Feel can't be judged from code. While tuning:

1. Put every value that matters on a live control: each `AT` entry, each distance and scale, each spring's duration and bounce. Add a replay button.
2. Replay at full speed, and push each control to both ends of its range before settling, because the right value is easier to find from both sides.
3. Capture frames (Verify frame by frame, in SKILL.md) to read the in-between ones, which the eye misses at full speed.
4. Write the chosen values back into `AT` and the element objects, update the comment, and delete the panel and everything only it used. It never ships.

Use a control panel the project already has. Otherwise build a small fixed panel in development only: one range input per value, writing straight into its constant and replaying on every change. It adds no dependency.

## Simple parts

Layer simple parts rather than one clever effect. Most effects are a few of these:

- **A value mapped to another.** Turn the input into a fraction from 0 to 1, clamp it, ease it, then map it onto the output: `out = a + (b − a) × ease(clamp((v − v0) / (v1 − v0), 0, 1))`. Clamp the fraction, not the output. A collapsing header maps 0–128px of scroll to its title's scale, 1 → 0.5. Write one wherever you'd write an if/else ladder that changes a visual across a range.
- **A wave with a phase offset,** for anything ambient: `Math.sin(2 * Math.PI * (rate * seconds + offset))` swings from −1 to 1 with no seam, where a keyframe loop shows one as it turns around. Give each item in a row the same wave with its own offset (index × 0.08 of a cycle) instead of a delay, so the row moves as one thing, and run drift and scale on waves out of step.
- **A gradient, noise and a mask,** for light and material: the gradient sets the light, a faint noise layer breaks its banding into grain, and the mask shapes or fades the edge. Each layer stays cheap and tunable on its own.
