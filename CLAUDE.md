# SHINOVARE GROUP · instrucciones para Claude

Monorepo con Next.js 16, React 19 y TypeScript. El estado real de cada función está en `docs/STATUS.md`.

## Reglas

- Trabaja solo en la rama `claude/shinovare-project-genesis-ulsneq`. No toques `main` ni producción.
- No despliegues en producción sin autorización expresa del propietario. Los Preview siguen
  `docs/DEPLOYMENT.md`.
- No cambies la seguridad sin autorización:
  - la CSP y las cabeceras (`packages/security/src/http.ts`, `apps/web/proxy.ts`);
  - las sesiones y el CSRF;
  - el RLS y los límites de frecuencia.
- No añadas dependencias, servicios de pago ni recursos externos (scripts, fuentes, CDN) sin
  autorización.
- No inventes clientes, testimonios, cifras ni resultados de pruebas. Usa los estados de
  `docs/STATUS.md`.

## Interfaz

- Lee solo la guía que aplique:
  - diseño: `docs/DESIGN-SYSTEM.md`;
  - movimiento y 3D: `docs/MOTION-ENGINE.md`;
  - rendimiento: `docs/PERFORMANCE.md`.
- Usa los tokens de `packages/design-system`. Las esquinas son chaflanes, no radios.
- El movimiento explica algo y nunca bloquea una tarea.
- Con `prefers-reduced-motion` no hay intro, *parallax* ni 3D animado.
- Lo que está fuera de pantalla no se anima.
- Objetivos: LCP ≤ 2.5 s, INP ≤ 200 ms, CLS ≤ 0.1 y cerca de 60 FPS. Son objetivos: no los des por
  cumplidos sin medirlos (`node scripts/measure-performance.mjs`).
- Antes de terminar, ejecuta:
  - `npm run typecheck`;
  - `npm test`;
  - `npm run test:e2e`;
  - `node scripts/audit-ui.mjs`.

## Skills

Las Skills de `.claude/skills/` son copias de terceros sin modificar, fijadas en un commit de su
repositorio (`docs/SKILLS.md`). No las edites. Usa una sola por tarea y carga solo las referencias que
esa tarea necesite. Nunca cargues los `REFERENCE.md` completos de Vercel.

| Tarea | Skill |
|---|---|
| Crítica o auditoría de una pantalla | `/impeccable critique` · `/impeccable audit` |
| Pulido, maquetación, tipografía o color | `/impeccable polish` · `layout` · `typeset` · `colorize` |
| Revisión con las Web Interface Guidelines | `/web-design-guidelines <archivos>` |
| Detalles de un componente (estados, *tooltips*, *popovers*) | `emil-design-eng` |
| Animación nueva | `animate`; si se mueven varios elementos a la vez: `choreograph` |
| Revisar o mejorar animaciones existentes | `/review-animations` · `improve-animations` |
| Animaciones que saltan o no se pueden interrumpir | `interrupt-ui` |
| Demasiado movimiento | `remove-animations` |
| Transiciones entre páginas o de elementos compartidos | `vercel-react-view-transitions` |
| Efectos Canvas y WebGL | `/impeccable overdrive`, con `animation-performance` |
| Tirones o FPS bajos | `animation-performance` |
| Experiencia móvil web | `mobile-native` · `gestures` · `/impeccable adapt` |
| Saltos de diseño (CLS) | `fix-layout-shift` |
| Rendimiento de React y Next.js | `vercel-react-best-practices` · `/impeccable optimize` |

**Impeccable**

- Lee `PRODUCT.md` y `DESIGN.md`. Si no existen, usa como contexto `docs/DESIGN-SYSTEM.md` y
  `docs/MOTION-ENGINE.md`.
- Ofrece `init` (crea `PRODUCT.md` mediante una entrevista) una sola vez, sin ejecutarlo por tu cuenta.
- Su motor se descarga de GitHub y se verifica con SHA-256 la primera vez que se usa. Si el entorno
  bloquea la descarga, sigue la alternativa que indica la propia Skill.
- `.impeccable/config.json` desactiva la telemetría y el *hook* de diseño. No los actives si el usuario
  no lo pide.
- No uses `live` ni `generate`: piden abrir la CSP a `localhost:8400`.
- Sus subagentes no están instalados. Haz tú mismo la revisión que describe
  `reference/degraded/<revisor>.md`.

**Otras Skills**

- `fix-layout-shift`: Playwright 1.63 y Chromium ya están instalados. No instales navegadores,
  `playwright-core` ni ffmpeg, y no uses `channel: "chrome"`.
- `pick-ui-library` solo propone librerías. Instalar una requiere autorización.

**Skills personales** (`claude-skills/`; se instalan con `bash claude-skills/install.sh`, ver
`claude-skills/README.md`)

- Para crear o rediseñar una página, empieza por `shinovare-design-engine`. Dirige las fases y usa una
  sola Skill en cada una.
- Gráficos: `canvas-2d`, `threejs-webgl`, `glsl-shaders` y `particle-systems`. Movimiento:
  `cinematic-motion`. Táctil: `touch-interactions`.
- Sus plantillas son ejemplos: aquí se usan los tokens de `packages/design-system` y chaflanes.
- Las Skills de GSAP no autorizan a añadir GSAP. GSAP, PixiJS, p5.js, Lenis o cualquier librería
  nueva necesitan autorización, como toda dependencia.
- Las copias de terceros de `claude-skills/skills/` tampoco se editan. Las propias se pueden cambiar;
  después hay que registrar sus huellas como indica el README.
- `deploy-to-vercel` y `vercel-cli-with-tokens`: aquí los despliegues siguen `docs/DEPLOYMENT.md`
  (Preview; producción solo con autorización expresa). Nunca `vercel deploy --temporary` ni
  `vercel env pull`, y nunca se imprime un token: se comprueba que existe con `test -n`.
- `vercel-optimize` solo lee métricas. No contrates complementos de pago que recomiende.
- `brand-guidelines` aplica la marca de Anthropic: no se usa en SHINOVARE ni con clientes.
- `theme-factory` trae temas genéricos: no se usan en SHINOVARE ni con clientes salvo que se pida uno.
- `web-artifacts-builder` y `slack-gif-creator` instalan paquetes (npm o Python) cuando se usan:
  solo con autorización y nunca dentro de este repositorio.
- Las evaluaciones de `mcp-builder` y de `skill-creator` consumen la API o el plan de pago: solo si
  el propietario las pide.
