# Signs of slop

Contents: Subtract · Copy · Layout · Spacing · Type · Colour and surfaces · Icons · Details · Visuals · Motion · Current defaults · Template look

Go through every group and note each sign you find with where it lives. Each line pairs the sign with its fix, and the groups follow the steps in SKILL.md, so a sign goes under the step that fixes it. One sign alone can be a choice; a stack of them is what reads as generated.

Checked 24 Nov 2026 against current model output. Tells change as models change: a list this old can flag what models no longer do and miss what they do now. When it is more than three months old, have a current model build one screen from a plain one-line prompt, compare that screen with this list, and treat what it does by default as a sign even if it isn't listed.

## Subtract

Every cut listed under Subtract first in SKILL.md, like an eyebrow `FAQ` over `Questions, answered` or a clear button floating beside a search box, and:

- Everything boxed: a border round every cell of a grid, dividers between the cells and a ring round every icon → let space group it, and keep a box only where it does a job
- `PRO`, `New ✨`, `Beta 🚀` badges everywhere → remove, or one quiet text badge where it's true
- Readouts nobody came for: latency, gas price, `Synced` on every row, a status label on every section → remove, and keep the one status people act on
- A decorative diagram: boxes, numbered steps and dashed arrows explaining a simple flow → cut it, or show the product doing it
- A paragraph that says the headline again in more words → cut to what's new

## Copy

- A headline that could fit any product, like `Supercharge your workflow with AI` → what this product does for whom
- Greeting headlines, like `Welcome back, Damir! 👋` → the page or period as the title, like `October 2026`
- Exclamation marks and `!!` → a plain statement
- Hype words, like supercharge, seamless, unlock, magic, revolutionize, game-changing, all-in-one, and `AI-powered` on everything → what the thing actually does
- The words models reach for now: real (`Built for the real world`), quiet and quietly, thoughtful, dependable, genuinely, `this matters`, `more than an X, it's a Y` → the plain claim, or nothing
- Short parallel slogans, like `Plans first. Acts second.` or `Real papers. Cited answers.` → one plain sentence
- Trailing periods on labels, buttons and headlines → none; only paragraphs keep them
- Changes without a reference, like `+12%!!` or `3 less!!` → `+12% vs last month`, `3 fewer vs last month`
- Wordy placeholders, like `Search anything...` → `Search`
- Fake-looking data, like `$123,456` or `[X]` → plausible numbers
- Cute lines that only sound human, like `Bluer, if you like.` → say what it is: `For a friend.`
- Metadata repeating what the screen already shows, like `36 runs · 312 km` after a title → cut it
- A subtitle chained with separators, like `Tue, Thu 6:30 · Sat 7:00 · No conflicts` → one phrase: `Tue, Thu, Sat 6:30 (no conflicts)`
- The names models reach for, like Maya, Sarah, Alex, Acme, John Doe, Okafor, Marsh or Daniel Mercer → a specific, real-sounding person and detail
- Proof nobody can check: `Trusted by 10,000+ teams`, five stars or rows of avatar dots without a source, a logo wall, testimonials signed with a first name, a stat row like `99.99% uptime · 8ms · 38M requests` → ask if it's real, then make it quiet and specific or remove it

## Layout

- A pill above the headline, like `✨ Introducing X 2.0`, often with a coloured dot or set in tracked capitals → remove, or a quiet text link if it's real news
- Everything stacked and centred: headline, text, buttons and a picture below → a layout set by what the content needs
- Three equal cards, each an icon, a bold title and a vague line, or a bento grid sized before its content → one feature given room and the real product, the rest a short list
- Equal cards side by side, each with the same chart or layout → one main chart, compact stats, varied widths
- Three or more buttons, chips or avatars stacked under the actions, or Log in as a second solid button → one primary and at most one quieter secondary, Log in as a text link
- A dead band: an empty strip of the first screen with no material and no job → fill it with the world or compose the content into it
- A picture panel beside a form column → the form sitting in the material
- An app squeezed into a narrow centred column → app proportions

## Spacing

- Arbitrary values, like `mt-[13px]`, `ml-[7px]`, `h-[31px]` → steps on the 4px scale
- Rows in one list with different heights or gaps, or controls in one row at 34, 30 and 28 → one height, one gap
- Groups that sit closer to their neighbours than to their own items → the gap between groups at least twice the gap inside
- Uneven padding inside sibling cards → one padding
- Big empty gaps above a section and cramped space below it → balanced rhythm
- Icons nudged off the column → the same icon box width in every row

## Type

- Headings at weight 800 or 900 in the interface family → 400 to 500 and size for hierarchy (the Type pass has the one exception)
- Uppercase labels with wide tracking, like `NAVIGATION` or `PAID THIS MONTH` → sentence case, unless the real object you borrowed is uppercase, like a stamped tag or a boarding pass
- Italic for emphasis, or one word of a headline set apart in italic, a serif, bold or a colour → a plain headline, or an idea the whole line carries
- Monospace on marketing copy, tags, stats or navigation → the interface face; mono only for code, commands and keys
- Too many sizes and weights on one screen → at most five sizes from the scale, weights 400 and 500
- Numbers in mixed formats, like `$48,210` next to `$124,860.40`, or `07` → one format, tabular figures
- Negative letter spacing on small text → none below 28px

## Colour and surfaces

- Purple to blue or violet to pink gradients on backgrounds, cards, buttons or the active nav item → one neutral surface, accent only where it means something
- Gradient or shimmering text in headings, numbers or the logo → solid primary text
- Coloured glows, like `shadow-[0_0_20px_rgba(139,92,246,0.5)]`, `drop-shadow` on emoji or glowing pills → remove, depth from surface steps and hairlines
- One big, dark blur under a dialog, panel or product shot, like `0 10px 40px rgba(0,0,0,0.33)` or `0 30px 80px rgba(0,0,0,0.5)` → on light, the layered shadow in tokens.md, Depth; on dark, a lighter surface and a hairline
- Radial washes, blurred blobs, orbs, grids and glowing lines behind content, with no reason in the product's world → remove. Whether a field may stay is decided by the moment tree in SKILL.md
- Dark with neon accents, picked to look premium → light or dark by where the product is used
- Neon or high-contrast coloured borders → a hairline at 6 to 10% opacity
- A coloured bar down the left edge of cards and callouts → remove; the words or one icon say what kind it is
- Many near-identical tints of one hue for text, like five lavenders → three text roles from one neutral ramp
- Every element highlighted, so nothing stands out → one accent used once or twice per screen
- Glass cards with a white inner highlight and a coloured shadow, or frosted glass over a flat background → a plain raised surface, unless something worth seeing sits behind it

## Icons

- Emoji as nav icons, label decoration or status, like 🏠 📥 🚀 💰 ⚠️ 📈 🔥 😬 → one line icon set or nothing
- Emoji inside pills and counts, like `18 👤` → a plain number
- Every icon sitting in a tinted tile or a ring → the bare icon, or none
- Icons in many sizes and colours → one size, one stroke, a text role's colour
- A sparkle, bolt or brain for anything AI → the copy says what it does
- The icon set every generated screen ships with, at its default stroke → a set chosen for the character (tokens.md, Icons)

## Details

- Glowing pills for counts, plans, shortcuts or status → quiet text or a keycap
- Every element a full pill, or one radius like `rounded-2xl` on everything → radius by size, nested radius maths
- Square-cornered buttons among rounded controls → the control radius
- Dotted lines, dotted dividers and dotted chart paths used as decoration → one thin solid line, or nothing. Keep dots only for a real perforation
- Charts with rainbow bars, glowing bars, pill-shaped bars or uppercase day labels → one or two series, a muted grid and labels, one highlight colour
- Every chart or stack in several shades of the accent, so nothing leads → neutral steps, with the accent only on the one thing that matters
- Sparklines, tallies or mini bars added to every stat card → the number, its label and its change
- A table whose header, hover, selection and keyboard focus look alike → four states that read apart
- A blank region or a spinner while content loads → a skeleton the size of the result
- A logo as a gradient tile with a sparkle, a gradient wordmark, a glossy orb or a glowing dot → the name in the type plus a flat mark in one solid colour, or the wordmark alone

## Visuals

- Glossy 3D blobs, orbs, abstract liquid chrome or a purple nebula as the hero visual → the product itself or one concrete metaphor for what it does
- A dithered or halftone sphere, an ASCII globe or a particle field as the hero → the product, or a treatment over a real image (effects.md)
- Stock robots, glowing brains, circuit lines or holograms for anything AI → remove, or show what the AI actually produces
- Text, fake buttons or a fake logo baked into an image → real text in the page, a clean image without text
- An image that doesn't blend into the page, with a hard edge and a different black → background matched to the page and a soft mask at the edges
- A visual on every section → one visual where it helps, usually only the hero
- Cards, phones or stickers tilted for energy → straight, unless a real one would lie that way
- Confetti or a celebration after a routine action → words that say what happened; keep a celebration for a rare first success
- Metaphors broken by behaviour, like paper fading in → behave like the real object

## Motion

- `animate-pulse`, `animate-ping` or breathing glows on things that aren't live, like a pulsing green dot beside `All systems operational` → static, and a live dot only where data really streams
- `transition-all` and `hover:scale` on cards and buttons → named properties, a colour or surface step on hover, a scale to 0.97 on press
- Hover effects on cards that aren't clickable → none
- Bouncy springs and overshoot on everyday UI → ease-out, no bounce
- Sections flying or fading in on load or on scroll → nothing enters; content is there when the page is
- Figures counting up from zero → the number at rest
- Parallax, shimmer, floating loops and elements that move on scroll → static
- Animating width, height, top, left, margins or large blurs → transform and opacity

## Current defaults

What generated pages cluster around in Nov 2026, the way indigo did before. Each is right for some brief, so it's a sign only when the brief left that choice free and the product's world doesn't call for it.

- Cream paper (around #F4F1EA), a serif headline with strong contrast and a clay-orange accent (around #D97757) → the world's own surface and an accent from it
- Near-black with a single acid-green or vermilion accent → a ramp tinted toward the world, and an accent with a reason
- Newspaper styling on a product that isn't editorial: thin rules on everything, square corners, tight columns → a layout set by what the content needs
- The card kit: every section cut into matching rounded cards with one radius, one soft grey shadow and a gradient wash behind → fewer containers, radius by size, one depth cue per surface
- Template chrome: a small tracked-caps label over every heading, a code comment as a label (`// data products`), meta strung together with middle dots (`A · B · C`), labels built as `WORD — fragment`, a tinted near-black standing in for black, a monospace face for small data labels → plain sentence-case labels, one phrase instead of a chain, the interface face with tabular figures
- An arrow (→ or ↗) on every link and button → an arrow only where it says something, like ↗ on a link that leaves the site
- Numbered markers (01 / 02 / 03) on content that isn't a sequence → no numbers, or numbers only for real steps and timelines

## Template look

These are not slop, but they are what a cleaned-up screen falls back to when nobody made a decision. Look for them in the final audit.

- A pure grey #161616 page in the model's default sans, white text and the old brand colour on one button, on a product whose world is warm or bright → a ramp tinted toward the world and an accent from it
- A hero visual that is an empty box, a labelled placeholder or a generic picture → a product preview in code or an image from the world
- Every product getting the same layout, type and palette → let the direction choose

---

Adapted from unslop by Damir Sokolovsky ([@heydamir](https://x.com/heydamir)), CC BY 4.0: regrouped by the step that fixes each sign, moved the right-to-left signs into rtl.md, rewrote the glass, icon, chrome and motion lines, and added the subtract, layout, current-default and newer copy signs. Keep this credit in copies and adaptations.
