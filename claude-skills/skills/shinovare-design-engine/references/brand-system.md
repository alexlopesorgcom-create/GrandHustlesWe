# Brand system

The brand system turns the art direction into tokens and rules that code can enforce. When the
project already has a design system (for SHINOVARE, `packages/design-system` and
`docs/DESIGN-SYSTEM.md`: chamfered corners, materials, semantic roles), extend it through its own
pipeline and tests. Never fork it inside a page.

## Working with an existing brand

- Collect the real assets: logo files (SVG), colors, fonts and their licenses, voice guidelines,
  photography. Do not redraw or "improve" a logo.
- Web fonts must be licensed for the web and self-hosted unless the owner approves a font service
  (it is an external resource and usually needs a CSP change).
- Gaps (no dark theme, no accessible accent) are proposals, shown with the reason and the computed
  contrast, and approved by the owner.

## Without a brand: a starter system, labelled as a proposal

### Color

1. Primitives: a few ramps taken from the direction's world (photographed materials, the product
   itself), each with 5-9 steps.
2. Semantic roles, used by components instead of primitives: `bg`, `bg-raised`, `surface`, `ink`,
   `ink-strong`, `ink-muted`, `line`, `accent`, `accent-ink` (accent used as text), `on-accent`
   (text on an accent fill), `focus`, and status colors (success, warning, danger, info) that always
   come with text or an icon.
3. Light and dark themes are designed separately and validated separately, not inverted.

Contrast is computed, never judged by eye (WCAG 2.2):

| Pair | Minimum |
|---|---|
| Body text and its background | 4.5:1 |
| Large text (24 px, or 18.66 px bold) | 3:1 |
| UI component boundaries, focus indicators, meaningful icons | 3:1 against what is next to them |

```js
// Contrast ratio between two hex colors, as WCAG defines it.
const channel = (c) => { c /= 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
const luminance = (hex) => {
  const n = parseInt(hex.replace('#', ''), 16);
  return 0.2126 * channel((n >> 16) & 255) + 0.7152 * channel((n >> 8) & 255) + 0.0722 * channel(n & 255);
};
const contrast = (a, b) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};
// contrast('#ece7dc', '#0e0f12') -> about 15.6
```

Put a test next to the tokens that fails when a text role drops below its minimum on any background
of its theme.

### Type

- One or two families with clearly different jobs; system stacks are a valid, fast choice.
- A modular scale (ratio around 1.2-1.333) with fluid sizes: `font-size: clamp(min, preferred vw, max)`.
- Line height: body 1.5-1.7 (serifs slightly more), headings 1.0-1.2. Measure 45-80 characters.
- Tabular numerals for prices and data (`font-variant-numeric: tabular-nums`).
- Loading: WOFF2, subset to the languages in use, `font-display: swap` (or `optional` for display
  faces), preload only the font used by the LCP text, and a fallback with matched metrics
  (`size-adjust`, `ascent-override`) so the swap does not shift the layout.

### Space, shape and depth

- Spacing scale on a 4 or 8 px base; section spacing larger than component spacing, consistently.
- One corner language with a hierarchy (for SHINOVARE: chamfers sized by component, never radii).
- Elevation through one mechanism (borders, shadows or tone steps), not all three at once.
- One icon set, one stroke width, sized on the type scale.

### Motion tokens

Durations and easings as tokens (see `cinematic-motion`): UI 150-250 ms, reveals 500-800 ms,
scenes about 1.2 s; ease-out for entrances, ease-in for exits, ease-in-out between two states; a
motion personality sentence ("precise and quick, never bouncy").

### Imagery

- Real photographs from the business, with permission for every recognizable person.
- Art direction for photography: light, angle, background, crop ratios per breakpoint.
- Generated or stock images are never presented as the team, the premises, customers or results.
- Alt text policy: describe what the image contributes; `alt=""` for decoration.

### Voice

- Three adjectives, each with a "this, not that" example.
- One name per action, kept through the whole flow ("Publish" -> "Published").
- Errors say what happened and how to fix it, without apologizing or blaming.
- No claim the owner cannot back with evidence.

## Deliverables

- Tokens in the project's format (CSS custom properties, a TypeScript object, or the existing
  pipeline), with the contrast test.
- A short brand page or a section in the design-system docs: palette with roles and contrast
  results, type scale, components in their states, motion tokens, voice.
- A list of decisions still waiting for the owner.
