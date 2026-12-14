# Skills de Claude Code — qué hay, de dónde viene y cómo se usa

Revisadas e instaladas el 2026-12-13 en la rama `claude/shinovare-project-genesis-ulsneq`.

En `.claude/skills/` hay 16 Skills de tres repositorios públicos. Son copias sin modificar y cada una
está fijada en un commit. Solo se añadieron archivos de licencia y atribución.
`.claude/skills/skills.lock.json` guarda la huella SHA-256 de cada archivo. `npm run skills:verify`
comprueba que nada ha cambiado.

**Estado:** IMPLEMENTADO, PENDIENTE DE PRUEBAS.

| Ya verificado | Falta |
|---|---|
| Archivos, huellas, licencias y metadatos | Usarlas en una tarea real |
| Las acepta el validador de Claude Code | Ejecutar el motor de Impeccable |

## Qué se instaló

| Skill | Origen | Licencia | Para qué |
|---|---|---|---|
| `impeccable` | pbakaus/impeccable @ `6a5c946` (Skill 4.13.8, motor 0.1.42) | Apache-2.0 | 24 comandos de diseño: `critique`, `audit`, `polish`, `layout`, `typeset`, `colorize`, `animate`, `adapt`, `optimize`, `overdrive`… |
| `emil-design-eng` | emilkowalski/skills @ `8191efe` | MIT | Detalles de componentes: estados, *popovers*, *tooltips*, *clip-path* |
| `animate` | ídem | MIT | Crear una animación: propósito, propiedades, curva, duración, interrupción, salida |
| `choreograph` | ídem | MIT | Varios elementos que se mueven juntos: entradas escalonadas, cambios de vista |
| `review-animations` | ídem | MIT | Revisión estricta de animaciones (solo con `/review-animations`) |
| `improve-animations` | ídem | MIT | Auditoría del movimiento y planes de mejora, sin editar código |
| `interrupt-ui` | ídem | MIT | Animaciones que saltan, se reinician o bloquean clics |
| `remove-animations` | ídem | MIT | Quitar el movimiento que no aporta |
| `animation-performance` | ídem | MIT | Mantener 60 FPS: propiedades del compositor, hilo principal, `requestAnimationFrame` |
| `fix-layout-shift` | ídem | MIT | Encontrar y corregir saltos de diseño (CLS) en móvil y escritorio |
| `mobile-native` | ídem | MIT | Que la web se sienta nativa en el teléfono: 100vh, zoom de campos, *notch*, toques |
| `gestures` | ídem | MIT | Arrastrar, deslizar y hojas que siguen el dedo |
| `pick-ui-library` | ídem | MIT | Propone librerías (solo con `/pick-ui-library`). Se incluye porque `animate` y `gestures` la enlazan |
| `vercel-react-best-practices` | vercel-labs/agent-skills @ `18e8440` | MIT | Rendimiento de React y Next.js: cascadas, *bundle*, renderizado (70 reglas) |
| `vercel-react-view-transitions` | ídem | MIT | Transiciones entre páginas y de elementos compartidos con `<ViewTransition>` |
| `web-design-guidelines` | ídem | MIT | Revisión de código con las Web Interface Guidelines, con salida `archivo:línea` |

Para Canvas y WebGL, `/impeccable overdrive` cubre los efectos ambiciosos (*shaders*, WebGL, WebGPU,
OffscreenCanvas) y `animation-performance` cubre el presupuesto de cada fotograma. Las reglas del
proyecto siguen en [MOTION-ENGINE.md](MOTION-ENGINE.md): pausa fuera de pantalla, niveles de calidad y
movimiento reducido.

## Cómo activarlas

Abre la sesión de Claude Code en este repositorio. Claude Code carga las Skills de `.claude/skills/` al
empezar. Una sesión que ya estaba abierta antes de instalarlas puede no verlas hasta reiniciarse.

- **Automáticamente.** Al empezar, Claude solo lee el nombre y la descripción de cada Skill: unos
  8.000 caracteres en total, como mucho unos 2.000 tokens. El contenido completo se carga cuando la
  tarea encaja. `CLAUDE.md` indica qué Skill usar en cada tarea, para no cargar varias a la vez.
- **A mano.** Escribe `/` y el nombre. Ejemplos:
  - `/impeccable critique la portada`
  - `/impeccable audit apps/web/components/flora`
  - `/impeccable animate la entrada del ramo`
  - `/impeccable adapt el editor de Flora en el teléfono`
  - `/impeccable optimize la escena 3D`
  - `/review-animations apps/web/components/signature`
  - `/web-design-guidelines apps/web/app/(es)/page.tsx`
  - `/vercel-react-view-transitions transición entre la portada y Flora`
  - `/fix-layout-shift`
- **Solo a mano.** `review-animations` y `pick-ui-library` no se activan solas.
- **Sin argumento.** `/impeccable` muestra su menú de comandos y no ejecuta nada.

Primer paso recomendado, cuando quieras empezar a diseñar: `/impeccable init`. Hace una entrevista
breve y crea `PRODUCT.md`, el contexto de marca que Impeccable usa en cada comando. Después,
`/impeccable document` genera `DESIGN.md` a partir del código. Ninguno de los dos se ha ejecutado
todavía.

## Configuración para SHINOVARE

| Archivo | Qué hace |
|---|---|
| `CLAUDE.md` | Reglas del proyecto, guía de interfaz y tabla de qué Skill usar en cada tarea |
| `.impeccable/config.json` | `"telemetry": false` y `"hook": {"enabled": false}` |
| `.gitignore` | Excluye `.claude/settings.local.json` y `.impeccable/config.local.json`, que son estado local |
| `.vercelignore` | Los despliegues no suben `.claude/`, `.impeccable/` ni `CLAUDE.md` |
| `.gitattributes` | Las Skills se guardan byte a byte, sin convertir finales de línea, para que sus huellas y el lanzador `sh` sirvan en cualquier sistema |

`.impeccable/config.json` desactiva dos cosas:

- **La telemetría de Impeccable.** Sin ese ajuste, el motor la activa por defecto y lo anota en el
  proyecto.
- **El *hook* de diseño.** Revisaría cada archivo de interfaz editado y añadiría sus resultados a la
  conversación. Se puede activar con `/impeccable hooks on`, que escribe en
  `.claude/settings.local.json`.

No se modificó ninguna configuración de seguridad: la CSP, las cabeceras, las sesiones y los
permisos de Claude Code siguen igual.

## Revisión de seguridad y licencias

Para cada repositorio se leyeron las instrucciones oficiales y la licencia. También se revisaron:

- el texto completo de cada `SKILL.md` instalado;
- los scripts;
- las llamadas de red;
- lo que escribe cada Skill;
- instrucciones ocultas: órdenes de ignorar indicaciones, de exfiltrar datos o de ocultar algo al
  usuario.

No se ejecutó código de ninguno de los repositorios: no se usó `npx impeccable install` ni
`npx skills add`, y la copia se hizo con `cp` desde el clon.

### Impeccable (pbakaus/impeccable)

- **Licencia.** Apache-2.0. Se copiaron `LICENSE` y `NOTICE.md` junto a la Skill.
- **Contenido.** `SKILL.md`, 49 guías de referencia y la carpeta `scripts/`. Las guías se cargan
  solo para el comando que se usa. `scripts/` contiene el lanzador, los JS del modo *live* y un
  índice de fuentes.
- **Qué ejecuta.** Cada comando pasa por `scripts/impeccable`, un lanzador `sh` que ejecuta el motor
  nativo de Impeccable.
  - La primera vez descarga el binario desde las Releases de GitHub del proyecto (`engine-v0.1.42`)
    a `~/.impeccable/bin/0.1.42/`.
  - Antes de ejecutarlo comprueba su SHA-256 con `scripts/engine-checksums.txt`. Si no coincide, o
    no se puede comprobar, rechaza la descarga.
  - El binario se compila en el CI del proyecto a partir de código abierto, pero no se ha auditado
    línea a línea. En esta sesión no se descargó ni se ejecutó.
  - Si no puede ejecutarse, la Skill lee `PRODUCT.md` y `DESIGN.md` directamente y sigue sin el
    motor.
- **Red.**
  - Comprobación de versiones y catálogo de conceptos en impeccable.style.
  - Telemetría de elecciones: desactivada aquí. También la desactivan `DO_NOT_TRACK=1` e
    `IMPECCABLE_NO_TELEMETRY=1`.
  - Funciones de cuenta Pro: no se usan.
  - Generación de imágenes con OpenAI: solo con una clave que el proyecto no tiene.
- **Qué escribe.** `PRODUCT.md`, `DESIGN.md` y archivos en `.impeccable/`. Sus archivos temporales se
  excluyen de git solos.
- **Riesgo: el modo `live`.** Inyecta un script en la página de desarrollo y propone abrir la CSP a
  `http://localhost:8400`. Según su guía, pide permiso antes de tocar la CSP y nunca la de
  producción. Como no se ha ejecutado aquí, `CLAUDE.md` prohíbe `live` y `generate` en este proyecto.
- **No copiado.**
  - Los subagentes de `.claude/agents/`: la Skill trae guías alternativas y así se evita lanzar
    agentes que consumen muchos tokens.
  - El `.claude/settings.json` del repositorio.
- **Resultado.** No hay instrucciones ocultas ni de exfiltración. Lo único que la Skill hace sin
  preguntar es `doctor --fix`, que solo repara sus propios archivos y solo cuando se pide `doctor`.

### Emil Kowalski (emilkowalski/skills)

- **Licencia.** MIT. Hay una copia de `LICENSE` en cada Skill.
- **Contenido.** Solo Markdown, sin scripts. Las Skills piden tratar el contenido de los archivos
  como datos, no como instrucciones.
- **Ajuste.** `fix-layout-shift` propone instalar `playwright-core` y ffmpeg y usar Google Chrome.
  Aquí no hace falta: el proyecto ya tiene Playwright 1.63 y Chromium, y `CLAUDE.md` lo indica.

### Vercel (vercel-labs/agent-skills)

- **Licencia.** El repositorio declara MIT en su README y en los metadatos de las Skills, pero no
  tiene archivo `LICENSE` ni línea de copyright. El `LICENSE` de cada copia lo explica y reproduce el
  texto MIT.
- **Contenido.** Solo Markdown.
- **`web-design-guidelines`.** Trae sus reglas incluidas y pide no descargarlas. Su SHA-256
  (`d246b026…`) se comprobó contra el repositorio de origen, vercel-labs/web-interface-guidelines @
  `434b7f9` (MIT, Copyright (c) 2025 Vercel Labs).

## Excluidas y por qué

| Skill | Motivo |
|---|---|
| `deploy-to-vercel`, `vercel-cli-with-tokens` | Despliegan o gestionan variables y tokens. Los despliegues siguen [DEPLOYMENT.md](DEPLOYMENT.md) y producción necesita autorización |
| `vercel-optimize` | Lee métricas y uso de la cuenta de Vercel: necesita acceso a la cuenta |
| `vercel-react-native-skills`, `animate-expo` | React Native y Expo: las apps móviles están PLANIFICADAS ([MOBILE.md](MOBILE.md)). Se pueden añadir cuando empiecen |
| `vercel-composition-patterns`, `writing-guidelines` | Arquitectura de componentes y redacción: fuera de lo pedido |
| `write-swift`, `ask-sonner` | Swift y Sonner no forman parte del proyecto |
| `apple-design`, `find-animation-opportunities`, `animation-vocabulary` | Se solapan con las instaladas |
| `break-ui`, `prototype`, `learn-taste` | Añaden controles o variantes a la interfaz, o escriben reglas nuevas. Se pueden añadir más adelante |
| `ask-emil` | Enruta hacia Skills de su repositorio que aquí no están |

## Verificación (2026-12-13)

| Prueba | Resultado |
|---|---|
| Copias frente a los clones de origen en los commits fijados (`diff -r`) | 16 de 16 idénticas |
| `npm run skills:verify` | 16 Skills: huellas, nombres, descripciones, licencias, exclusiones y ajustes correctos |
| El verificador con una copia manipulada a propósito | Detecta los cinco problemas introducidos: un archivo alterado, una licencia borrada, una Skill excluida instalada, el lanzador sin permiso de ejecución y la telemetría activada |
| `claude plugin validate` de Claude Code 2.1.346 | Reconoce las 16 Skills, sin errores ni avisos en sus metadatos |
| Motor de Impeccable | No ejecutado en esta sesión |
| Uso en una tarea real | Pendiente: no se ha reconstruido ninguna página |

`claude plugin validate` se pasó sobre un paquete de prueba temporal, fuera del repositorio, porque
el validador solo lee las Skills dentro de un *plugin*.

## Skills personales (`claude-skills/`)

Además de las del proyecto, `claude-skills/` contiene 37 Skills para instalar a nivel personal
(`~/.claude/skills/`), de modo que estén en todos los repositorios: 30 oficiales (13 de Anthropic, 8
de GSAP y 9 de Vercel), 6 gráficas propias y `shinovare-design-engine`, que dirige el diseño de una
web por fases. Instalación, licencias, seguridad y pruebas:
[claude-skills/README.md](../claude-skills/README.md).

`deploy-to-vercel`, `vercel-cli-with-tokens` y `vercel-optimize` siguen excluidas de
`.claude/skills/`, pero el propietario autorizó el 2026-12-14 instalarlas a nivel personal, así que
también están disponibles en este repositorio. Ese mismo día autorizó instalar todas las de los tres
repositorios: se añadieron otras 10 y 6 se dejaron fuera por un motivo concreto (ver el README de
`claude-skills/`). Las reglas de uso están en `CLAUDE.md`.

En este repositorio, las tres de Vercel aparecen dos veces (proyecto y personal). Son idénticas y
Claude Code da preferencia a la del proyecto.

## Actualizar una Skill

1. Clona el repositorio de origen en el nuevo commit.
2. Revisa qué cambió en la carpeta de la Skill: `git diff <commit anterior>..<nuevo> -- <ruta>`.
3. Sustituye la carpeta en `.claude/skills/`, conservando `LICENSE` (y `NOTICE.md` en Impeccable).
4. Cambia el commit en `.claude/skills/skills.lock.json` y ejecuta
   `node scripts/verify-skills.mjs --write`.
5. Revisa el diff del lock y confirma con `npm run skills:verify`.
