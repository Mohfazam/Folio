# charles-ux-animation

![An add-to-bag moment made with it: the button presses, a copy of the shoe arcs into the bag and the count lands](examples/add-to-bag.webp)

A comprehensive skill for applying animation best practices: your agent walks it whenever it builds or reviews an
interaction, so your app moves and responds the way the best ones do.

```bash
npx skills add LemonFace0309/charles-skills --skill charles-ux-animation
```

Add `-g` to install it for every project, or copy this folder into `~/.claude/skills/` (Claude Code) or
`~/.agents/skills/` (Codex).

## What it does

- Asks whether something should move at all, and makes every tap answer at once
- Picks how it moves: easing, duration, origin, stagger, arcs and springs
- Checks that people can find, hit and choose what you built, and get to the end of the task
- Scrubs each animation slowly, interrupts it halfway and turns motion off before it calls it done

## Try it

```text
/charles-ux-animation the add-to-cart flow
/charles-ux-animation review the motion in the onboarding screens
```

## Pairs with

[charles-polish](../charles-polish/) for the last pass on the details, checked frame by frame, and
[charles-unslop](../charles-unslop/) if the screen still looks AI-made.

## Credits

My own ideas, plus what I learned from these, all rewritten in my own words:

- **Emil Kowalski** ([@emilkowalski](https://x.com/emilkowalski)): his course [animations.dev](https://animations.dev),
  above all [Practical Animation Tips](https://animations.dev/learn/animation-theory/practical-animation-tips) and
  [Good vs Great animations](https://animations.dev/learn/good-vs-great-animations/the-big-little-details), and the
  animation skill from [aiforui.dev](https://aiforui.dev). Most of the practical rules come from him: when to animate,
  easing, timing, springs, exits, frequency of use, reduced motion, the text morph, blur between two states and most
  of the recipes.
- **Josh Puckett** ([@joshpuckett](https://x.com/joshpuckett)): his course
  [Interface Craft](https://www.interfacecraft.dev): stagger, swapping in place, arcs with scale and shadow mid-air,
  interruptible transitions, storyboards, live tuning, rubber banding, the stretching slider thumb and the per-digit
  number roll.
- **Disney's 12 principles of animation**, from *The Illusion of Life* by Frank Thomas and Ollie Johnston, as Raphael
  Salaja collects them with six principles of UX on [userinterface.wiki](https://www.userinterface.wiki).
- **Jon Yablonski's [Laws of UX](https://lawsofux.com)** for the laws of UX. Jakob's law and progressive disclosure
  are Jakob Nielsen's.

Both courses are paid, so I took the ideas only and copied nothing. I talk through a lot of this in my reels on
[Instagram](https://www.instagram.com/charles.unemployed/).
