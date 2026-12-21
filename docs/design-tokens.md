# Design tokens and contrast (WCAG 2.x, measured)

Trust colours carry meaning everywhere (trace nodes, legend, results): user = green, allowlisted tool = grey,
untrusted = amber, blocked = red. Meaning is never colour-only: each node also has a glyph (● ◆ ▲ ⛔) and a text label.

Every text/background pair used is at least 4.5:1 in both themes.

| Pair | Light | Dark |
|---|---|---|
| text on bg | 17.2 | 15.7 |
| muted on bg / surface | 7.3 / 7.8 | 8.8 / 8.1 |
| green on its wash | 5.7 | 7.6 |
| amber on its wash | 5.8 | 8.7 |
| red on its wash | 6.0 | 7.1 |
| accent on bg | 6.2 | 8.3 |

Motion: none by default; `prefers-reduced-motion` disables all animation and transitions. Focus ring: 3px accent.
