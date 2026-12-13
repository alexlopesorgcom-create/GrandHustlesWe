# Scroll-driven and native motion recipes

Check current browser support before relying on any of these. Each recipe below degrades to
static, fully visible content.

## Scroll and view timelines (CSS)

| Timeline | Progress follows | Typical use |
|---|---|---|
| `scroll()` = `scroll(nearest block)` | the nearest scroll container's scroll position | reading progress, header shrink |
| `scroll(root block)` | the page's scroll position | page-wide progress |
| `view()` = `view(block auto)` | the element crossing its scroll container | reveals, parallax of one element |
| `view-timeline: --name block` on an element, `animation-timeline: --name` on descendants | that element crossing the viewport | sticky scenes, groups driven by one section |
| `scroll-timeline: --name block` on a scroller | that scroller | carousels, scrollable panels |

- A named timeline is visible to the element's descendants. To use it elsewhere (a sibling, a
  fixed overlay), declare `timeline-scope: --name` on a common ancestor.
- The `animation` shorthand resets `animation-timeline` to `auto`. Write `animation-timeline`
  (and `animation-range`) after the shorthand.
- Ranges: `cover` (first pixel enters to last pixel leaves), `contain` (fully inside, or for a
  subject taller than the viewport, while it fills the viewport), `entry`, `exit`,
  `entry-crossing`, `exit-crossing`. Syntax: `animation-range: entry 10% cover 40%`.
- `view()` resolves against the nearest scroll container. An ancestor with `overflow: hidden`,
  `auto` or `scroll` is one; use `overflow: clip` for decorative clipping.
- A view timeline measures the subject's layout box and ignores its own `transform` (checked in
  Chromium), so a layer can drift without changing its own progress. Driving several layers from
  one named timeline on a parent still keeps them in step and is easier to tune.

```css
@media (prefers-reduced-motion: no-preference) {
  @supports (animation-timeline: view()) {
    .reveal-on-scroll {
      animation: rise linear both;
      animation-timeline: view();
      animation-range: entry 0% cover 30%;
    }
  }
}
@keyframes rise { from { opacity: 0; transform: translateY(24px); } }
```

This reveal is scrubbed: if the user stops halfway, the element stays half visible. For "play once
when it enters", use the IntersectionObserver pattern in `SKILL.md` instead.

### Reading progress

```css
.progress {
  position: fixed; inset: 0 0 auto; height: 3px; transform-origin: 0 50%;
  background: var(--accent);
  animation: grow linear both;
  animation-timeline: scroll(root block);
}
@keyframes grow { from { transform: scaleX(0); } }
```

### Parallax band

```css
.band { view-timeline: --band block; overflow: clip; }
@media (prefers-reduced-motion: no-preference) {
  .band .layer { animation: drift linear both; animation-timeline: --band; animation-range: cover; }
}
@keyframes drift {
  from { transform: translateY(calc(var(--depth) * 48px)); }
  to { transform: translateY(calc(var(--depth) * -48px)); }
}
```

Keep depths small (a few percent of the band height) and on decorative layers only; body text never
drifts.

## The same animations from JavaScript (WAAPI)

```js
const reduce = matchMedia('(prefers-reduced-motion: reduce)');
if (!reduce.matches && 'ViewTimeline' in window) {
  el.animate(
    { opacity: [0, 1], transform: ['translateY(24px)', 'none'] },
    { timeline: new ViewTimeline({ subject: el, axis: 'block' }),
      rangeStart: 'entry 0%', rangeEnd: 'cover 30%', fill: 'both', easing: 'linear' },
  );
}
// Page progress: new ScrollTimeline({ source: document.documentElement, axis: 'block' })
```

Time-based sequences: `el.animate(keyframes, { duration, easing, delay, fill: 'both' })`, then
`await animation.finished`. Interrupt with `animation.reverse()` (keeps continuity) rather than
starting a new animation from the start state.

## Fallback without scroll timelines

1. Triggered effects: IntersectionObserver.
2. Scrubbed effects: keep the CSS keyframes, pause them and scrub with a negative delay.

```css
.no-sda .scrubbed { animation-play-state: paused; animation-delay: calc(var(--p, 0) * -1s); }
/* the animation itself is declared once, with a 1s duration, for both drivers */
```

```js
// One passive listener for the page; read every rect, then write every value.
const items = [...document.querySelectorAll('[data-scrub]')];
let queued = false;
function update() {
  queued = false;
  const vh = innerHeight;
  const values = items.map((el) => {
    if (el.dataset.scrub === 'page') {
      const max = document.documentElement.scrollHeight - vh;
      return max > 0 ? scrollY / max : 0;
    }
    const r = el.getBoundingClientRect();
    // Range start and end, as the element's top edge position in the viewport.
    const [start, end] = el.dataset.scrub === 'contain'
      ? (r.height >= vh ? [0, vh - r.height] : [vh - r.height, 0])
      : [vh, -r.height]; // cover
    return Math.min(1, Math.max(0, (start - r.top) / (start - end || 1)));
  });
  items.forEach((el, i) => el.style.setProperty('--p', values[i].toFixed(4)));
}
const request = () => { if (!queued) { queued = true; requestAnimationFrame(update); } };
addEventListener('scroll', request, { passive: true });
addEventListener('resize', request);
update();
```

Other ranges, as top-edge positions: `entry` is `[vh, vh - height]`, `exit` is `[0, -height]`.
Use the full `cover` or `contain` range in CSS too and put the timing in keyframe percentages, so
both drivers produce the same frames.

## Entering and leaving elements (`@starting-style`)

```css
dialog {
  opacity: 0; translate: 0 12px;
  transition: opacity var(--dur-ui) var(--ease-in), translate var(--dur-ui) var(--ease-in),
    display var(--dur-ui) allow-discrete, overlay var(--dur-ui) allow-discrete;
}
dialog[open] {
  opacity: 1; translate: 0 0;
  transition-timing-function: var(--ease-out-quart);
}
@starting-style { dialog[open] { opacity: 0; translate: 0 12px; } }
@media (prefers-reduced-motion: reduce) { dialog, dialog[open] { transition: none; } }
```

The same pattern works for `[popover]:popover-open` and for elements toggled from `display: none`.
`overlay` keeps a top-layer element on top while it fades out (where supported).

## View Transitions

Same document:

```js
function swap(update) {
  if (!document.startViewTransition || matchMedia('(prefers-reduced-motion: reduce)').matches) {
    update();
    return;
  }
  document.startViewTransition(update);
}
```

Across documents (multi-page sites), in the CSS of both pages:

```css
@media (prefers-reduced-motion: no-preference) {
  @view-transition { navigation: auto; }
}
.product-photo { view-transition-name: product-photo; } /* unique on each page */
::view-transition-old(root), ::view-transition-new(root) { animation-duration: 240ms; }
```

Navigation still works where these are unsupported. In React or Next.js, use React's
`<ViewTransition>` and the `vercel-react-view-transitions` skill.

## Measuring

```js
// LCP, FCP and layout shifts in the page (lab values in headless browsers).
new PerformanceObserver((l) => { for (const e of l.getEntries()) console.log('LCP', e.startTime, e.element); })
  .observe({ type: 'largest-contentful-paint', buffered: true });
new PerformanceObserver((l) => { for (const e of l.getEntries()) if (!e.hadRecentInput) console.log('CLS +', e.value); })
  .observe({ type: 'layout-shift', buffered: true });
```

- `document.getAnimations()` lists every running CSS and WAAPI animation; under reduced motion it
  should be empty once the page has loaded.
- `animation.effect.getComputedTiming().progress` shows where a scroll-driven animation is.
- Headless numbers are lab values. Field data (real users) decides whether the targets are met.
