# charles-color-analysis

![Before and after the recommended fix on a made-up soda's hero: a purple-to-pink gradient with a candy-coloured headline, a lime button, a cyan tag and a pink sticker becomes deep violet with cream type, and the button takes the can's orange](examples/halfpeel.jpg)

Critiques colour the way a designer would, with numbers.

```bash
npx skills add LemonFace0309/charles-skills --skill charles-color-analysis
```

Add `-g` to install it for every project, or copy this folder into `~/.claude/skills/` (Claude Code) or
`~/.agents/skills/` (Codex).

## What it does

- Works out what the visual is for: a graphic that has to stop the scroll, a landing page, or an app screen
- Measures the real colours: the 60/30/10 split, lightness, hue gaps, chroma, temperature and text contrast
- Gives exact OKLCH and hex fixes with before/after previews, and judges a bare palette or whether someone else's
  colour critique is right

## Examples

The picture at the top is a hero I made for a made-up soda, Halfpeel, with five loud colours on it. The skill measured
the can as only the fifth loudest thing on the page: the violet-to-pink gradient was purer than the can itself (chroma
0.22 against 0.17), and "barely sweet" couldn't be read where it turned pink. Its fix keeps the violet's hue as one
deep field, turns all the type the can label's cream, and makes the can's own orange the only accent, so the eye lands
on the can, then on the button.

## Try it

```text
/charles-color-analysis critique the colours of my landing-page hero, hero.png
/charles-color-analysis is this palette any good for a meditation app? #6C5CE7 #A29BFE #FD79A8 #2D3436 #FFFFFF
/charles-color-analysis someone said my orange clashes with the green, are they right? poster.jpg
```

## Needs

Python 3 with numpy and Pillow. Reading the text in an image uses macOS; rendering a page (`shot`) uses Chrome or
Chromium. No API keys.

## Pairs with

[charles-unslop](../charles-unslop/) when a screen looks AI-made in more than its colours.
