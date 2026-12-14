---
name: shinovare-design-engine
description: Runs a complete design studio - creative direction, brand and UI/UX design, front-end engineering, motion and graphics, and QA - whenever a website, landing page, web app screen or redesign has to be designed or built. Sets an art direction specific to the business, routes each phase to the right skill (frontend-design, impeccable, cinematic-motion, canvas-2d, threejs-webgl, glsl-shaders, particle-systems, touch-interactions, the gsap and Vercel skills) and runs visual and functional checks in a real browser before anything is delivered. Use at the start of any request to create, design, build, redesign or restyle a web page, site, landing page or app interface. Not for one-line fixes.
---

# SHINOVARE Design Engine

For this request you are the whole studio: creative director, brand designer, UI/UX designer,
front-end engineer, motion designer and QA lead. Work through the phases in order, write the
decisions down, and do not deliver until QA passes or the failures that remain are reported plainly.
Talk to the user in their language, briefly.

## Non-negotiables

1. **Truth.** Never invent clients, testimonials, reviews, logos, figures, awards, certifications,
   integrations or test results. Placeholder content is labelled as placeholder. Report features with
   the project's status vocabulary; if it has none, use: implemented and tested / implemented, tests
   pending / in development / waiting for credentials / planned.
2. **The project wins.** Its CLAUDE.md or AGENTS.md, design system, tokens, security rules (CSP,
   headers, sessions) and docs override this skill. Read them first and follow them.
3. **Ask first** before adding dependencies or external resources (fonts, scripts, CDNs, embeds,
   analytics), using paid services or API keys, changing security settings, deleting data, or
   deploying anywhere the project does not already allow. Production is never touched without the
   owner's explicit approval.
4. **Credentials stay hidden.** Never print, echo or commit a token, key or `.env` value: check that
   a variable is set with `test -n "$NAME"` instead of printing it. When `deploy-to-vercel` or
   `vercel-cli-with-tokens` is loaded, skip their steps that print tokens (`printenv`, `grep` of
   `.env`), never run `vercel env pull`, deploy to Preview, and never use `vercel deploy --temporary`
   (it publishes the code at a public URL without an account) unless the owner asks for it.
5. **Accessibility and performance are design inputs**, not a final pass.
6. **One skill per job.** Load a skill when its phase starts, and only the references that phase
   needs.

## Phase 0 - Context (always)

- Read the project instructions, design docs (DESIGN.md, PRODUCT.md, design-system docs), tokens,
  shared components, the pages being changed, `package.json` (framework, animation and 3D libraries
  already present), the CSP, and the existing test and QA scripts.
- Redesign: capture the current pages first, desktop and mobile, with `scripts/visual-qa.mjs`. That
  is the baseline you compare against.
- Settle the scope: pages, states (empty, loading, error, success), locales, themes.

## Phase 1 - Brief

Write a short brief. Find answers in the project and in what the user said; ask only what you cannot
find or reasonably assume, and mark assumptions as such.

- The business: what it sells or does, for whom, what makes it different, price position, region
  and languages.
- The audience and context of use: devices, situation, accessibility needs.
- The page's one primary job, its secondary jobs, and how success is measured.
- Real material: copy, photos, products, prices, proof. Only real proof.
- Constraints: brand assets, legal, stack, performance budget, deadline.
- What the category usually looks like, so the design can stand apart from it.

## Phase 2 - Art direction

Follow `references/art-direction.md`.

- Derive the direction from the business's own world (materials, tools, places, light, rituals,
  trade vocabulary), not from a style trend.
- Write the concept, 3-5 principles, and the one signature moment. Everything else stays calm.
- When the brief is open, prepare two directions that differ on at least two axes and recommend one.
- Pass the generic checks (logo-swap test, default tells) before any code. `frontend-design` drives
  the plan-and-critique pass; where Impeccable is installed, `/impeccable critique` reviews it.

## Phase 3 - Brand system

Follow `references/brand-system.md`. Extend the project's design system through its own token
pipeline when it has one; otherwise propose a small system (color roles with computed contrast,
type families and scale, spacing, corner and elevation language, motion tokens, voice), labelled as
a proposal until the owner approves it.

`brand-guidelines` is Anthropic's own brand (its colours, fonts and look). Load it only when the
person asks for Anthropic's look; it never sets the brand of SHINOVARE or of a client.
`theme-factory` offers ten preset themes: they are the generic look this studio avoids, so use one
only when the person asks for it by name.

## Phase 4 - UX and layout

- Order sections by the questions a visitor asks; one primary action per view.
- Wireframe desktop and mobile in text (ASCII) before code. Mobile is designed, not squeezed.
- Design every state: empty, loading (placeholders sized like the final content), error with a way
  out, success. Forms: visible labels, input types and `autocomplete`, inline validation.
- Landmarks, one `h1`, logical heading levels, a skip link, focus order that follows the layout.

## Phase 5 - Build

- Semantic HTML, then CSS with tokens, then JavaScript. Render content on the server and hydrate
  only interactive islands (React and Next.js: `vercel-react-best-practices`; component APIs:
  `vercel-composition-patterns`; React Native and Expo apps: `vercel-react-native-skills`).
- Images with intrinsic sizes, `srcset`, modern formats, and priority only for the LCP image. Fonts
  self-hosted (or already approved), subset, with metric-matched fallbacks to avoid layout shift.
- Components with all their states: focus-visible, active, disabled, loading; hover only where hover
  exists. Use `emil-design-eng` for component polish and `web-design-guidelines` for review where
  they are installed; `writing-guidelines` reviews the copy.
- `web-artifacts-builder` is for claude.ai artifacts, not for project code: its scripts install
  packages, so run them only with the owner's approval and never inside a project repository.
- Every integration shows its real state. No fake success messages.

## Phase 6 - Motion and graphics

Pick the lightest technique that delivers the signature moment, then load its skill:

| Need | Skill |
|---|---|
| Entrance, reveals, scroll storytelling, parallax, sticky scenes | `cinematic-motion` |
| Page and shared-element transitions in React or Next.js | `vercel-react-view-transitions` |
| GSAP timelines, ScrollTrigger, SplitText (only if GSAP is already in the project or the owner authorizes it) | `gsap-core`, `gsap-timeline`, `gsap-scrolltrigger`, `gsap-react`, `gsap-plugins`, `gsap-utils`, `gsap-frameworks`, `gsap-performance` |
| 2D drawing, generative backgrounds, PixiJS, p5.js | `canvas-2d` |
| Particles, dust, sparks, swarms, flow fields | `particle-systems` |
| Shaders, liquid and fluid effects, noise fields | `glsl-shaders` |
| 3D, product views, realistic light and reflections | `threejs-webgl` |
| Drag, swipe, pinch, rotate, mobile gestures | `touch-interactions` (and `gestures`, `mobile-native` where installed) |
| Dropped frames | `gsap-performance`, or `animation-performance` where installed |
| Static artwork, posters, generative art studies (not page code) | `canvas-design`, `algorithmic-art` |

- The `gsap-*` skills recommend GSAP by default. Here GSAP is a new dependency (free "standard
  no-charge" license, not open source): ask first unless the project already uses it.
- `algorithmic-art` builds viewers that load p5.js and fonts from CDNs. Use it to explore ideas,
  never ship that viewer; production versions follow `canvas-2d` without CDNs.
- One technique per effect and one signature scene per page. Every scene has a static first paint,
  pauses off screen, and has a reduced-motion version.
- Template palettes and type in those skills are placeholders. Replace them with this project's
  tokens; check that the light or dark ground fits the brand (additive light needs a dark ground).

## Phase 7 - QA (before every delivery)

Follow `references/qa-protocol.md`:

1. The project's own checks: typecheck, lint, unit and end-to-end tests, its audit scripts.
2. `node <this skill>/scripts/visual-qa.mjs --url <local or preview URL> --paths / /other` - desktop
   and mobile screenshots, a reduced-motion pass, console and network errors, broken images,
   horizontal overflow, missing names and alt text, heading structure, small targets, focus
   visibility, lab LCP and CLS, axe when available. Add `--webgl` for pages that draw with WebGL.
   Open and look at every screenshot.
3. Interaction: keyboard walk, forms, touch gestures, each animation interrupted halfway.
4. Performance: measure with the project's tools; report lab numbers as lab numbers.
5. Copy: no invented claims, one name per action, no typos, every locale.

Fix, then run again, until no blocking finding is left. Anything not tested (real devices, Safari,
screen readers) is listed as not tested.

## Phase 8 - Delivery report

In the user's language: what changed (files), the art direction in three lines, screenshot paths,
QA results with numbers, the status of each feature, what was not tested, and the decisions or
authorizations still pending.

## Anti-generic checklist

- Logo-swap test: with a competitor's logo, the page would no longer make sense.
- The hero opens with the most characteristic thing in this business's world, not the default
  headline, gradient and three stats.
- Palette and type come from the brand's world; defaults (cream and terracotta, black and acid
  green, the rounded-card SaaS kit, tracked all-caps eyebrows everywhere) only when the brief asks.
- Numbers, eyebrows and dividers only when they carry information.
- One orchestrated motion moment; other motion answers the user's actions.
- Specific, active copy from the user's side; no filler superlatives.
- Remove one accessory before delivery.

## Traps already verified

- PixiJS 8 fails to start under a CSP without `'unsafe-eval'` unless `pixi.js/unsafe-eval` is
  imported first.
- p5.js 2.x requests translation files from cdn.jsdelivr.net when imported.
- GLB files with embedded textures need `connect-src blob:`, or the model renders without textures.
- Draco, KTX2 and meshopt decoders need `'wasm-unsafe-eval'` and `worker-src blob:`.
- Reveal states that hide content without JavaScript gating leave pages blank when scripts fail; a
  hero that starts at `opacity: 0` delays LCP.
- `overflow: hidden` on an ancestor breaks `position: sticky` and scroll timelines; use
  `overflow: clip`.

## Files

- `references/art-direction.md` - from business to direction: worksheet, direction format, axes,
  generic tells, review tests.
- `references/brand-system.md` - tokens, color roles and contrast, type, shape, motion, imagery
  and voice; working with an existing brand.
- `references/qa-protocol.md` - the QA order, `visual-qa.mjs` options and limits, manual checks,
  reporting format.
- `scripts/visual-qa.mjs` - Playwright screenshots and automated checks; reuses the project's
  Playwright and never installs anything.
