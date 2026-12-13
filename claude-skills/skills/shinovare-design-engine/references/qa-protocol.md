# QA protocol

Nothing is delivered on the strength of "it compiled" or "the page returned 200". Run the checks,
look at the screenshots, and report numbers.

## Order

1. **Project checks first.** Whatever the project defines: typecheck, lint, unit tests, end-to-end
   tests, its audit and performance scripts. In SHINOVARE: `npm run typecheck`, `npm test`,
   `npm run test:e2e`, `node scripts/audit-ui.mjs`, `node scripts/measure-performance.mjs`.
2. **Start the app** the way the project documents it (dev server or production build) in the
   background, and stop that process by its PID when done.
3. **`visual-qa.mjs`** on every page you touched (and the home page).
4. **Look at every screenshot** at 100%: alignment, spacing rhythm, overflow, truncation, contrast,
   focus rings, empty and error states, broken or stretched images, font fallbacks, both themes.
5. **Manual and targeted checks** below, for what automation cannot judge.
6. **Fix and repeat** until there is no blocking finding.

## visual-qa.mjs

```
node <skill>/scripts/visual-qa.mjs --url http://localhost:3000 --paths / /pricing /contact
  [--out <dir>]            report folder (default: a new folder in the system temp directory)
  [--viewports desktop,mobile]
  [--dsf 1]                device scale factor for screenshots (2 for screenshots people will see)
  [--no-reduced]           skip the reduced-motion pass
  [--wait 600]             extra milliseconds after load before checking
  [--timeout 45000]        navigation timeout
  [--max-shot-height 12000] screenshots of longer pages are cut there; the report says so
  [--webgl]                start Chromium with software WebGL (SwiftShader) for pages with canvas or 3D
```

It loads Playwright from the project (then from the script's folder, then `NODE_PATH`), never
installs anything, and only visits the URLs it is given. Run it from the project folder so it also
finds `@axe-core/playwright`; when that package is missing the report says "not installed" and the
run is not an accessibility pass. `--webgl` renders in software: it shows whether canvas and 3D pages
load without errors, not how fast they run.
Per page and viewport it records:

| Check | Severity |
|---|---|
| HTTP status of the page >= 400, uncaught page errors, console errors | blocking |
| Failed or >= 400 requests to the same origin | blocking (other origins: warning) |
| Broken images; images without an `alt` attribute | blocking |
| Buttons, links and form fields without an accessible name | blocking |
| Missing `lang` or `<title>` | blocking |
| Horizontal overflow (with the widest offenders) | blocking |
| Layout shift above 0.1 in the lab while scrolling the page | blocking |
| axe-core violations rated serious or critical (when `@axe-core/playwright` is installed) | blocking |
| Not exactly one `h1`, skipped heading levels | warning |
| Mobile target under 24 x 24 px whose 24 px circle touches another target (WCAG 2.5.8 spacing rule; labels count, links in a sentence excluded) | warning |
| No visible focus style found on the first focusable elements (heuristic) | warning |
| Text still invisible after scrolling the whole page (reveals that never ran) | warning |
| Lab LCP above 2.5 s, read before the script scrolls | warning (lab, not field data) |
| Reduced motion: infinite animations still running, time-based animations after 3 s, a `requestAnimationFrame` loop | warning |

Output: `report.json`, `report.md` and screenshots (full page, desktop and mobile, plus the
reduced-motion pass). Exit code 1 when anything blocking was found.

Limits: it runs Chromium only; it cannot judge taste, copy or whether an animation is pleasant;
lab numbers on a local machine are not field data; heuristics produce false positives, so read each
finding before fixing it.

## Manual and targeted checks

- **Keyboard:** Tab through the page: order follows the layout, focus is always visible, nothing
  traps focus, Escape closes overlays and returns focus, skip link works.
- **Screen reader basics:** landmarks and headings make an outline; controls have names; live
  regions announce changes once. Note when a real screen reader was not used.
- **Forms:** empty submit, invalid values, server error, success; messages say how to fix things.
- **Touch:** the `touch-interactions` tests (page still scrolls, gestures have button and key
  alternatives).
- **Motion:** interrupt every animation halfway (click twice, open and close quickly); reduced
  motion shows the still versions; animations stop off screen (count `requestAnimationFrame`
  callbacks after scrolling away, as the skill templates' tests do).
- **Stress:** long words and translations (German runs about 30% longer), missing images, slow
  network and 4x CPU throttling through CDP (`Network.emulateNetworkConditions`,
  `Emulation.setCPUThrottlingRate`).
- **Browsers and devices:** Chromium is automated here. WebKit and Firefox only if their
  Playwright browsers are already installed (installing them needs authorization). Real iOS and
  Android devices are checked by a person; say so when that has not happened.

## Performance

- Targets (SHINOVARE and a sensible default): LCP <= 2.5 s, INP <= 200 ms, CLS <= 0.1, about 60 FPS
  during animation. They are targets until measured.
- Measure with the project's tools; report lab results as lab results, with device and network
  conditions. Only real-user data shows whether the targets are met in the field.

## Reporting

The shape of the table (the values here are placeholders, not results):

| Check | Result | Evidence | Status |
|---|---|---|---|
| Visual QA, `<n>` pages x 2 viewports | `<n>` blocking, `<n>` warnings (listed) | path to `report.md` | passed / failed |
| Lab LCP, home, mobile | `<value>` | `report.json` | measured (lab) |
| Real iPhone | not done | - | not tested |

Never write "everything works" without the table. List what was not tested and why.
