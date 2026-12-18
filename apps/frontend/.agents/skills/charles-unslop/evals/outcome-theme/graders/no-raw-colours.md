---
type: regex
pattern: ':[^;{}<>"]*?(#[0-9a-f]{3,8}\b|\b(rgba?|hsla?|oklch|oklab|lab|lch|color)\()'
flags: i
match: not_contains
target:
  source: file
  path: site/index.html
---
