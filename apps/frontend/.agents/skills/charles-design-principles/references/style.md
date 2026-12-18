# One style language

Contents: the inventory · borders and hairlines · images · depth · radius · controls · materials and fills · strokes · icons · illustration · checks

Consistency is the clearest sign that an interface was considered rather than assembled. The parts may each be fine;
mixing their languages is what reads as careless.

## The inventory

List every icon, control shape, radius, material, fill and stroke on the screen. Each list should hold one entry, or
a rule that explains every difference ("only primary actions have a container"). Anything that breaks its list is
the bug, however good it looks alone.

## Borders and hairlines

- Draw borders translucent, never solid grey: black at 6–10% on light surfaces, white at 6–10% on dark ones, as a
  border or a ring (`box-shadow: 0 0 0 1px rgb(0 0 0 / .08)`). Why: a solid grey looks fine on a flat background and
  muddy once a shadow, a photo or a gradient sits behind it; a translucent edge takes on what's behind it and keeps
  its contrast everywhere.
- Keep real borders for separation (row dividers, table lines, input edges). Lift raised things (cards, menus,
  dialogs) with a shadow instead ([layers.md](layers.md#shadows)).
- On high-density screens, hairlines can drop to 0.5px through a resolution media query.

## Images

Every image on a surface gets a 1px edge at 10%, black in light mode and white in dark: `outline: 1px solid
rgb(0 0 0 / .1); outline-offset: -1px`. Why: it defines where a light photo ends, and an outline doesn't change the
box size. Art built from layers (positioned or z-indexed children) paints over its own outline, so draw its edge on
a top `::after` instead: `inset: 0; border-radius: inherit; box-shadow: inset 0 0 0 1px rgb(0 0 0 / .1);
pointer-events: none`. Never tint it with the accent or a neutral: tinted edges look like grime.

## Depth

One depth cue per surface: a shadow or a fill step, plus at most a hairline that defines the edge. Never a border, a
shadow, a ring and a gradient together. Why: stacked cues read as indecision. Treat shadows and borders as one
elevation system with a few named levels.

## Radius

- One roundness family across the product: if buttons are fully round and the add control is generously rounded,
  checkboxes and row highlights follow, not square corners beside pills.
- Nested corners are concentric: inner radius = outer radius − border − padding (12 − 1 − 4 = 7), so both arcs share
  one centre and the gap is even all the way round. The border counts because `border-radius` is measured on the
  outside edge.
- With a big gap that sum reaches 0, a square corner inside a round one, so never go below half the outer radius (or
  the inner element's own radius, if smaller). As the gap keeps growing, ease back to its own radius, fully back once
  border + padding is twice the outer radius.
- Take radii from a short scale (4–6 for tags, 8–10 for rows, inputs and buttons, 12–16 for cards, 14–20 for panels).

## Controls

Pick one shape rule per group of controls and keep it: either every control in a bar has a container, or only the
primary one does. Never a boxed "•••" beside a bare back arrow. Why: a mix reads as a bug.

## Materials and fills

- One material per layer: if a toolbar is glass, every control on it is glass; a flat, white, heavily shadowed button
  in a glass toolbar merges two aesthetics.
- Fills agree: in a form of filled inputs with a filled primary button, the secondary button gets a quieter fill, not
  an outline. Why: the one outlined thing jumps out as the odd one.

## Strokes

Outlines and rings make an interface feel detailed only when everything at that level has them. One ring around an
avatar in a flat, unstroked toolbar reads as a mistake; remove it or give the level a stroke rule.

## Icons

- One library per product, one style (outline or filled), one stroke width, one corner style. Never two libraries on
  one surface, however alike.
- Match the stroke to the text beside it (about 1.5px next to regular and medium weights). A 24px icon used at 16px
  needs a thinner stroke; below about 12px, switch to filled.
- Filled-for-active or outline-for-active is a free choice; make it the same everywhere.
- One meaning per icon across the product: a chevron can't mean both "expand" and "next page".
- Label any icon whose meaning isn't universal, and never use emoji as interface icons.
- Redraw icons for large sizes instead of scaling them up; snap their points to whole pixels.

## Illustration

- Match the icon system's stroke weight, one perspective per scene, and about three colours from the palette.
- Recolour bought illustrations to the product's tokens, and match their light to the interface's shadows.
- Prefer a typographic treatment, or nothing, to generic blob-and-character art.
- Build interface graphics in code where you can ([layers.md](layers.md#drawing-in-code)).

## Checks

- [ ] Each inventory list has one entry, or a rule that explains every difference.
- [ ] No solid grey borders; every image has its 10% outline.
- [ ] One depth cue per surface.
- [ ] Every nested radius is derived.
- [ ] One icon library at one stroke width.
