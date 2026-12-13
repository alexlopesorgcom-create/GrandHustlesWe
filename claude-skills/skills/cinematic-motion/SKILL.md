---
name: cinematic-motion
description: Directs cinematic motion for websites - hero intros and entrance sequences, scroll reveals, scroll-synced storytelling, sticky or pinned scenes, parallax, split-text reveals, page and view transitions - with native CSS (scroll-driven animations, @starting-style, view transitions), the Web Animations API, or GSAP when the project already has it. Covers storyboarding, timing and easing, choreography, LCP-safe intros, reduced motion, performance and testing. Use for entrance animations, intros, scroll animations, parallax, scrollytelling, sticky sections or any request for cinematic or premium motion.
---

# Cinematic motion

Cinematic does not mean that everything moves. A film holds still shots and moves the camera on
purpose. Pick the one moment per page that deserves a sequence (usually the hero or one story
section) and keep everything else calm and quick.

## Write the shot list before the code

Put the sequence in a table, then implement the table. If the page is not usable within about
1.2 s, cut beats.

| Beat | Element | Property | From -> to | Start | Duration | Easing |
|---|---|---|---|---|---|---|
| Light comes up | glow behind the title | opacity, scale | 0, 0.85 -> 1, 1 | 0 ms | 1200 ms | expo-out |
| Camera settles | hero group (title included) | scale | 1.04 -> 1 | 0 ms | 1400 ms | expo-out |
| Supporting text | lede, then button | opacity, translate | 0, 12px -> 1, 0 | 150 / 250 ms | 600 ms | quart-out |
| Rule draws | divider | scaleX | 0 -> 1 | 300 ms | 900 ms | expo-out |

## Triggered or scrubbed: decide per effect

- **Triggered**: plays in time when something happens (load, enters view, click). Entrances,
  reveals, state changes. Play once; reversing on exit flickers.
- **Scrubbed**: progress equals scroll position. Parallax, progress bars, sticky story scenes, a
  3D camera path. Timing is `linear`; shape the motion in the keyframe percentages.

## Tool ladder (use the first one that does the job)

1. CSS transitions and keyframes. `@starting-style` plus `transition-behavior: allow-discrete`
   for elements that appear (dialogs, popovers, `display: none` toggles).
2. CSS scroll-driven animations: `animation-timeline: scroll() | view() | --name` with
   `animation-range`. Transform and opacity run off the main thread in Chromium. Chromium and
   Safari 26+ ship them; Firefox had them only behind a flag when this was written, so check
   current support, gate them (`@supports (animation-timeline: view())`) and keep a fallback.
3. Web Animations API (`element.animate`): sequences driven by state, interruptible
   (`reverse()`, `cancel()`, `commitStyles()`), awaitable (`finished`), and `ScrollTimeline` /
   `ViewTimeline` objects.
4. View Transitions for state and page changes: `document.startViewTransition()` in one document,
   `@view-transition { navigation: auto; }` across documents. React or Next.js:
   `vercel-react-view-transitions`.
5. GSAP (timelines, ScrollTrigger, SplitText) only when the project already depends on it or the
   owner authorizes adding it (free "standard no-charge" license, not an open-source license). Then
   follow the `gsap-*` skills and wrap everything in `gsap.matchMedia()` for reduced motion.
6. Smooth-scroll libraries (Lenis, ScrollSmoother) change how the whole page scrolls (wheel,
   keyboard, anchors, find in page). Only when asked for, with authorization, never on app or
   content-heavy pages, and off under reduced motion.
7. Canvas and WebGL scenes: `canvas-2d`, `threejs-webgl`, `glsl-shaders`, `particle-systems`.

## Timing and easing

Keep these as tokens next to the design tokens, not as magic numbers in components:

```css
:root {
  --ease-out-quart: cubic-bezier(0.25, 1, 0.5, 1);  /* UI entrances */
  --ease-out-expo: cubic-bezier(0.16, 1, 0.3, 1);   /* settles, long reveals */
  --ease-in-out: cubic-bezier(0.65, 0, 0.35, 1);    /* moving between two on-screen states */
  --ease-in: cubic-bezier(0.5, 0, 0.75, 0);         /* exits */
  --dur-ui: 220ms;
  --dur-reveal: 700ms;
  --dur-scene: 1200ms;
}
```

- Entrances ease out; exits ease in and take about two thirds of the entrance; moves between two
  visible states ease in-out. Input feedback 100-250 ms, reveals 500-800 ms.
- Stagger 40-90 ms and cap it: after 6-8 items the rest arrive together.
- Short distances: 8-32 px for text. Nothing flies in from off screen.
- Overshoot and springs suit playful brands. CSS `linear()` can carry a spring curve; check support.
- Ambient loops that last more than 5 s next to other content need a pause control (WCAG 2.2.2)
  and must stop off screen.

## Choreography

- One focal motion at a time. Supporting elements follow in reading order and never compete.
- Same direction for the same meaning: content rises from below, panels come from their edge.
- After the sequence, hold. Only deliberate ambient layers keep moving.
- Camera language in CSS: settle (scale 1.04 -> 1), push in (scale up while scrolling), depth
  (layers drift at different rates), rack focus (blur a background layer, small areas only),
  masked reveals (`clip-path: inset()` or a clipping parent).
- Motion personality follows the brand: luxury is slow, quiet and short in distance; technical is
  crisp and exact; playful overshoots; editorial reveals text line by line.

## The LCP rule

The hero title or hero image is usually the Largest Contentful Paint element, and Chrome skips
elements with `opacity: 0` as LCP candidates. An intro that starts the title invisible, or waits
for JavaScript or hydration to show it, delays LCP and leaves a blank hero on slow phones.

- Paint the hero text and image at first paint. Animate their `transform` (settle, slight rise)
  or animate the elements around them.
- Never let visibility depend on JavaScript. Hidden initial states apply only under a class set
  by an inline script in `<head>` (`<html class="js">`) and only inside
  `@media (prefers-reduced-motion: no-preference)`. No JavaScript, print and reduced motion show
  everything.
- A masked reveal of the title is acceptable only when the brand asks for it and LCP is measured
  before and after (`node scripts/measure-performance.mjs` in SHINOVARE projects). Report the
  numbers.

## Scroll reveals

- IntersectionObserver with `rootMargin: '0px 0px -12% 0px'`; add a class, then `unobserve`.
- `transform` and `opacity` only, so reveals never shift layout (CLS).
- Elements already in view reveal at once (the observer reports them on `observe`).
- Reveal blocks, not every paragraph. A page where everything fades in feels slow.

## Scroll-synced scenes

- Sticky storytelling: a tall section, a `position: sticky; top: 0; height: 100svh` stage, and
  the steps as real text in reading order. Use `svh`, not `dvh`, for sticky heights: `dvh`
  changes while the mobile toolbar moves.
- CSS: `view-timeline: --story block` on the section; descendants use
  `animation-timeline: --story; animation-range: contain`.
- One set of keyframes, two drivers: with scroll timelines the browser drives them; without, pause
  the same animations and scrub them with a negative delay,
  `animation-play-state: paused; animation-delay: calc(var(--p) * -1s)`, writing `--p` from one
  passive, rAF-throttled scroll handler. Use the full `cover` or `contain` range and put the
  timing in the keyframe percentages so both drivers match. `templates/scroll-story.html` does
  exactly this.
- `overflow: hidden` on an ancestor turns it into a scroll container and breaks both `view()`
  timelines and `position: sticky`. Use `overflow: clip`.
- Pinning with GSAP: `pin` and `scrub`, see `gsap-scrolltrigger`.
- Horizontal sections must be driven by vertical scroll, reachable by keyboard and screen readers,
  and checked for overflow on phones.

## Split text

Splitting into spans can make screen readers spell words out. Keep one accessible copy: a visually
hidden full sentence plus `aria-hidden="true"` on the split copy (works on any element and is
translated by page translators), or `aria-label` on a heading. Split body text by words, only
short display text by letters. Lines must be re-split on resize. GSAP SplitText (`aria: 'auto'`)
handles this when GSAP is in the project.

## Reduced motion

- All motion lives inside `@media (prefers-reduced-motion: no-preference)` in CSS, or behind a
  live `matchMedia('(prefers-reduced-motion: reduce)')` check in JavaScript that also listens for
  changes.
- Under `reduce`: no intro, no parallax, no scrubbed 3D, no smooth scrolling, no autoplaying
  loops. Reveals are instant (or opacity fades under 200 ms), scenes show their final composed
  state, and all content is visible.
- Project rules can be stricter; SHINOVARE allows no intro, parallax or animated 3D. Follow them.

## Performance

- Animate `transform` and `opacity`; `filter` only on small areas. Never `top`, `left`, `width`,
  `height` or `margin`.
- `will-change` just before an animation and removed after; never on dozens of elements.
- `clip-path`, masks and large blurs cost paint or raster time. Profile them
  (`animation-performance` skill).
- Scroll handlers: passive, one per page, rAF-throttled, read every rect first and then write
  every style. Nothing runs while the page is not scrolling.
- Video as motion: muted, `playsinline`, a poster, `preload="metadata"`, paused off screen and
  under reduced motion, with controls.

## Testing (Playwright)

- `reducedMotion: 'reduce'`: every revealed element has computed opacity 1 and no transform
  without scrolling, and `document.getAnimations()` has nothing running.
- Motion allowed: an element below the fold starts hidden and is visible about a second after it
  is scrolled into view; scrubbed values change with scroll; once the intro ends only
  scroll-linked animations remain.
- The LCP element is the hero text or image and its time is close to FCP (PerformanceObserver
  `largest-contentful-paint`); layout-shift entries stay at 0 while scrolling the whole page.
- Force the fallback too (stub `CSS.supports` in an init script) so browsers without scroll
  timelines are covered.
- At 390 px wide: no horizontal overflow and the sticky stage fits.

## Files

- `references/scroll-driven.md` - scroll and view timelines, ranges, named timelines and scope,
  WAAPI timelines, fallback formulas, `@starting-style`, View Transitions, measuring.
- `templates/scroll-story.html` - dependency-free page: LCP-safe hero intro, observer reveals
  with a capped stagger, an accessible split-text heading, a sticky CSS 3D scene, a parallax band
  and a reading-progress bar driven by CSS scroll timelines with a JavaScript fallback, and a
  complete reduced-motion path.
