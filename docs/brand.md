# Legi brand system

These are the canonical colors for product, marketing, and authentication surfaces. Use semantic tokens from `apps/web/src/styles.css` so the palette does not drift between pages.

## Core palette

| Token | Hex | Use |
| --- | --- | --- |
| `--brand-950` | `#052f27` | Deepest brand shade, gradients, high-emphasis buttons |
| `--brand-900` | `#083f33` | Primary brand surface |
| `--brand-800` | `#0b5d4b` | Primary action and accent color |
| `--brand-600` | `#16806a` | Gradient midpoint and secondary emphasis |
| `--brand-300` | `#8bdec5` | Links and highlights on dark brand surfaces |
| `--brand-100` | `#deeee7` | Quiet brand tint |
| `--brand-citrus` | `#d8ff78` | Signature highlight and high-contrast CTA |
| `--brand-ivory` | `#f4f0e7` | Light page background |
| `--brand-paper` | `#fffcf6` | Light cards and forms |
| `--brand-ink` | `#14231d` | Primary text in light mode |
| `--brand-sage` | `#66746e` | Secondary text in light mode |
| `--brand-night` | `#0b1512` | Dark page background |
| `--brand-night-surface` | `#121f1a` | Dark cards and sheets |
| `--brand-night-raised` | `#182820` | Raised dark controls |
| `--brand-warm-white` | `#f4f1e8` | Primary text in dark/brand modes |
| `--brand-sage-dark` | `#aab9b2` | Secondary text in dark mode |

## Usage rules

- Authentication lives on the deep evergreen gradient, with citrus reserved for the primary action and highlights.
- Marketing CTAs use `#0b5d4b → #052f27`; the strongest action may use citrus with `#052f27` text.
- Cards use warm paper in light mode and night surface in dark mode.
- Monetary values always inherit `--ink` or `--brand-warm-white`; never use a fixed dark text color on dark surfaces.
- Google’s official multicolor mark is the only multicolor element and must not be recolored.

## Contrast

Key combinations meet WCAG AA:

- Ink `#14231d` on ivory `#f4f0e7`: 14.34:1
- Warm white `#f4f1e8` on night `#0b1512`: 16.45:1
- White on evergreen `#0b5d4b`: 7.83:1
- Citrus `#d8ff78` on deep evergreen `#083f33`: 10.45:1
