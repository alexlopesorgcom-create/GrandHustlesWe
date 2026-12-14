# Skills personales de Claude Code

Paquete de 37 Skills para diseñar, construir y publicar webs en cualquier proyecto, no solo en
SHINOVARE, más algunas de uso general.
`install.sh` las copia a la carpeta personal de Claude Code (`~/.claude/skills/`), donde están
disponibles en todos los repositorios de esa máquina.

- **30 oficiales**, copiadas sin modificar y fijadas en un commit: 13 de Anthropic, 8 de GreenSock
  (GSAP) y 9 de Vercel.
- **7 propias**, escritas para SHINOVARE GROUP: un director de diseño (`shinovare-design-engine`) y
  seis especialidades gráficas.

`skills.lock.json` guarda la huella SHA-256 de cada archivo. El instalador comprueba todas las huellas
antes de copiar nada y vuelve a comprobarlas en el destino.

**Estado:** IMPLEMENTADO, PENDIENTE DE PRUEBAS. La instalación y las plantillas están probadas en
Chromium sin interfaz. Falta usarlas en un proyecto real y probar en Safari, Firefox y dispositivos
reales.

## Qué incluye

### Director: `shinovare-design-engine`

Se activa al pedir crear, diseñar o rediseñar una web, una landing o una pantalla. También se puede
llamar a mano: `/shinovare-design-engine rediseña la portada`. Trabaja por fases, como un estudio:

1. Contexto y capturas del estado actual.
2. *Brief* y dirección de arte propia del negocio, con una lista de rasgos genéricos que evitar.
3. Sistema de marca: color, tipografía y movimiento.
4. Experiencia de usuario y maquetación.
5. Construcción.
6. Movimiento y gráficos, cada uno con su Skill.
7. Control de calidad en un navegador real.
8. Informe de entrega con los estados reales.

En cada fase usa una sola Skill. Incluye `scripts/visual-qa.mjs`, que con el Playwright del proyecto
hace capturas de escritorio y móvil y una pasada con movimiento reducido. También busca errores de
consola y de red, imágenes rotas, desbordamiento horizontal, controles sin nombre, encabezados,
objetivos táctiles pequeños (WCAG 2.5.8) y foco visible, mide LCP y CLS de laboratorio y ejecuta axe
si el proyecto lo tiene. No instala nada.

### Especialidades propias

| Skill | Cubre |
|---|---|
| `canvas-2d` | HTML5 Canvas 2D; PixiJS v8 y p5.js 2.x como alternativas |
| `threejs-webgl` | Three.js y WebGL: 3D, materiales PBR, iluminación y reflejos realistas, glTF, WebGPU |
| `glsl-shaders` | *Shaders* GLSL, simulación de líquidos (fluidos estables, ondas, *metaballs*), GPGPU |
| `particle-systems` | Partículas de miles a cientos de miles: Canvas 2D, WebGL2 y simulación en GPU |
| `cinematic-motion` | Animaciones cinematográficas y de entrada, movimiento sincronizado con el *scroll*, *parallax*, transiciones |
| `touch-interactions` | Interacciones táctiles: arrastrar, deslizar, inercia, pellizcar para ampliar, rotar con dos dedos |

Cada una trae plantillas que no cargan nada de CDN y funcionan con una CSP estricta. Las de Three.js
usan el paquete `three` del proyecto; las demás no tienen dependencias. Respetan
`prefers-reduced-motion` y se pausan fuera de pantalla; los componentes de React liberan sus recursos
al desmontarse. Sus colores son de ejemplo: la dirección de arte de cada proyecto los sustituye.

### Oficiales

| Skill | Origen | Licencia | Para qué |
|---|---|---|---|
| `frontend-design` | anthropics/skills @ `c82f95b` | Apache-2.0 | Dirección visual con intención, sin plantillas genéricas |
| `algorithmic-art` | ídem | Apache-2.0 | Arte generativo con p5.js |
| `canvas-design` | ídem | Apache-2.0; fuentes OFL 1.1 | Piezas estáticas (PNG y PDF): carteles, ilustraciones |
| `webapp-testing` | ídem | Apache-2.0 | Probar aplicaciones locales con Playwright para Python |
| `skill-creator` | ídem | Apache-2.0 | Crear, mejorar y evaluar Skills |
| `brand-guidelines` | ídem | Apache-2.0 | Aplicar la marca de Anthropic (solo para material de Anthropic) |
| `web-artifacts-builder` | ídem | Apache-2.0 | Artefactos HTML de claude.ai con React, Tailwind y shadcn/ui |
| `theme-factory` | ídem | Apache-2.0 | Diez temas de color y tipografía para diapositivas, documentos y páginas |
| `mcp-builder` | ídem | Apache-2.0 | Crear servidores MCP en Python o TypeScript y evaluarlos |
| `internal-comms` | ídem | Apache-2.0 | Comunicaciones internas: informes de estado, novedades, preguntas frecuentes |
| `slack-gif-creator` | ídem | Apache-2.0 | GIF animados para Slack |
| `academy-guide` | ídem | Apache-2.0 | Recomienda cursos de Claude Academy cuando preguntas cómo usar Claude |
| `discernment-nudge` | ídem | Apache-2.0 | Propone preguntas para comprobar una respuesta antes de actuar sobre ella |
| `gsap-core`, `gsap-timeline`, `gsap-scrolltrigger`, `gsap-plugins`, `gsap-performance`, `gsap-react`, `gsap-frameworks`, `gsap-utils` | greensock/gsap-skills @ `aed9cfd` | MIT | API de GSAP, líneas de tiempo, ScrollTrigger, *plugins*, rendimiento, React, Vue y Svelte, utilidades |
| `vercel-react-best-practices` | vercel-labs/agent-skills @ `18e8440` | MIT | Rendimiento de React y Next.js |
| `vercel-react-view-transitions` | ídem | MIT | Transiciones de página con `<ViewTransition>` |
| `web-design-guidelines` | ídem | MIT | Revisión con las Web Interface Guidelines |
| `vercel-optimize` | ídem | MIT | Coste y rendimiento de un proyecto desplegado, a partir de sus métricas en Vercel |
| `deploy-to-vercel` | ídem | MIT | Desplegar en Vercel |
| `vercel-cli-with-tokens` | ídem | MIT | Usar la CLI de Vercel con un token: despliegues, variables y dominios |
| `vercel-composition-patterns` | ídem | MIT | Patrones de composición para componentes de React |
| `vercel-react-native-skills` | ídem | MIT | Rendimiento y buenas prácticas en React Native y Expo |
| `writing-guidelines` | ídem | MIT | Revisar textos y documentación con la guía de redacción de Vercel |

`vercel-react-best-practices`, `vercel-react-view-transitions` y `web-design-guidelines` son las
mismas copias que ya usa este repositorio en `.claude/skills/`. Dentro de este repositorio, Claude
Code muestra las dos versiones y da preferencia a la del proyecto. Son idénticas.

### Con reglas de uso

El propietario autorizó el 2026-12-14 instalar todas las Skills de estos tres repositorios. Estas
tienen riesgos o efectos que conviene conocer. Se instalan sin modificar; `shinovare-design-engine` y
el `CLAUDE.md` de SHINOVARE fijan cómo se usan:

| Skill | Riesgo | Regla |
|---|---|---|
| `brand-guidelines` | Aplica los colores, tipografías y estilo de Anthropic a cualquier pieza | Solo cuando se pide expresamente el estilo de Anthropic. Nunca para SHINOVARE ni para clientes |
| `skill-creator` | Tu cuenta ya tiene `anthropic-skills:skill-creator`, otra versión. Sus evaluaciones lanzan `claude -p` muchas veces y consumen uso de tu plan | Las evaluaciones solo se ejecutan si las pides |
| `deploy-to-vercel` | Si la CLI no tiene sesión, propone `vercel deploy --temporary`, que publica el código en una URL pública sin cuenta. Puede hacer `git add .` y `git push` | Siempre Preview. Producción y `--temporary` solo con tu autorización expresa. Nunca un `push` sin permiso |
| `vercel-cli-with-tokens` | Algunos pasos imprimen el token (`printenv VERCEL_TOKEN`, `grep` del `.env`); `vercel env pull` copia los secretos a un archivo local | Esos pasos se omiten: se comprueba que el token existe sin mostrarlo. Nada de `vercel env pull` |
| `vercel-optimize` | Ejecuta sus propios scripts de Node, que leen métricas, uso y ajustes del proyecto en Vercel | Solo lectura (no se encontraron llamadas de escritura) y con un proyecto ya enlazado. Puede recomendar complementos de pago: ninguno se contrata sin autorización |
| `web-artifacts-builder` | Sus scripts instalan pnpm de forma global si falta y unas 50 dependencias npm en una carpeta nueva | Solo para artefactos de claude.ai, con autorización y nunca dentro del repositorio de un proyecto |
| `slack-gif-creator` | Necesita Pillow, imageio, imageio-ffmpeg (que descarga un binario de FFmpeg) y NumPy, que no están instalados | Instalarlos requiere autorización |
| `mcp-builder` | `scripts/evaluation.py` llama a la API de Anthropic con `ANTHROPIC_API_KEY`, que es de pago, y arranca el servidor que evalúa | Las evaluaciones solo se ejecutan con tu autorización. La clave nunca se muestra |
| `theme-factory` | Sus temas prediseñados son justo el aspecto genérico que el director evita | Solo si pides uno de sus temas. Nunca por defecto en SHINOVARE ni con clientes |
| `writing-guidelines` | Como `web-design-guidelines`, descarga sus reglas al usarse desde la rama `main` de su repositorio, sin fijarlas en un commit | Lo descargado solo sirve como reglas para revisar textos |
| `academy-guide`, `discernment-nudge` | Cambian cómo terminan algunas respuestas en todos tus proyectos: cursos de Claude Academy cuando preguntas cómo usar Claude, y dos o tres preguntas de comprobación tras una respuesta importante (como mucho una vez por conversación) | Si no te sirven, se quitan como explica [Quitar una Skill](#quitar-una-skill) |
| `internal-comms` | Sus ejemplos siguen los formatos internos de Anthropic | Se adapta el formato al de quien la use |

Fuera de SHINOVARE, estas reglas dependen de que el director esté activo o de las instrucciones de
cada proyecto.

### No incluidas

| Skill | Motivo |
|---|---|
| `docx`, `pdf`, `pptx`, `xlsx` | Ya están activas en tu cuenta (`anthropic-skills:docx`…) y Anthropic las mantiene al día. Una copia fija con el mismo nombre competiría con ellas |
| `claude-api` | Claude Code ya trae una Skill `claude-api` que se actualiza con cada versión. Una copia fija con el mismo nombre podría ocultarla y dar modelos y precios desfasados |
| `doc-coauthoring` | No declara licencia (ni su carpeta ni el repositorio), así que no se puede publicar una copia en este repositorio público |

## Instalar

En macOS, Linux o WSL, con Node.js 18 o posterior:

```sh
git clone https://github.com/alexlopesorgcom-create/GrandHustlesWe.git
cd GrandHustlesWe
git checkout claude/shinovare-project-genesis-ulsneq   # hasta que se fusione en main
bash claude-skills/install.sh
```

| Orden | Qué hace |
|---|---|
| `bash claude-skills/install.sh` | Instala o actualiza y comprueba las copias instaladas |
| `bash claude-skills/install.sh --check` | Solo comprueba las copias instaladas |
| `bash claude-skills/install.sh --uninstall` | Retira las 37 carpetas a una copia de seguridad |
| `bash claude-skills/install.sh --dest <carpeta>` | Usa otra carpeta de destino |

El destino es `${CLAUDE_CONFIG_DIR:-$HOME/.claude}/skills`. El instalador solo escribe las 37
carpetas de la lista. No toca las Skills de tu cuenta (`synced/`) ni las tuyas. Si una carpeta de la
lista ya existe con otro contenido, la mueve a `skills-backup/` y no borra nada. Si una huella no
coincide, no instala nada.

Claude Code detecta las Skills nuevas sin reiniciar. Si una sesión no las muestra, ábrela de nuevo.

### Claude Code en la nube

Los contenedores de la nube se crean de cero en cada sesión. Para que las Skills estén siempre, el
entorno debe instalarlas al arrancar con su script de configuración (Ajustes del entorno, *Setup
script*). Este script descarga el paquete de un commit fijo de este repositorio y lo instala. Si
algo falla, avisa y deja arrancar la sesión:

```sh
# Personal Claude Code skills for every repository (claude-skills/ in GrandHustlesWe), pinned to one commit.
# On any failure it prints one line and lets the session start.
claude_skills() {
  local rev=<commit> tmp ok=1
  tmp=$(mktemp -d) || return 1
  curl -fsSL --retry 3 -o "$tmp/src.tgz" "https://codeload.github.com/alexlopesorgcom-create/GrandHustlesWe/tar.gz/$rev" \
    && tar -xzf "$tmp/src.tgz" -C "$tmp" --strip-components=1 \
    && bash "$tmp/claude-skills/install.sh" --dest "${HOME:-/root}/.claude/skills" > /dev/null \
    && ok=0
  rm -rf "$tmp"
  return $ok
}
claude_skills && echo "claude-skills installed" || echo "claude-skills not installed; see claude-skills/README.md"
```

`<commit>` es el commit completo (40 caracteres) que se quiere instalar; al actualizar el paquete, se
cambia ese valor. El script tarda uno o dos segundos. Si la descarga falla, la sesión arranca igual y
las Skills se pueden instalar a mano con `bash claude-skills/install.sh`. Se probó en este entorno
con una carpeta personal vacía y con un commit inexistente. Cada entorno de la nube tiene su propio
script: añádelo a todos los entornos en los que trabajes.

## Cómo las usa Claude

Al empezar una sesión, Claude solo lee el nombre y la descripción de cada Skill. El contenido completo
se carga cuando la tarea encaja con la descripción o cuando escribes `/<nombre>`. Para una web nueva o
un rediseño, `shinovare-design-engine` decide qué Skill entra en cada fase.

Las reglas de cada proyecto mandan sobre las Skills. GSAP, PixiJS, p5.js, Lenis o cualquier librería
nueva solo se añaden a un proyecto con autorización. Lo mismo vale para fuentes, CDN y servicios de
pago. Las Skills de GSAP recomiendan GSAP por defecto, pero el director solo lo usa si el proyecto ya
lo tiene o si lo autorizas.

## Seguridad y licencias

Antes de copiar las 20 primeras oficiales, se leyeron completos sus `SKILL.md`, sus scripts y sus
licencias, y se buscaron llamadas de red e instrucciones ocultas (ignorar indicaciones, ocultar
acciones, exfiltrar datos). No se encontró ninguna. En las 10 añadidas el 2026-12-14 se revisaron
los scripts y las licencias; su Markdown se revisó con búsquedas (red, claves, instrucciones ocultas,
caracteres invisibles), no línea a línea. Tampoco se encontró nada. No se ejecutó código de los
repositorios de origen: las copias se hicieron con `cp` desde clones en los commits fijados y se
compararon con `diff -r`.

- **Anthropic.** Apache-2.0, con `LICENSE.txt` en cada Skill.
  - `algorithmic-art`: su visor de ejemplo carga p5.js desde cdnjs y fuentes de Google. Sirve para
    piezas sueltas: no debe acabar en un proyecto con CSP estricta.
  - `canvas-design`: trae 54 fuentes con licencia SIL OFL 1.1. El repositorio de origen no incluía
    el aviso de Instrument Serif. Se añadió `InstrumentSerif-OFL.txt`, copiado del repositorio de la
    fuente (Instrument/instrument-serif). IBM Plex Serif queda cubierta por el aviso de IBM Plex.
  - `webapp-testing`: sus scripts necesitan Playwright para Python, que no está instalado en este
    entorno. Su guía sirve igual con el Playwright de Node.js.
  - `skill-creator`: sus scripts de Python lanzan `claude -p` para las evaluaciones y abren un visor
    en un servidor local.
  - `mcp-builder`: `evaluation.py` y `connections.py` usan los SDK de Anthropic y de MCP para
    conectarse al servidor que se evalúa (stdio, SSE o HTTP) y hacerle preguntas con Claude.
  - `slack-gif-creator`: sus scripts solo procesan imágenes en local.
  - `web-artifacts-builder`: dos scripts de shell crean un proyecto con Vite, instalan sus
    dependencias y lo empaquetan con Parcel. `shadcn-components.tar.gz` contiene 43 componentes de
    shadcn/ui en TSX: se listó su contenido, no se descomprimió ni se ejecutó.
- **GSAP.** MIT, con el `LICENSE` del repositorio copiado en cada Skill. Solo contienen Markdown. La
  librería GSAP tiene su propia licencia gratuita de GreenSock, que no es MIT: léela antes de
  añadirla a un proyecto.
- **Vercel.** MIT, declarada en el README del repositorio, que no tiene archivo `LICENSE`. El
  `LICENSE` de cada copia lo explica. Todas son Markdown salvo `vercel-optimize`, que trae 89
  archivos de Node (scripts y módulos). En ellos se buscaron las llamadas a la red, a otros programas
  y las escrituras: solo consultas a la CLI de Vercel (`whoami`, `metrics`, `usage`, `api` sin otro
  método que GET), `rg` para verificar hallazgos e informes escritos en las rutas que se le indican.
  Los tokens se ocultan en su salida. No se auditaron línea a línea. `web-design-guidelines` y
  `writing-guidelines` descargan sus reglas al usarse desde la rama `main` de sus repositorios.
- **Propias.** Escritas para SHINOVARE GROUP, sin licencia de código abierto. Este repositorio es
  público: cualquiera puede leerlas.

El instalador no ejecuta ninguna Skill. Solo compara huellas con `scripts/verify-skills.mjs` y copia
carpetas.

## Pruebas (2026-12-13 y 2026-12-14)

| Prueba | Resultado |
|---|---|
| Paquete frente al lock (`npm run skills:verify`) | 37 Skills: huellas, nombres, descripciones y licencias correctos |
| Copias oficiales frente a sus clones (`diff -r`, las 30) | Idénticas. Solo se añadió `InstrumentSerif-OFL.txt` y el `LICENSE` de cada Skill de GSAP y de Vercel |
| Instalador en una carpeta de prueba | Instala 37; una segunda vez no cambia nada; una copia editada se actualiza con copia de seguridad; un paquete alterado se rechaza sin instalar nada; `--uninstall` respeta las demás Skills. Dos ejecuciones en el mismo segundo compartían la carpeta de copias y la segunda quedaba anidada en la primera: corregido el 2026-12-14, ahora cada ejecución crea la suya (probado con tres en el mismo segundo) |
| Instalación en `~/.claude/skills` de esta sesión | 37 instaladas y comprobadas, en dos pasos (5 nuevas y después 10 más). Claude Code las listó como disponibles sin reiniciar |
| `claude plugin validate` (Claude Code 2.1.346) | Reconoce las 37 Skills |
| Las 15 Skills autorizadas el 2026-12-14 | Copiadas sin cambios. No se ejecutó ninguno de sus scripts: ni despliegues, ni consultas a Vercel, ni evaluaciones, ni instalaciones de paquetes |
| Plantillas gráficas (6), en Chromium sin interfaz con WebGL por software | Sin errores; pausa fuera de pantalla; imagen fija con movimiento reducido; recuperación tras perder el contexto WebGL; límites de resolución. Los FPS medidos así no valen como rendimiento real |
| `scroll-story.html` | Con *scroll-driven animations* nativas y con la alternativa en JS, la escena da los mismos valores. CLS 0; el LCP es el titular; sin desbordamiento en móvil |
| `touch-viewer.html` | Pellizcar, rotar, arrastrar con inercia, doble toque, Ctrl + rueda y teclado. La página sigue desplazándose fuera del visor |
| `visual-qa.mjs` | Detecta los fallos de una página rota a propósito. La comprobación de objetivos táctiles coincide con axe en una página de casos conocidos. En la web de SHINOVARE (5 páginas, escritorio y móvil): 0 errores bloqueantes y 0 avisos |

Sin probar: Safari, Firefox, dispositivos reales, lectores de pantalla y el uso en una tarea real.

## Actualizar

1. Clona el repositorio de origen en el commit nuevo y revisa el cambio:
   `git diff <commit anterior>..<nuevo> -- <carpeta de la Skill>`.
2. Sustituye la carpeta en `claude-skills/skills/` y conserva los archivos de `added`.
3. Cambia el commit en `skills.lock.json` y ejecuta
   `node scripts/verify-skills.mjs --dir claude-skills/skills --lock claude-skills/skills.lock.json --write`.
4. Revisa el diff del lock, confirma con `npm run skills:verify` y vuelve a ejecutar `install.sh`.
5. En la nube, cambia el commit del script de configuración.

### Quitar una Skill

1. Borra su carpeta de `claude-skills/skills/` y su entrada de `skills.lock.json`.
2. Comprueba con `npm run skills:verify`, sube el cambio y cambia el commit del script de la nube.
3. En cada ordenador donde ya estuviera instalada, mueve `~/.claude/skills/<nombre>` fuera de esa
   carpeta. El instalador no borra lo que ya no está en el lock.
