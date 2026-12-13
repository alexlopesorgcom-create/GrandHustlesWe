---
name: touch-interactions
description: Builds touch and pointer interactions for websites - drag, swipe, pan with inertia, pinch-zoom, two-finger rotate, carousels and sliders, drawing surfaces, long-press and double-tap - on Pointer Events so touch, pen and mouse share one code path. Covers touch-action and page scrolling, pointer capture, multi-touch math, velocity and inertia, thresholds, wheel and trackpad zoom, keyboard and single-pointer alternatives, target sizes, iOS and Android quirks, and Playwright multi-touch testing. Use for any touch, gesture, drag, swipe, pinch, zoom or mobile interaction work.
---

# Touch interactions

Touch is not a mouse with a fat cursor. There is no hover, targets are imprecise, the browser
already owns several gestures (scroll, zoom, back swipe), and more than one pointer can be down.
Build on Pointer Events so touch, pen and mouse share one code path, and leave the browser every
gesture you do not need. If the project has the `gestures` or `mobile-native` skills, use them for
sheets, drawers and native feel; this skill covers the general mechanics.

## Decide who owns each gesture

| Surface | `touch-action` | Why |
|---|---|---|
| Ordinary content | default (`auto`) | the browser scrolls and zooms |
| Horizontal carousel or slider (you own x) | `pan-y` | vertical page scrolling keeps working |
| Vertical drag handle (sheet, reorder grip) | `pan-x` or `none` on the handle only | the rest of the panel still scrolls |
| Pan, zoom or rotate viewer, map, drawing canvas, game | `none` on that element only | you own every gesture inside it |
| Buttons and links | `manipulation` | no double-tap zoom on them |

- The browser reads `touch-action` when a touch starts, from the element and its ancestors. Set it
  in CSS; changing it inside `pointerdown` is too late.
- Never put `touch-action: none` on a page-sized element: touch users could not scroll the page.
- Mobile browsers with `width=device-width` already skip the old 300 ms click delay.

## The pointer pipeline

```js
surface.addEventListener('pointerdown', (e) => {
  if (e.pointerType === 'mouse' && e.button !== 0) return;
  surface.setPointerCapture(e.pointerId);   // keep getting moves outside the element
  pointers.set(e.pointerId, { x: e.clientX - rect.left, y: e.clientY - rect.top });
  rebaseline();                             // a finger was added: restart the gesture from here
});
surface.addEventListener('pointermove', onMove);          // ignore ids that are not in the map
surface.addEventListener('pointerup', onEnd);
surface.addEventListener('pointercancel', onEnd);         // the browser took over: no inertia
surface.addEventListener('lostpointercapture', onEnd);
```

- Keep a `Map` of active pointers and derive the gesture from it: one pointer pans, two pinch and
  rotate. Re-baseline whenever the count changes, so adding or lifting a finger never jumps.
- Read the element's rect at gesture start, not on every move.
- Pointer events can outrun the display: update state in the handlers, render once per frame.
- Drawing: `e.getCoalescedEvents()` gives every sample since the last event and
  `e.getPredictedEvents()` reduces latency where they exist; a 2D context created with
  `{ desynchronized: true }` lowers latency further in Chromium.
- `pointerType` is `mouse`, `pen` or `touch`; `pressure`, `width`, `height` and `isPrimary` are
  there when the hardware reports them.

## Multi-touch math (pan, pinch and rotate in one formula)

At gesture start store the two-finger centroid `c0`, distance `d0`, angle `θ0` and the content
transform (`t0`, `s0`, `a0`, where screen = t + s·R(a)·p). On each move:

```
s1 = clamp(s0 * d1 / d0, minScale, maxScale)
a1 = a0 + (accumulated, wrapped change of θ)     // optional rotation
p  = R(-a0) * (c0 - t0) / s0                     // content point under the fingers at start
t1 = c1 - s1 * R(a1) * p                         // keep it under the fingers now
```

The point under the fingers stays under the fingers. Accumulate the angle in small wrapped steps
(`atan2(sin d, cos d)`) so a twist past 180 degrees does not flip. Zooming at a cursor, a
double-tap point or the center for buttons is the same formula with one point.

## Velocity and inertia

- Velocity from the samples of the last 80-100 ms, not from the last event (its delta is often
  tiny). No fling if the finger rested before lifting.
- Glide: `x += v * dt; v *= Math.exp(-dt / tau)` with `tau` about 0.3 s; stop under ~15 px/s.
- Snap points: project the resting position (`x + v * tau`) and snap to the nearest target, so the
  flick direction is kept.
- A new `pointerdown` stops any glide or animation where it is. Never reset to a start state.
- Reduced motion: no glide, no springy snaps; jump or use a very short ease.

## Thresholds

- Slop: under 8-10 px (touch) or 3-4 px (mouse) a press is still a tap.
- Tap: released within ~300 ms inside the slop. Double tap: a second tap within ~300 ms and ~30 px.
  Only use double tap where a single tap does nothing, or the single tap has to wait.
- Long press: 450-600 ms inside the slop, cancelled by movement, and always with another way to do
  the same thing (a menu button).
- Swipes: lock the axis after the slop by comparing |dx| and |dy|; with `touch-action: pan-y` the
  browser takes vertical drags for you. A release faster than ~0.3-0.5 px/ms counts as a flick
  even when the distance is short.

## Wheel and trackpad

- A plain wheel over a pan and zoom surface scrolls the page. Zoom only on `ctrlKey` wheel events
  (Chrome, Edge and Firefox report trackpad pinch that way) and show a hint ("Ctrl + scroll to
  zoom") otherwise. No scroll traps.
- `{ passive: false }` only on that surface, and `preventDefault()` only for the events you use.
- Normalize `deltaMode` (lines: x16 px, pages: x the viewport height) and clamp each event's
  delta; zoom by `Math.exp(-delta * k)`.
- Safari on macOS has reported trackpad pinch as non-standard `gesturestart` /
  `gesturechange` / `gestureend` events (`scale`, `rotation`) instead. On iOS the same events
  arrive together with pointer events during a touch pinch, so ignore them while touch pointers
  are down. Check on Safari itself.

## Accessibility (required, not optional)

- Every multi-point or path gesture needs a single-pointer alternative, such as buttons (WCAG 2.5.1),
  and every drag needs a way to do it without dragging (2.5.7).
- Keyboard: a focusable surface with a visible focus style; arrow keys move, `+` and `-` zoom,
  `0` resets; describe the keys next to the surface (`aria-describedby`).
- Act on release, not on press, so a touch can be cancelled by sliding away (2.5.2).
- Motion actuation (shake, tilt) needs a UI alternative and a way to turn it off (2.5.4).
  `DeviceOrientationEvent.requestPermission()` on iOS must be called from a user gesture.
- Targets at least 24 x 24 CSS px with spacing (2.5.8); aim for 44-48 px on touch screens.
- No hover-only content: hover effects inside `@media (hover: hover) and (pointer: fine)`.
- Announce state that is not visible to screen readers (zoom level) through a polite live region,
  once the gesture ends, not on every frame.

## Native feel

- Show your own pressed state quickly (`:active`, under 80 ms) and remove the gray flash with
  `-webkit-tap-highlight-color: transparent` on those controls only.
- `user-select: none` and `-webkit-touch-callout: none` on drag surfaces, never on text.
- `overscroll-behavior: contain` on scrollable panels and dialogs stops scroll chaining and
  pull-to-refresh behind them.
- Keep horizontal swipe areas away from the screen edges, where iOS and Android back gestures live.
- Inputs with a font size under 16 px make iOS Safari zoom the page on focus.
- Vibration (`navigator.vibrate`) works only in some browsers (not iOS Safari); never rely on it.

## Performance

- Transform only (`translate`, `scale`, `rotate`), written once per frame; no layout reads inside
  `pointermove`.
- `will-change: transform` only while a gesture runs. Left on permanently, Chrome can keep the
  raster scale the element had when the hint was set, so zoomed content may look soft until the
  hint goes away. Headless screenshots do not show this (they measured the same sharpness either
  way here), so judge zoom sharpness on a real device.

## Testing

- Playwright contexts with `{ hasTouch: true, isMobile: true }`; `page.touchscreen.tap(x, y)` for
  taps; mouse drags with `page.mouse.down/move/up` and `steps`.
- Multi-touch (pinch, rotate) and swipes: CDP `Input.dispatchTouchEvent`. Snippets in
  `references/testing-touch.md`.
- Check: a swipe outside the surface still scrolls the page and one inside does not; a pinch keeps
  the point under the fingers in place; `pointercancel` leaves content where it was; buttons and
  keys do everything gestures do; nothing glides under reduced motion.
- Emulation is not a phone. iOS Safari and Android Chrome differ in scrolling, address bars and
  system gestures; test on real hardware before sign-off and say so when that was not possible.

## Files

- `references/testing-touch.md` - Playwright and CDP code for taps, drags, swipes, pinch and
  rotate, and what to assert.
- `templates/touch-viewer.html` - dependency-free pan, pinch and rotate viewer for an inline SVG:
  pointer capture, centroid math, inertia, Ctrl + wheel and Safari gesture zoom, double tap,
  keyboard and button alternatives, live zoom announcements, `touch-action` only on the surface,
  reduced motion.
