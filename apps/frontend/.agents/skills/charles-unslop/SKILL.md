---
name: charles-unslop
description: "Turns AI-looking UI into a designed interface with a point of view: audits the tells, writes a direction from the product, deletes before restyling, fixes copy, layout, spacing, type, colour and icons, then adds one moment only it could have. Use when a screen looks AI-generated, vibe-coded or generic, or to unslop agent-built UI. A designed screen that needs finishing goes to charles-polish."
license: CC-BY-4.0
compatibility: "Needs a way to render the screen it judges (any browser tool). An image generation tool is optional, for scenes and objects."
---

# Unslop

Adapted from [unslop](https://github.com/heydamir/unslop) by Damir Sokolovsky, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), with changes listed in README.md. Keep this credit in copies.

A generated screen is a pile of defaults: the expected palette, the expected hero, the expected icons and headline. Any one of them could pass as a choice; together they're what people recognise. So one fix changes nothing: walk the whole screen, in order.

Removing the tells is half the job. A clean screen that could belong to any product is the next template. Slop spreads richness over the chrome; craft keeps the chrome quiet and spends it on one moment.

## Run it

1. **Render it.** Screenshot the screen at its real viewport and judge that, not the code. Any browser tool works; with charles-polish installed, its `scripts/web-frames.mjs` captures every width in light and dark in one run. If it will be seen small (a phone, a video, a thumbnail), judge it at that size too.
   - Only a screenshot: rebuild it as one static HTML file that matches it, and treat that as the original.
   - Only a live URL: scroll to the bottom so lazy sections load, save the page and work on the copy. Backgrounds drawn by scripts don't survive the save, so describe them from the live page.
   - Either way, the result is a redesign in code for whoever owns the site. Say so in the report.
   - In Arabic, Hebrew, Persian or Urdu, or meant to be: read [references/rtl.md](references/rtl.md) first. Its rules win where they differ.
2. **Audit.** Write one line on what ties the screen to this product. Then walk [references/signs.md](references/signs.md) and list every sign, one line each with where it lives, under the step that fixes it.
3. **Choose the scope:**
   ```
   Only the name or logo ties it to the product, or signs run across copy, type, colour and icons
     → every step below.
   A designed screen with a few signs
     → fix only those. Keep its palette, type, layout and visual, take the direction from its brand,
       and put bigger ideas in the report.
   No signs
     → say so, suggest at most three refinements with exact values, apply them only if asked, and stop.
       Never change a good screen to make it different.
   ```
4. **Write the direction** (below). Show the audit and the direction and wait for an answer, because a wrong direction redoes everything. Skip the wait only if told to just do it.
5. **Subtract** (below).
6. **Run the passes in order.** Each one first fixes its signs from the audit, then applies its rules across the whole screen before the next starts. When nearly every line will change, plan every pass, then write the new screen in one go with all of them applied.
   - In a codebase, write each change where the project defines it: a colour, size or radius in its tokens or theme, a fix to a control in its shared component. Never on this screen alone: every other screen built from the theme, now or later, would keep the stock value. Then render each screen the change reaches and name them in the report.
7. **Run the final audit** on a fresh render. Anything that fails goes back to its pass.

Keep the product. Features, real content and section order stay, and the product keeps its name, even one with AI in it. Never invent capabilities, or claims and facts about a real product; a new way of presenting something the product already does is design, not an invented feature. Placeholder content in a demo or mock may be replaced with specifics. Filler like "Powered by AI" or "Follow us for deals" isn't a feature, so it can go.

## Direction

Five lines, derived from what the product does, never from what's trending.

- **Product:** what it does and for whom, in one sentence.
- **Character:** two or three concrete words, like `calm, exact, a little warm`. Clean, modern, sleek, minimal and premium are banned because they describe every template.
- **World:** the place or material the product belongs to. A tide-table app lives near salt, charts and low light; a tax tool near ruled ledgers. The world, or the colours of the product's own content, sets the neutral tint and the accent. It doesn't have to become a picture.
- **Moment:** the one or two places the screen gets its richness (pass 8).
- **Signature:** one small detail only this product would have, repeated wherever it belongs and nowhere else.

Then write the **concept**: one sentence every later choice can be checked against. Example: "Every invoice reads like a letter from one person to another." Two checks before you keep it:

- **Does it survive the next state?** Walk it through empty, in use and done. A concept that only works on the opening frame is a poster, not a concept.
- **Does it rule anything out?** A concept written to justify what you already wanted filters nothing. It must stop at least one thing you'd otherwise do.

Asked for options? Write three directions that differ in world and character, never three palettes of one idea, and let the person pick or combine them.

**If the screen names no product,** ask. If you can't ask, or were told to just do it:

- A mock or demo: assume one specific, plausible product and write the whole direction for it, with `Product (assumed):` so it can be overruled. Never take the world from a stray word in the copy, and don't default to SaaS: pick a product with a particular world, since that's what the palette, type and accent come from. It must fit the features you're keeping: a GitHub button rules out a bakery. White, black and a system font with no reason is a template too.
- A real product you don't know: keep it neutral, make no claims, and list what you'd need to know.

Keep a real brand mark, colour or typeface. A violet-to-blue gradient, a sparkle tile or a glossy orb isn't brand unless the user says so.

## Subtract first

Generated screens carry extras: helper text under fields that explain themselves, a label and an icon saying the same thing, a border, a shadow and a tint on one card, a second button doing the first one's job. Each survives a review on its own; together nothing leads.

Before restyling, go through every element and name what a person would lose if it were gone. If you can't name a loss, delete it: looking nicer and filling space are not losses. Then go through once more, because a cut can leave something else with nothing to do. Deleting comes first because it's the one fix that can't add a tell, and every cut makes the order of what's left clearer. The direction's signature is exempt, and only that. If an element carries something people need (a password's rules, a price), move it, shrink it or make it the moment; don't lose it. Never fill the gap with new decoration, or swap one trend for the next (glass, grain, neon, bento).

The cuts generated screens need most:

- **Dividers.** Delete every one that spacing can replace; proximity already groups. Lists, settings rows and suggestion chips almost never need them. Lines in a ledger or table that help the eye along a row can stay.
- **Restated text.** A subtitle, eyebrow or caption that says what its heading says goes.
- **Nesting.** A container inside a container is a tell. If a map, image or chart is the content, run it to its parent's edges. Delete wrappers until each surface has a job.
- **Two mechanisms for one job,** like a progress bar and a step counter, a toast and a visible change, or an icon and a label saying the same thing. Keep the better one; the job still gets done.
- **Bolted-on controls.** A button floating beside a field belongs inside it, as part of its empty or focused state.
- **Chrome the moment doesn't need,** like a Share button on something with nothing to share yet.

## The passes

Words come first, because their length decides type size and layout. Layout comes next, because restyling something a layout change will merge or resize is wasted work. Spacing, type, colour, icons and details then work on the structure that stays, and the moment and motion come last, so they fit a screen that already works without them. Starting values are in [references/tokens.md](references/tokens.md).

### 1. Copy
- The headline says what this product does for whom, with its own nouns and the facts already on the page. If a competitor's name fits it, rewrite it: generic words make everything near them look generated, real screenshots included.
- Read each line next to what's already on screen. If it repeats a number or a word nearby, cut it. A short line that's trying to sound charming reads as AI; say the plain thing.
- Mock content is specific: a real-sounding person and detail. "We burnt the first batch, so yours is from the second" beats "Thank you for your purchase".
- A claim nobody can check: ask. Real ones become quiet and specific; the rest go with their section, even if that leaves a gap, because one invented number makes people doubt the real ones. A real number is the strongest copy there is.

### 2. Layout
- Let the content set each section's shape. The feature people come for gets the width and a real view of the product, small ones share a short list, and a section with one thing to say is one sentence. Equal cards, bento cells and a centred stack fit any content, which is why they say nothing about this one.
- Keep the conventions people already know: the logo top left and linking home, navigation where they look for it, links that look like links. Break the template, not the conventions; the new idea goes into content and craft.
- One primary action and at most one secondary, visibly quieter: an outline or a text link. Navigation holds the logo, the existing links and one button, with Log in as a text link; on phones the links fold into one menu button.
- Long headlines align left; centre only one or two short lines.
- Compose the first screen as a whole, at the largest viewport too. A dead band is space with no material and no job: fill it with the world (a surface, real content), compose the content into it, or start the product view low and run it past the bottom edge so the page invites a scroll. Never just scale the type up.
- A hero is a scene with the headline on its calm part, a little above the middle; a split with the text centred against one solid visual (shorten a much taller visual rather than push the text down, and skip floating cards, which rarely balance); or text over a large product view. A form beside a picture panel is a default too: let the form sit in the material.
- Apps keep real app proportions (tokens.md, App layout), never a narrow centred column; one drawn as a small window on a backdrop stays a window, with desktop proportions inside. On phones everything stacks in reading order with the visual after the actions, and a dense preview loses rows and columns instead of being zoomed down, so no text in it drops below 12px.
- The smallest viewing size is a layout. For a video or thumbnail, and only then, keep 24–32 px of air, let nothing touch the frame edge unless it's meant to bleed, and keep every word people need at 16 px or larger at that size.

### 3. Spacing
- Everything sits on a 4px grid. A 2px nudge inside a small control, or an odd value that exactly centres something, stays.
- Same thing, same size: one row height, one gap and one padding per set, and one height for the controls in a row.
- The gap between groups is at least twice the gap inside one, so grouping needs no lines.
- Icons sit in one column, labels start on one line, numbers right-align. Then align by eye where geometry misleads: a play triangle moves 2px toward its point, and a button's icon side takes 2–3px less padding.
- Measure the sidebar after this pass: it's where spacing breaks most often.

### 4. Type
- Choose type for the character by the process in tokens.md, Type, and spend its personality on one choice: a pairing, a jump in size, or a face picked for this world. A second and a third compete with the first.
- Weights 400–500, 600 for rare emphasis, with hierarchy from size and colour. The one exception: a display face chosen for its character may use its heavy weight on one display line (a hero headline, a big number), because there the weight is the face's personality, not a way to rank text. Interface text stays at 600 or under.
- `text-wrap: balance` on headings and `pretty` on paragraphs, so no word sits alone on a line.

### 5. Colour
- Light or dark follows the room people use it in: a console watched at night is dark, a recipe app on a kitchen counter is light. Dark picked to look expensive is a pose.
- One neutral ramp tinted toward the world, with three text roles. Working screens people stare at (apps, dashboards) keep near-grey surfaces, and colour lives in the content.
- One accent in the chrome, covering a few percent of the screen: the primary action, the selection or the one number that matters. Take its hue from the world (tokens.md, Accent). Purple is fine when the world asks for it and the loudest tell when nobody chose it. High chroma, pure white and near-black are all fair when the character calls for them.
- Inside the moment, colour may run rich (a chart's series, an object's real materials), as long as every hue comes from the world and means something.
- At most one gradient per screen: a tone step inside one neutral, or the moment's material (pass 8), in the palette's own colours.
- Success, warning and error are hues from this palette, or moved toward it, never a framework's stock green and red: a stock check on a tinted page reads as borrowed. Real-world meanings stay, so an error is still red-ish (tokens.md, Status colours).
- Text keeps 4.5:1, over images and fields too.

### 6. Icons
- One set, at one size and stroke, in a text role's colour (tokens.md, Icons), or none: a list doesn't need a picture per line. Emoji go, because each platform draws its own: the page looks different on every device and never in its own colours.
- Third-party logos keep their real colours. Google multicolour and Facebook blue are recognised before they're read (recognition over recall); grey logos make people read.
- When the AI part matters, the copy says what it does ("drafts the reply from the thread"); a sparkle names nothing.
- Categories that need colour get a small dot in their hue, not coloured icons.
- An icon's end state must read on its own at 20–24 px. If it needs its animation to make sense, redraw it.

### 7. Details
- Nested corners are concentric: inner radius = outer radius − border − padding (12 − 1 − 4 = 7), so both arcs share one centre and the gap is even all the way round. The border counts because `border-radius` is measured on the outside edge.
- With a big gap that sum reaches 0, a square corner inside a round one, so never go below half the outer radius (or the inner element's own radius, if smaller). As the gap keeps growing, ease back to its own radius, fully back once border + padding is twice the outer radius.
- Control shape comes from the character, not from the Radius table in tokens.md. Exact and technical: 2–6 px, thin fields. Soft and human: larger radii or full pills. Editorial: underlined fields, text buttons. Justify the shape in one sentence; a 12 px radius "because it's standard" fails.
- Each surface gets one way of showing depth: a border, a shadow or a lighter step. Stacking two makes a card heavier, not clearer.
- Stat cards are numbers: a label, the figure and its change. An object belongs in one only when it's the thing the number counts, like a receipt beside paid revenue.
- One main chart, the biggest thing on its screen, on a muted grid with muted labels and one accent. The type fits the data: a trend is a line, a comparison is bars, a share is one stacked bar, a single goal is a progress bar. A chart of placeholder noise gets data that says something.
- Every state exists and reads apart: hover and focus inside the palette, with a visible focus ring; an active item as a small surface step with a hairline highlight; a table's header, hover, selection and keyboard focus; loading as a skeleton the size of the result, with nothing reflowing when it lands; empty and error states that say what to do next.
- Keyboard shortcuts are small keycaps. The logo is the product's name in the type, plus a simple flat mark if there is one.

### 8. The moment
Agents jump to one of two templates: a flat illustration of something from the product's world, or a giant word above an ordinary form. Both look designed in a still and neither means anything. Don't take the first option that renders. Sketch one idea from each of these, in a sentence each:

1. **Behaviour:** something the interface does that only this product would do. It may look plain at rest.
2. **Real content:** the product's data, drawn with care, or its actual output.
3. **Proportion:** the important thing takes 70% of the screen and everything else gets out of the way.
4. **Type:** one size contrast, one huge number, or one line of copy set as the whole screen. It must carry meaning: the number is the answer, or the sentence changes as the state does. A big "Log in" fails, because the word isn't saying anything.
5. **A surface or object,** using the tree below.

Keep the one that passes both tests:

- **Is it an idea?** Take away the styling and describe it to someone. "Huge serif headline" isn't. "The invoice total is the page, and each paid line crosses itself off it" is.
- **Is the rest frame good on its own?** Most people only ever see the first state, so an idea that only appears after typing needs a rest frame that's already composed and already from this product's world. Big words above small controls, with the rest of the screen empty, fails however clever the next state is.

Then build its next state too. A concept you've only drawn isn't tested. When the page feels bare without its blobs, the problem is in front: give the content more room and the real product, and leave the background alone.

The display type sizes in the tokens are defaults, and a type-led moment overrides them.

```
How long do people stay on this screen?
├── Minutes or daily (app, dashboard, settings, chat in use)
│   → neutral surface. The moment is content.
└── Seconds, as a doorway (login, empty state, confirmation, hero)
    → a field or object is allowed if it passes all five:
      1. Reason: someone who hasn't seen your concept can guess why it's here.
      2. Palette of at most three hues, taken from the world.
      3. Real structure: light, depth, focus. A two-stop wash is not a field.
      4. The UI on top stays quiet and legible.
      5. Stock check: at the viewing size, could this come from an illustration pack or a template gallery? Layered flat hills, gradient suns and a dashed trail fail. If it does and two attempts don't fix it, go back to 1–4.
```

A gradient is slop as decoration and craft as material. What decides it is whether it has a reason, a chosen palette and quiet UI on top. A field starts from something real in the world (a photo, a material, a texture); the families are in [references/visuals.md](references/visuals.md), Fields.

**Texture is optional.** Add at most one layer, and only to fix a named problem, like a gradient that bands:

| Texture | Use when | Fails when |
| --- | --- | --- |
| Grain or stipple | A gradient bands or feels digital; warm, physical worlds | Applied as a uniform trend layer to a flat colour |
| Halftone dot grid | Over soft photographic colour, to add structure | Dots compete with text |
| Topographic lines | Worlds with terrain, routes, data | Bright or dense enough to read as a pattern |
| Concentric rings | One focal object to radiate from | No focal object |
| Fluted glass | Something high-contrast sits behind it | Nothing to refract: it becomes a striped print |
| Pixel or reaction-diffusion | Editorial, heritage, high-contrast brands | On a plain modern interface, where it reads as a filter |

Size every grain, dot and line for the smallest viewing size: what reads at 1440 px turns to mush on a phone or in a compressed video.

**Materials must earn themselves.** Frosted glass needs something worth seeing behind it. Refraction needs a subject to bend, and text should bend through it without shattering. Liquid metal, chrome and glossy 3D are AI defaults when abstract; they're allowed only when the object means something in this product. A logo that does a job beats a logo that shines: a lighthouse mark whose beam sweeps while a backup runs is better than a chrome orb.

**Honor the object.** If you borrow a real thing, it must behave like one: paper doesn't fade, a lock's pins move the right way, and you don't write your reply on the letter you received.

**Characters and illustration** must look drawn for this page: colours from the page's palette, features in its ink, one line weight, no solid black masses or glove hands. If it reads as a sticker or emoji, redraw or remove it.

How to choose and generate scenes and objects is in [references/visuals.md](references/visuals.md); code treatments are in [references/effects.md](references/effects.md).

### 9. Motion
- Here motion is mostly deletion: what the audit found goes, and nothing plays an entrance on page load or on scroll. An entrance replays on every visit and holds back content people already know is there.
- Keep only motion that explains a change, at the values in tokens.md, Motion. A full motion pass goes to charles-ux-animation.

## Final audit

1. Swap in another product's name. If the screen still fits, push the copy, the moment and the signature harder. (Assumed product: use its name. Truly neutral screen: skip this.)
2. Hunt for leftovers: any sign from signs.md that came back during the passes, and the fallbacks in its Template look group. Fix each and look again until there are none. If you were given references, put yours beside one at the same size, name the gap and fix that.
3. Point at the choice only this product would make. No answer means the moment isn't done. (Truly neutral screen: point at the choice that comes from this screen's job, not from its styling.)
4. Delete one more thing. If something breaks, put it back and stop.
5. Compare with the audit list and report the direction, what changed per pass, and any image prompt you wrote.
