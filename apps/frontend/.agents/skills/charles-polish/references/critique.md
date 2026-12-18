# Critique

Contents: [how to look](#how-to-look) · [write each finding](#write-each-finding) · [rank and score](#rank-and-score) · [the critic](#the-critic)

One way of looking at a screen and saying what's wrong, used for the score in step 2, for a review, and by the critic in the Critique move.

## How to look

Look at the captures at the real viewing size (step 1). Where nothing can render, say so and read the code through each lens instead. Walk the lenses in this order, one at a time, so one kind of problem doesn't hide another:

1. **Context.** What this is, who uses it, and how they feel while they do: rushed, anxious, idle, at work. A medical form and a game need different care, and the same flourish is warmth in one and noise in the other.
2. **First look,** in one paragraph: what you notice first, and what feels off. Describe what is on screen, not what you expected to be there.
3. **Looks.** Does every color have a job? Count the type sizes and weights: do they rank? Are shadows crisp or muddy, and do strokes add structure or noise? Is the heaviest thing on screen the most important one? Does the spacing sit on one grid? Are the icons one family, one stroke, one optical size?
4. **Behavior.** Where does the eye land first, and is that the right place? Is complexity shown when it's needed, or all at once? Is the density right for the job: dense for a tool people work in all day, sparse for a first run? Do people know what happens next and how far along they are? Does every action get an answer, and finishing get a reward? What repeats something the screen already says?
5. **Consistency.** Are like actions handled alike everywhere? Does it follow the platform's conventions, and is each departure an improvement rather than an accident? Is what should be one component one component? Would you guess one person designed all of it?
6. **The person.** Name what they feel ("unsure", "in control"). Does the screen respect the state they're in, and where could it go out of its way for them?

Judge it against the best product in its category (a to-do app against Things, a dashboard against Stripe), on the three to five qualities that matter most for this one. People carry that bar in from the apps they already use, so falling below it reads as amateur even when nobody can say why.

## Write each finding

Write each finding as: severity (SKILL.md) · what's on screen · what it costs the person · the evidence (a frame, a number, or a file and line) · the fix and why.

- Count, name and measure. "The card titles mix three weights at one size" beats "the type feels busy", and "#a3a3a3 on #f7f7f8 is 2.4:1" beats "the label is faint".
- Every finding gets a fix, and every fix its reason; never "change X to Y" without the why.
- Write as a senior designer who respects the person who made it: direct and specific, never cruel. No "maybe" or "perhaps", no apologies and no praise padding; say what works only when you can say exactly what and why.

## Rank and score

- Sort by severity. Within a severity, wrong structure (the mental model, the flow, a missing state) comes before wrong behavior (how it answers and moves), which comes before wrong looks (color, type, spacing).
- Score with SKILL.md's anchors, and name the weakest thing in one sentence: the top finding, or, when nothing is broken, what most holds the score down.
- End with the three to five changes that matter most, one sentence each, biggest first.

## The critic

When you've looked too long to see it, hand the work to a fresh agent with no conversation history and no stake in it: the Agent tool in Claude Code, `spawn_agent` without forking in Codex. Give it only:

- the brief: what this is, who it's for, the platform and the feeling it should create
- the captures: stills at each size and theme, each motion's contact sheet and frame-diff plot, and your measurements
- this file and SKILL.md's score anchors

Ask for the score with one line of evidence, every finding in the form above, the weakest thing, and the one thing people would screenshot, or that there isn't one. Use a new critic for each pass, so an earlier score doesn't anchor the next. If you can't start another agent, critique the captures alone, as a rival seeing them for the first time.
