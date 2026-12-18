# Process: exploring, tuning and reviewing

Contents: when to explore · variants · tuning numbers · playgrounds · review · fresh eyes · checks

## When to explore

```
Can the person describe the exact result?
├── Yes → build it.
└── No
    ├── Is it product UI with directions you can name (dense or calm, cards or a table)? → make variants (below).
    └── Is all they have a feeling ("warmer", "more alive")? → find out what makes that feeling, write it as 5–10
        rules they can keep or cut, then build.
```

Explore only while a decision is open. Once it's made, build that one thing. Why: options for a settled question are
wasted work.

## Variants

- Three by default, never more than five. Each is a direction someone could argue for shipping.
- Name each variant's axis before building (layout, density, personality, motion or interaction) and title it by
  direction ("Quiet", "Editorial", "Dense"), never Option A, B, C. Variants that differ only in accent colour or copy
  count as one.
- Every variant gets the full bar: the real fonts, tokens and components, the hardest real content, every state
  working. Why: a rough option loses for its execution, not its idea.
- If the thing already exists, it joins unchanged as variant 1, so the comparison is against what's real.
- Judge one at a time, at full size, in its real surroundings, with instant switching. Never thumbnails.
- Present a table (variant, axis, when it wins, what it costs) and let the person choose. Afterwards, write down the
  chosen values and what lost, then delete the exploration code.

## Tuning numbers

A value nobody chose (a duration, a curve, a blur, a radius, an offset, an amplitude) is an open decision. Put it on a
slider with a range wide enough to go wrong, show the current value so it can be copied, and add a speed switch
(1×, 0.5×, 0.25×) for anything that moves. Tune at real size, then hard-code the result. Why: a slider settles a value
faster than a conversation, and slow motion shows what full speed hides.

## Playgrounds

For anything with several states or modifiers, build one page that shows the live component with a control per state
and a switch per modifier ([states.md](states.md#build-a-playground)). Review there, not in static frames.

## Review

1. Read everything first, then go in this order: interaction and the floors (SKILL.md), states, layout stability,
   layout and alignment, hierarchy, style language, colour, type, layers, motion, waiting. Why: something broken
   outranks something unfinished.
2. Open with one line: **Blocked** (interaction or a floor is broken), **Approve with changes**, or **Ship it**.
3. Then one table, one row per issue, most serious first:

| Before | After | Why |
| --- | --- | --- |
| `border: 1px solid rgb(63 63 70)` on a card over a gradient | `box-shadow: 0 0 0 1px rgb(255 255 255 / .08)` | Solid grey goes muddy over colour (principle 5) |
| Each avatar at `opacity: .5`; overlaps show through | `opacity: .5` on the stack, avatars at 1 | Fade the group, not overlapping siblings (principle 9) |

Every row names the exact current value, the exact target and the principle. "Feels slow" isn't a finding; "500ms
ease-in-out → 250ms on the ease-out curve" is.

4. Group by weight if the list is long: blocking, should fix, nits.
5. If nothing is wrong, approve plainly. Never pad a review with invented nitpicks: they cost the review its
   credibility.

## Fresh eyes

By the end of a session you stop seeing your own work. Before handing over, look again as if a rival made it, or hand
the screenshots to someone who didn't build it, and ask: what's the weakest thing on screen?

## Checks

- [ ] Variants differ on a named axis, each built to the full bar, judged one at a time at full size.
- [ ] Every value nobody chose was tuned on a slider, then hard-coded.
- [ ] A review opens with its verdict and gives every finding the current value, the target and the principle.
