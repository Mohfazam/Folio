# charles-polish
<!-- text-only -->

Takes an interface that already works and makes it feel finished, level by level.

```bash
npx skills add LemonFace0309/charles-skills --skill charles-polish
```

Add `-g` to install it for every project, or copy this folder into `~/.claude/skills/` (Claude Code) or
`~/.agents/skills/` (Codex).

## What it does

- Fixes the details people feel: states, hit areas, contrast, layout shift and type
- Makes the motion correct, and checks every animation frame by frame
- Works in levels, so each pass leaves the screen better than the last

## Try it

```text
/charles-polish this login page
/charles-polish the checkout flow, then verify the motion frame by frame
/charles-polish review the settings screen without changing anything
```

## Needs

Nothing for the rules. To capture and measure motion frame by frame, the scripts in `scripts/` need Node 18 or newer,
Google Chrome and, for recordings, ffmpeg (Xcode for the iOS Simulator). Install them once with
`npm install --prefix scripts` from this folder.

## Pairs with

[charles-unslop](../charles-unslop/) first if the screen still looks AI-made, and
[charles-ux-animation](../charles-ux-animation/) for how things move and respond.

## Credits

My own ideas, with inspiration from Emil Kowalski's UI polish and animation skills ([aiforui.dev](https://aiforui.dev)),
Josh Puckett's [Interface Craft](https://www.interfacecraft.dev) and Diego Haz's
[nested corners](https://x.com/diegohaz/status/2127073853612462480) video, rewritten in my own words.

I talk about these in my reels on [Instagram](https://www.instagram.com/charles.unemployed/).
