# Right to left

Rules for screens in Arabic, Persian, Urdu or Hebrew, or any screen with `dir="rtl"`, and for making an Arabic or Hebrew version. Read this before the passes. Where a rule here differs from SKILL.md, this one wins.

Most right-to-left slop isn't decoration. It's a left-to-right screen with the words swapped, so the text runs one way and everything around it runs the other. Fix the direction first, then run the passes as usual.

## Direction

- The root carries `dir="rtl"` and the right `lang`, like `<html lang="ar" dir="rtl">`. Without them the browser aligns text left, picks the wrong fallback fonts and breaks punctuation at line ends.
- Logical properties everywhere, so the layout flips by itself: `margin-inline-start`, `padding-inline-end`, `inset-inline-start`, `text-align: start`. In Tailwind that's `ms-*`, `me-*`, `ps-*`, `pe-*`, `start-*`, `end-*`, `text-start` and `rounded-s-*`. A hard `left`, `right`, `ml-*`, `mr-*` or `text-left` breaks in the other direction.
- The whole screen mirrors: the sidebar moves right, the logo sits top right, the primary action of a pair comes first from the right, and a back arrow points right.
- Progress bars, sliders and steppers fill from the right.
- Never flip a container with `transform: scaleX(-1)`: it mirrors the text inside too.

## Icons

- Mirror icons that show direction or order: back and forward arrows, chevrons in breadcrumbs and next buttons, undo and redo, a list indent, reply, send, a sidebar toggle.
- Keep real objects and universal signs as they are: play, pause and the media controls, a clock, a checkmark, a search glass, a phone, a download arrow, logos, anything with Latin letters.
- Mirror with `[dir="rtl"] .icon-directional { transform: scaleX(-1) }` on the icon only, or use the opposite icon from the set.

## Mixed text

- Latin words, numbers, code, emails and links inside an Arabic sentence go in `<bdi>` or get `unicode-bidi: isolate`, so `v2.1` doesn't drag the punctuation around it to the wrong side.
- Signed numbers and changes, like `+12%`, go in `<bdi dir="ltr">`, or the sign jumps to the far side and reads `12%+`.
- What people typed (names, titles, searches) goes in `<bdi>`, which takes its direction from its first strong letter. Put `dir="auto"` on an inline element, never on a table cell or block, or the whole cell flips its alignment.
- Fields for email, URLs, phone numbers and codes stay `dir="ltr"` with `text-align: end`, so they read left to right but line up with the other fields.

## Numbers

- One digit system for the whole screen: Western (0 to 9), common in North Africa and technical products, or Arabic-Indic (٠ to ٩), for the Gulf, Egypt and anything traditional or religious. Persian has its own forms (۰ to ۹). Never mix them.
- Format with `Intl.NumberFormat` (`"ar-EG"`, `"ar-SA"`, or `"ar"` with `numberingSystem: "latn"`), never by hand.
- Numbers keep `tabular-nums`, and a column of figures aligns to its end, which is the left edge in right to left.

## Type

- Choose a family drawn for the script, with real weights, and a Latin partner from the same design, so mixed lines keep one texture. A Latin family falling back to a system Arabic font gets fake bold and fake italic. Walk the choosing steps in tokens.md, Type, with the script's own lettering as the world: a Naskh face for literary, traditional or religious products, and a family drawn for Persian when Persian comes first. Hebrew follows the same rules, and Urdu reading text is set in a Nastaliq face.
- Cairo or Tajawal on every element, at every weight, is the Arabic default nobody chose. Keep it only when it's part of a real brand.
- Letter spacing on Arabic is always 0, display sizes included: any tracking pulls the joined letters apart.
- Arabic has no capitals and no italic. Hierarchy comes from size, weight and colour, and a browser's fake italic reads as broken.
- Arabic looks smaller than Latin at the same size: body 15 to 17, captions no smaller than 13.
- Dots and vowel marks sit above and below the line, so line height is 1.6 to 1.8 for body and 1.3 to 1.4 for headings. The tight line height of a Latin hero clips them.
- No justified interface text, and no tatweel (ـ) stretching words to fill a line. Align to the start.

## Copy

- Arabic punctuation: `،` `؛` `؟`, no space before and one after. Quotes are `«»` or `""`, chosen once.
- The Copy pass holds: no exclamation marks, no greeting headline like `أهلاً بعودتك يا أحمد! 👋`, no period on labels and buttons, and short labels: `بحث`, not `ابحث عن أي شيء...`.
- Arabic hype counts as hype: ثوري، سحري، مذهل، بلا حدود، الأفضل على الإطلاق، بضغطة زر، مدعوم بالذكاء الاصطناعي. Say what the thing does.
- Copy that reads translated, with English word order or a different register in every label, is rewritten in one register: Modern Standard Arabic for most products, a dialect only when the brand really speaks it.

## Scripture and quoted text

- Quranic verses, hadith, poetry and other quotations are copied exactly from a verified source, with their marks, and never rewritten, cut mid-verse or invented. Placeholder scripture gets real text from a source the user names, or an exact empty slot and a note in the report.
- Set it in a face made for reading it, like a mushaf font for Quranic text, apart from the interface family.
- No gradient, glow, outline or animation on scripture: the type, the space around it and the surface it sits on carry it.
- A verse ends with ۝ (U+06DD) and its number in the screen's digits, never with a glowing pill.

---

Adapted from unslop by Damir Sokolovsky ([@heydamir](https://x.com/heydamir)), CC BY 4.0: the family table became a way to choose, and the rules were shortened. Keep this credit in copies and adaptations.
