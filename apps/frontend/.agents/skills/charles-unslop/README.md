# charles-unslop

![A made-up sleeper-train site, before and after. On top, what AI gives you: a purple glow, a sparkle pill, "Travel Smarter. Sleep Better." in gradient text and emoji feature cards. Below, with charles-unslop, then charles-polish: a night-blue page that says "Sleeper trains across Europe, booked down to the bunk" beside tonight's trains from Paris, over a photo of a sleeper car at a night platform with one compartment open, where you pick your bunk by its number](examples/sleeper-trains.jpg)

Turns a screen that looks AI-made into one with its own point of view.

```bash
npx skills add LemonFace0309/charles-skills --skill charles-unslop
```

Add `-g` to install it for every project, or copy this folder into `~/.claude/skills/` (Claude Code) or
`~/.agents/skills/` (Codex).

## What it does

- Lists every tell on the screen: glows, gradient text, sparkle pills, emoji icons, slogan headlines, made-up proof
- Writes a direction from what the product is, deletes what doesn't earn its place, then fixes the words, layout,
  spacing, type, colour and icons, in that order
- Gives the screen one moment only that product could have, like a sleeper-train site where you pick your bunk inside
  the train's open compartment

## Examples

Both products are made up. I built each "before" the way a model builds a page when nobody steers it, then ran the
skill on it. At the top, the headline now says what the site sells, and the glow became the train itself, with one
compartment open so you can pick your bunk. An image model made the photo, and I ran
[charles-polish](../charles-polish/) on that page after this skill.

![A made-up beekeeping dashboard, before and after. On top: dark purple glass, "Welcome back, Sarah! 👋", four stat cards with sparklines and a glowing rainbow honey chart. Below: a light record book for December, with each colony's winter stores against the 18 kg line that lasts to March, the two light colonies in honey, and the jobs for the next visit](examples/hive-log.jpg)

The dashboard loses the glow, the sparklines and a health score nobody could check. What's left answers the question
a beekeeper has in December: which colonies need feeding to make it to spring?

## Try it

```text
/charles-unslop this landing page
/charles-unslop review the dashboard an agent just built
/charles-unslop give me three directions for this login page
```

## Needs

A way for your agent to look at the page, like any browser tool. An image generator is optional: without one, the
skill writes the prompt for you and leaves the slot empty.

## Pairs with

- [charles-polish](../charles-polish/) once the screen looks designed and you want it to feel finished
- [charles-ux-animation](../charles-ux-animation/) for the motion this skill clears out and doesn't rebuild

## Credits

- Adapted from [unslop](https://github.com/heydamir/unslop) by Damir Sokolovsky ([@heydamir](https://x.com/heydamir)).
  What I changed: it deletes before it restyles; it fixes the words first, then the layout, then the style; the signs
  are grouped by the step that fixes them, with newer ones added; the colours are rebuilt in OKLCH, with status colours
  from the page's palette; the font list became a way to choose type; motion uses charles-ux-animation's values, with
  nothing playing on page load; the right-to-left rules are shorter; and I added the concept checks, the moment tree
  and the fields. I left out the story video and its scripts. Like the original, this skill is under
  [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
- My own ideas, with inspiration from Emil Kowalski's unslop design skill ([aiforui.dev](https://aiforui.dev)), Josh
  Puckett's [Interface Craft](https://www.interfacecraft.dev), Nate Parrott on
  [Behind the Craft](https://www.youtube.com/watch?v=604T-74s3KE), Contra Labs'
  [Frontier Design Benchmark](https://contralabs.com/frontierdesign), Ayush Soni's
  [design slop indicators](https://x.com/ayushsoni_io/status/2115322579187867898), Diego Haz's
  [nested corners](https://x.com/diegohaz/status/2127073853612462480) video, [Impeccable](https://impeccable.style),
  Anthropic's [frontend-design](https://github.com/anthropics/skills/tree/main/skills/frontend-design) skill and
  [Graphite's study](https://graphite.io/research/ai-tells-opus-5-5-update) of the words Claude overuses.

I talk about these in my reels on [Instagram](https://www.instagram.com/charles.unemployed/).
