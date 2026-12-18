# Critique

Contents: [how to critique](#how-to-critique) · [the juries' criteria](#the-juries-criteria) · [the critic](#the-critic) · [one round](#one-round) · [how many rounds](#how-many-rounds)

How to look at the work, who scores it, against what, and how many rounds to run.

## How to critique

Use this method for every critique, yours or a critic's. Walk it in order and keep each lens separate, so one kind of
problem doesn't hide another.

1. **Context.** Say what this is, who it's for and what they feel while using it. A tax return and a podcast player
   need different care: the same detail can be kindness in one and noise in the other.
2. **First impression,** one paragraph, direct: what you notice first and what feels off. Describe what is on screen,
   not what you expected to see.
3. **Visual:** Does every color have a job, or is it decoration? How many type sizes and weights are there, and do
   they rank? Are shadows crisp or muddy, and do strokes add structure or noise? Do the heaviest things on screen
   match the most important ones? Is the spacing consistent and on one grid? Are the icons one family, one stroke
   weight, one optical size?
4. **Interface:** Is there one place the eye lands first? Is complexity revealed when it's needed, or all at once? Is
   the density right for the task (a dashboard can be dense; onboarding can't)? Does the person know what happens
   next and how far along they are? Does the interface answer and reward what they do? What repeats something the
   screen already says?
5. **Consistency:** Are like actions handled alike everywhere? Does it follow the platform's conventions, and is every
   departure an improvement rather than an accident? Is what should be one component one component? Would you guess
   one person designed every screen?
6. **The person:** Name what they feel ("rushed", "unsure", "in control"). What state are they likely in, and does the
   screen respect it? Where could it go out of its way for them?

Two questions sharpen every lens. How does the category's best app handle this? (A notes app is judged against
Apple Notes and Bear, a dashboard against Stripe and Linear, so falling below them feels amateur even when nobody can
say why.) And which three to five qualities matter most for this product? Judge it on those, not on everything.

**Write each problem in three parts: what's on screen → what it costs the person → the fix.** Count, name and
measure: "the card titles mix three weights at one size" beats "the type feels busy", and "the button label is 13px
under a 15px heading" beats "the button is weak". Every problem gets a direction, and never "change X to Y" without
the why.

**Rank by kind:** wrong structure (the mental model, the flow, what's missing) comes before wrong behavior (how it
responds and moves), which comes before wrong looks (color, type, spacing). A wrong mental model matters more than a
muddy shadow. End with the three to five changes that matter most, one sentence each, biggest first.

**Voice:** a senior designer talking to a junior designer they respect. Specific, decisive and factual first. No
"maybe", "perhaps" or "it could be argued"; no apologies; no praise padding (say what works only when you can say
exactly what and why); no jargon a designer wouldn't say out loud.

## The juries' criteria

**Websites**, the way Awwwards juries score them:

| Criterion | Weight | What the jury is asking |
|---|---|---|
| Design | 40% | Is the visual craft exceptional: type, color, layout, imagery, motion, and the consistency of all of it? |
| Usability | 30% | Is it fast, clear and easy to use on every device, with nothing broken, confusing or slow? |
| Creativity | 20% | Is there an idea here nobody has done this way, and does it surprise? |
| Content | 10% | Does every word, image and piece of media earn its place, and is it written well? |

Weighted score = 0.4 × Design + 0.3 × Usability + 0.2 × Creativity + 0.1 × Content.

**Apps**, by the Apple Design Award categories: Delight and Fun, Inclusivity, Innovation, Interaction, Social Impact, Visuals and Graphics. Pick the one or two categories the app should win in, and score those plus Interaction and Visuals and Graphics, which every app has to earn. The score is their average.

**Calibrate against real winners.** Before scoring, look up recent Awwwards Sites of the Day in a similar category (for apps, the latest Apple Design Award winners and finalists). Judge the work against those, not against average work.

This skill's scale, 1 to 10:

- **10:** Site of the Year or an Apple Design Award winner. People share it unprompted.
- **9:** Site of the Day, or an Apple Design Award finalist.
- **8:** an Honorable Mention. Polished, with a memorable moment or two.
- **7:** solid professional work that nobody will remember.
- **6 and below:** visible problems.

## The critic

Use a fresh agent with no conversation history and no stake in the work. In Claude Code, that's the Agent tool. In Codex, it's `spawn_agent` without forking the conversation. Give it only:

- the brief: what this is, who it's for, the platform, and the feeling it should create
- the captures: stills at each size and theme, contact sheets of the key motion, and the measurements
- this file

Use a new critic every round, so earlier scores don't anchor it. If you can't start another agent, critique it yourself from the captures alone, as if seeing it for the first time.

Prompt for the critic, filled in:

```
You're judging this for Awwwards Site of the Day [or: an Apple Design Award in <categories>].
Score harshly: solid professional work scores 7, and you've seen this year's winners.

Brief: <what it is, who it's for, platform, the feeling it should create>
Captures: <paths to stills, contact sheets, measurements>
Method, rubric and scale: <path to this file>

1. Score each criterion 1-10, with one line of evidence each, then the weighted score.
2. Walk the lenses in "How to critique" and list every problem as "what's on screen → what it costs the person →
   the fix", structure first, then behavior, then looks.
3. Name the single most wrong note.
4. Name the moments, if any, that would make a juror say "wow".
5. Say what it would take to win.
No praise padding.
```

## One round

1. The critic scores the work.
2. Fix in the order the problems rank: structure, then behavior, then looks. Change one thing at a time and look again after each, so you know what each change did.
3. Recapture and re-measure everything you changed, and everything that shares its components.
4. Log the round's scores and fixes in the design log.

## How many rounds

One, by default. Then stop and report what step 5 of SKILL.md lists, so the user can decide whether to go again.

Run more only when the user asks, and do what they asked:

- **A number of rounds** ("do three rounds"): run exactly that many, with a new critic each round.
- **A bar** ("keep going until it's a 9", "iterate until it's perfect"): keep going until a fresh critic's weighted score reaches it. If they don't name a number, the bar is 9 or more, with no criterion below 8.5. If three rounds in a row don't raise the score, stop and tell the user what's holding it back and what it would take.

Naming the award as the goal ("so it could win Site of the Day") isn't a request for more rounds; every job aims there.
