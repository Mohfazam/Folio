# States and waiting

Contents: map the states · build a playground · what every state needs · hide the wait · optimistic writes · optimistic reads · loading thresholds · forms · checks

## Map the states

Before drawing a component that changes, write down every state it can be in, the events that move it between them,
and the conditions that cut across several states at once.

```
idle ──SUBMIT──▶ submitting ──RESOLVE──▶ success ──RESET──▶ idle
                     │
                     └──REJECT──▶ error ──RETRY──▶ submitting
                                    └──RESET──▶ idle
```

Why: the obvious one or two states are never all of them, and every state nobody drew ships as a default. The map is
also where you decide how each transition moves.

Separate **states** from **modifiers**. A payment card has states (paid up, current, due soon, overdue, paid, failed)
and modifiers that apply across them (autopay on, card locked). Each modifier changes one part of every state: autopay
adds a line and turns "Pay" into "Manage autopay"; a lock replaces the action with a disabled "Card locked" and keeps
the information. Drawn one by one, three modifiers over six states are 48 mockups; as a machine they are 6 states
plus 3 rules.

## Build a playground

Build the component once, with a control for each state and a switch for each modifier, and review every
combination there instead of in static frames. Why: it catches the combinations a drawing tool hides (overdue and
locked at once), it shows the transitions, and it is close to what ships.

## What every state needs

- **Working:** answers the press at once, blocks a second submit, and keeps the control's size: reserve the width in
  the layout (a grid column or slot sized to the longest label, measured in the real font), not with a guessed
  `min-width` on the button, so nothing shifts and the focus ring still fits the button.
- **Success:** says what happened and what comes next. A colour flash alone isn't a message.
- **Error:** says what failed and how to fix it, and keeps everything the person typed; a retry is one tap. A form's
  or a blocking action's error sits beside the thing that failed. A background save that fails puts things back in
  place and says so in a toast with Retry, because its control may be off screen by then.
- **Empty:** names what will appear here and offers the one action that adds it, at the size of the filled state.
- **Buttons name their outcome** in the person's words ("Renew 4 books"), never "Submit" or "OK". Why: the label is
  the last thing read before the press.
- **Urgency escalates in words and weight, not only colour:** "Pay" → "Pay now"; "Due Aug 9" → "in 2 days" →
  "Past due".

## Hide the wait

The best loading state is one nobody sees. For work you can't avoid (indexing, uploading, first-run setup), start it
as early as possible and run it behind something worth the person's attention: an onboarding moment, a preview, a
step they have to read anyway. Time it so the work is usually done before they reach the end. A spinner over a frozen
screen is the last resort.

## Optimistic writes

```
Will the action almost always succeed, and can a failure be put back quietly?
├── Yes (like, follow, toggle, reorder, rename, mark read, save a draft)
│     → show the result at once and save in the background. On failure, revert and say so in a toast with Retry.
│       In a flow, let them move to the next step while the save finishes; a failure later shows a toast with
│       Retry and keeps their place.
└── No (payments, sending to others, anything irreversible or whose result decides the next screen)
      → show working, block a second submit, and wait for the answer.
```

Irreversible means it can't be put back if the server says no: money moved, a message sent, data deleted with no
undo. A renewal, a like or a setting can be reverted on failure, so it is optimistic.

A delete, archive or send can still leave the screen at once if it offers Undo in a toast for at least 5 seconds and
only sends when that window closes.

## Optimistic reads

Don't make the interface wait for the server to know what it already showed last time. Cache what the person saw
(read and bookmarked marks, preferences, the last list) and render it on the first frame, then reconcile silently.
Why: without a cache the default state flashes first and then flips, which reads as broken.

## Loading thresholds

Respond to the press at once. Show a spinner only after 300ms, and then for at least 500ms so it doesn't flicker.
Past 1 second, show a skeleton the size and shape of the result, so nothing jumps when it arrives. Indicators show
work, never decoration: no bouncing dots.

## Forms

- Labels above fields, every field with a real label; `autocomplete` and the right input type on each.
- Enter submits a single-field form; a multi-line field submits with Cmd/Ctrl+Enter.
- Validate when someone leaves a field or submits, never on every keystroke while they are still typing. Once a field
  has shown an error, recheck it on every change, so the error clears the moment it's fixed.
- Each error sits under its field, tied to it with `aria-describedby`. After a failed submit, focus the first invalid
  field and keep everything they typed.
- Disable a submit only while it is working, with a label that says so ("Saving…") at a fixed width; never disable it
  to hide what's missing: let them press it and show what to fix.

## Checks

- [ ] Every state and modifier is listed, and each has a designed look and its own words.
- [ ] A playground (or a test page) shows every combination.
- [ ] Nothing waits on the network that could be optimistic, and nothing irreversible is optimistic.
- [ ] The first frame shows the last known state, never a default that flips.
- [ ] Loading follows the thresholds, and nothing shifts when the result arrives.
