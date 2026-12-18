# charles-unreasonable-craft

![A landing page the skill made for Saros, a made-up eclipse trip, at second contact: the diamond ring flares on the edge of the black Moon, the sky has gone dark, and an orange glow runs along the horizon behind the desert peak](examples/diamond-ring.jpg)

Holds a new site, page, app screen or redesign to the bar of an Awwwards Site of the Day and an Apple Design Award.

```bash
npx skills add LemonFace0309/charles-skills --skill charles-unreasonable-craft
```

Add `-g` to install it for every project, or copy this folder into `~/.claude/skills/` (Claude Code) or
`~/.agents/skills/` (Codex).

## What it does

- Renders three or more directions side by side before picking one
- Designs from one system and generates its own assets
- Checks every page and animation frame by frame at every screen size, then has a fresh critic score the result

## Example

A landing page for Saros, a made-up company taking sixteen people to Luxor for the total eclipse of 2 August 2027. I
gave Claude the same brief with and without the skill. With the skill, the page is the sky over Luxor that day: drag
the Moon, or just scroll, and the whole page goes from noon to night, through the diamond ring at 13:02 (the picture
at the top). The times, and where the Moon and Venus sit, are the real ones. Below, what Claude made without the
skill, then the skill's page at 12:40, with the Moon two-thirds across the Sun.

![What AI gives you on top: a night sky with a glowing eclipse, scattered stars, a big serif headline and a timeline along the bottom. With charles-unreasonable-craft below: the midday sky over Luxor's desert hills, with the Moon taking a bite out of the Sun above the peak of el-Qurn](examples/saros.jpg)

## Try it

```text
/charles-unreasonable-craft a landing page for my ceramics studio
/charles-unreasonable-craft redesign the onboarding screens of my iOS app
```

## Needs

Node 18+, ffmpeg and Google Chrome for its capture scripts (`npm install --prefix scripts` from this folder), and
Xcode for iOS apps. Generated assets use whichever API keys you have (fal, OpenAI, Gemini, ElevenLabs, Replicate). No
other skills: the critique method and the motion rules it works by are inside it.

## Pairs with

[charles-polish](../charles-polish/) for a pass on a screen that's already built.

## Credits

My own ideas, plus these, in my own words: the critique method and the storyboard and live-tuning steps from Josh
Puckett's [Interface Craft](https://www.interfacecraft.dev); the physical-motion rules (velocity hand-off, momentum,
rubber banding, materials) from Apple's talk
[Designing Fluid Interfaces](https://developer.apple.com/videos/play/wwdc2018/803/) (WWDC 2018); and curves and
timings that match [charles-ux-animation](../charles-ux-animation/)'s, which credits Emil Kowalski.

I talk about these in my reels on [Instagram](https://www.instagram.com/charles.unemployed/).
