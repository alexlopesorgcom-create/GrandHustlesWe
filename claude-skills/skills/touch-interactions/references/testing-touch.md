# Testing touch and pointer interactions

Emulation proves the logic, not the feel. Run these checks in CI, then try the interaction on a
real iPhone and a real Android phone before sign-off; say so in the report when that was not
possible.

## Contexts

```js
// Phone-like context: touch events, mobile viewport, no hover.
const phone = await browser.newContext({
  viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true,
  reducedMotion: 'no-preference',
});
// Or a device descriptor: const { devices } = require('playwright'); devices['Pixel 7']
// The same checks again with reducedMotion: 'reduce'.
```

Playwright's own touch API is `page.touchscreen.tap(x, y)` (it needs `hasTouch: true`). Anything
with movement or more than one finger goes through the Chrome DevTools Protocol.

## Mouse drags and flicks

```js
await page.mouse.move(x, y);
await page.mouse.down();
await page.mouse.move(x + 120, y + 60, { steps: 12 });
await page.waitForTimeout(150);   // rest before release: there must be no glide
await page.mouse.up();

await page.mouse.down();
await page.mouse.move(x - 150, y, { steps: 6 }); // fast: a flick
await page.mouse.up();                          // with motion it glides on; with reduced motion it stops
```

`page.mouse.wheel(dx, dy)` while `page.keyboard.down('Control')` is held produces Ctrl + wheel,
the way Chromium reports a trackpad pinch.

## Touch through CDP (swipes, pinch, rotate)

```js
const cdp = await context.newCDPSession(page);
const touch = (type, points) => cdp.send('Input.dispatchTouchEvent', {
  type, // 'touchStart' | 'touchMove' | 'touchEnd' | 'touchCancel'
  touchPoints: points.map(([x, y], i) => ({ x, y, id: i + 1 })),
});

// Pinch out: two fingers from 100 px to 200 px apart around (cx, cy).
await touch('touchStart', [[cx - 50, cy], [cx + 50, cy]]);
for (let i = 1; i <= 10; i++) {
  await touch('touchMove', [[cx - 50 - i * 5, cy], [cx + 50 + i * 5, cy]]);
  await page.waitForTimeout(16); // about one frame between moves
}
await touch('touchEnd', []);     // touchEnd and touchCancel take no points

// Rotate: keep the distance, turn the pair around the center.
const pair = (deg, r = 70) => {
  const a = (deg * Math.PI) / 180;
  return [[cx - r * Math.cos(a), cy - r * Math.sin(a)], [cx + r * Math.cos(a), cy + r * Math.sin(a)]];
};
await touch('touchStart', pair(0));
for (let i = 1; i <= 10; i++) { await touch('touchMove', pair(i * 3)); await page.waitForTimeout(16); }
await touch('touchEnd', []);

// Swipe up from a point outside the interactive surface: the page should scroll.
await touch('touchStart', [[195, y0]]);
for (let i = 1; i <= 10; i++) { await touch('touchMove', [[195, y0 - i * 20]]); await page.waitForTimeout(16); }
await touch('touchEnd', []);
```

These events go through Chromium's input pipeline, so `touch-action`, pointer events and page
scrolling behave as they would for a finger on Android Chrome (not iOS Safari).

## What to assert

| Check | How |
|---|---|
| Pinch keeps the point under the fingers | read the transform (`new DOMMatrix(getComputedStyle(el).transform)`), map the centroid back to content coordinates before and after: the difference stays under ~1 px |
| Scale follows finger distance | 100 px -> 200 px apart gives a ratio of 2 (unless clamped) |
| Rotation follows the twist, without flipping past 180 degrees | angle from `atan2(m.b, m.a)` |
| Only the surface owns gestures | a one-finger drag inside changes the transform and leaves `scrollY` alone; a swipe outside changes `scrollY` |
| No glide after resting, glide after a flick, none under reduced motion | compare the transform right after release with 500-700 ms later |
| `pointercancel` keeps the current position | dispatch `touchCancel` mid-gesture and compare |
| Plain wheel does not trap the page | `page.mouse.wheel(0, 200)` over the surface still changes `scrollY` |
| Keys and buttons cover every gesture | arrows, `+`, `-`, `0`, R and every button change the transform as expected |
| Buttons are named and big enough | `getByRole('button', { name })`, bounding boxes at least 44 x 44 px |
| Zoom level is announced once it settles | text of the `aria-live` region after ~0.5 s |
| No console errors, no horizontal overflow at 390 px | console and `pageerror` listeners; `scrollWidth - innerWidth === 0` |

Positions drift when the page scrolls (Playwright scrolls elements into view before clicking).
Scroll back to the top and read bounding boxes again before each coordinate-based step.

## On real devices

- iOS Safari: pinch on the surface must not zoom the page; edge swipes still go back; the address
  bar collapsing does not resize anything that is sized in `svh`.
- Android Chrome: pull-to-refresh does not start from the surface; a fast flick glides smoothly.
- Both: tap targets are comfortable with a thumb, the pressed state shows immediately, and long
  presses do not open the system menu on the surface.
