# Art direction: from the business to a direction

A direction is a set of decisions that only make sense for this business. If it would fit any
company in the category, it is a style, not a direction.

## 1. Worksheet (answer before designing)

| Question | Why it matters |
|---|---|
| What physical or cultural world does the business live in? Materials, tools, places, light, sounds, smells, rituals, the words insiders use. | This is where distinctive color, texture, type and motion come from. |
| What does the customer feel before they arrive and after they succeed? | The page moves people from the first state to the second. |
| What does the category always look like? List three competitors' common moves. | Keep the conventions that build trust (prices, contact, proof); break the ones that are just habit. |
| What is genuinely different about this business? Only facts the owner gave you. | The signature moment should show this, not claim it. |
| Who is the hardest visitor to serve (small phone, slow network, older eyes, screen reader, second language)? | Design for them first; everyone else benefits. |
| What real material exists (photos, products, process, people who agreed to appear)? | Directions built on assets that do not exist cannot ship. |

## 2. The direction (write it in this format)

```
Concept      One paragraph: the idea, in the business's own vocabulary.
Principles   3-5 rules specific to this brand ("Show the grain of the wood before the price").
Signature    The one memorable moment, where it lives, and what it explains.
Palette      4-6 named colors with hex values and roles (ground, ink, accent, support, status).
Type         Families (already licensed or system), roles, scale, special treatments.
Layout       Concept in one sentence + ASCII wireframes for desktop and mobile; alignment.
Imagery      Photography, illustration, typography-led, 3D or none; light, framing, sourcing.
Motion       Tempo, easing, distances; what moves, what never moves; reduced-motion version.
Graphics     Technique and skill for the signature moment, with its cost (JS, GPU, effort).
Voice        Three adjectives, two example lines, words to avoid.
```

## 3. Axes to vary

Two directions for the same brief must differ on at least two axes:

| Axis | Range |
|---|---|
| Temperature | cold and mineral ... warm and organic |
| Contrast | quiet, low contrast ... graphic, high contrast |
| Density | airy, few elements ... dense, catalog-like |
| Geometry | chamfered or square ... soft radii ... organic, hand-drawn |
| Type voice | grotesque, humanist, geometric, serif (old-style, modern, slab), mono, display |
| Rhythm | strict grid ... asymmetric ... editorial, magazine-like |
| Imagery | photographic ... illustrative ... typographic ... 3D or generative |
| Motion | still ... precise and quick ... fluid and slow ... playful |

## 4. How the method plays out (examples of reasoning, not templates)

- **A neighborhood bakery.** World: flour dust, early light, paper bags, chalkboard prices, the
  queue at 7 a.m. Direction A, "First batch": warm off-white like flour, crust browns, a humanist
  serif, photography in low morning light, one slow steam-like reveal of today's bread. Direction B,
  "Bulletin": the chalkboard and handwritten price cards as the system, dense and friendly, no
  photography above the fold, motion only on the daily-menu change. Same business, two real choices.
- **An industrial pump manufacturer.** World: cast iron, flow, pressure curves, technical drawings,
  service engineers. Direction: drawing-sheet grid, a precise grotesque, steel and safety-orange
  from the actual products, a cutaway 3D pump whose flow animates only while the visitor drags the
  pressure slider (the motion explains the product). Proof: real certifications, with documents.
- **A wellness studio.** World: breath, water, linen, quiet rooms. Avoid the default spa palette;
  take the colors from the actual space (photograph it), slow motion with long ease-outs, and let
  the class schedule (the real task) be the clearest element on the page.

## 5. Generic tells to avoid (unless the brief asks for them)

- The `frontend-design` list: cream background with serif and terracotta; near-black with one acid
  accent; broadsheet hairlines everywhere; identical rounded cards with the same soft shadow;
  tracked all-caps eyebrows above every heading; middle-dot meta strings; arrows appended to every
  button.
- Hero: headline, subline, two buttons, gradient blob, and three big statistics.
- A "trusted by" logo wall without permission to show those logos. Invented testimonials. Stock
  photos presented as the team.
- Purple-to-blue gradients, glass panels everywhere, emoji bullets, a feature grid of three icon
  cards for every section.
- Copy such as "Revolutionize your workflow" or "Unlock the power of", with no concrete noun.
- Fade-and-slide on every section; hover lifts on every card.

## 6. Review tests (run on the plan, then on screenshots)

- **Logo swap.** Replace the logo with a competitor's: if nothing feels wrong, start over on the
  axis that is most generic.
- **Five seconds.** A stranger can say what this is, who it is for, and what to do next.
- **Squint.** Blur the screenshot: the hierarchy (one primary action, one focal point) survives.
- **Motion off.** With reduced motion, the page still tells the story.
- **Small phone.** At 360-390 px the signature moment still works or has a designed alternative.
- **Remove one accessory.** Cut the decoration that does the least work.

## 7. Presenting directions

For each direction: the concept paragraph, palette and type samples (rendered, not described), one
hero mock (desktop and mobile screenshots), the signature moment described in one sentence, and the
cost (dependencies, performance risk, assets needed). Recommend one, say why, and ask the owner to
choose before building the rest.
