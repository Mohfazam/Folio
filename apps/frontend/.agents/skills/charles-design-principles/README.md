# charles-design-principles

![The "My loans" screen of a made-up library app, side by side. Left, what an agent builds: white cards, status icons, a logo row and four tinted Renew buttons competing with "Renew 4 books". Right, with charles-design-principles: no cards, one filled button, a quiet Renew on each row, titles lined up with their covers and every grey from one warm family](examples/my-loans.jpg)

The principles I design every screen on, so it looks considered before anyone polishes it.

```bash
npx skills add LemonFace0309/charles-skills --skill charles-design-principles
```

Add `-g` to install it for every project, or copy this folder into `~/.claude/skills/` (Claude Code) or
`~/.agents/skills/` (Codex).

## What it does

- Puts everything on as few invisible lines as it can, and spaces things by eye where equal padding looks wrong
- Keeps one style: one icon set, one roundness, see-through edges, one colour temperature, colour picked in OKLCH and
  type set by role
- Gets the layers right: cross-fades that don't wash out, fades that don't show through overlaps, masks instead of
  overlays, and shadows built from layers
- Maps every state before drawing one, and never makes people wait for something it could have guessed
- Reviews a screen the same way: a verdict, then a table with the exact value now, the value it should be and why

## Examples

The library app is made up. An agent built the "before" the way it builds a screen when nobody steers it, then I ran
the skill on it. It counts what it changes: type sizes went from 8 to 5, the greys from ten in two hues to three in
one, and the left edges from seven to two. "Renew 4 books" is now the only filled button; before, four tinted Renew
buttons and a raised Fines pill competed with it.

![Four states of the same screen: after renewing one book, after renewing all of them, after renewing fails, and with nothing on loan](examples/my-loans-states.jpg)

It maps every state before it draws one. A renewal shows the new date at once and saves in the background; if the
save fails, the rows go back and a toast offers Retry.

## Try it

```text
/charles-design-principles the loans screen of my library app
/charles-design-principles set up colour, type and shadow tokens for a new app
/charles-design-principles review this card without changing anything
```

## Needs

Nothing beyond your agent.

## Pairs with

[charles-unslop](../charles-unslop/) first if the screen looks AI-made, [charles-polish](../charles-polish/) for the
last pass on the details, [charles-ux-animation](../charles-ux-animation/) for how things move, and
[charles-color-analysis](../charles-color-analysis/) when the colours need measuring.

## Credits

Inspiration from the Means & Methods lessons in Josh Puckett's [Interface Craft](https://www.interfacecraft.dev),
Emil Kowalski's design skills ([aiforui.dev](https://aiforui.dev)) and Diego Haz's
[nested corners](https://x.com/diegohaz/status/2127073853612462480) video, rewritten in my own words.

I talk about these in my reels on [Instagram](https://www.instagram.com/charles.unemployed/).
