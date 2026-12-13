# Skills personales de Claude Code

Paquete de 22 Skills para diseñar y construir webs en cualquier proyecto, no solo en SHINOVARE.
`install.sh` las copia a la carpeta personal de Claude Code (`~/.claude/skills/`), donde están
disponibles en todos los repositorios de esa máquina.

- **15 oficiales**, copiadas sin modificar y fijadas en un commit: 4 de Anthropic, 8 de GreenSock
  (GSAP) y 3 de Vercel.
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
| `gsap-core`, `gsap-timeline`, `gsap-scrolltrigger`, `gsap-plugins`, `gsap-performance`, `gsap-react`, `gsap-frameworks`, `gsap-utils` | greensock/gsap-skills @ `aed9cfd` | MIT | API de GSAP, líneas de tiempo, ScrollTrigger, *plugins*, rendimiento, React, Vue y Svelte, utilidades |
| `vercel-react-best-practices` | vercel-labs/agent-skills @ `18e8440` | MIT | Rendimiento de React y Next.js |
| `vercel-react-view-transitions` | ídem | MIT | Transiciones de página con `<ViewTransition>` |
| `web-design-guidelines` | ídem | MIT | Revisión con las Web Interface Guidelines |

Las tres de Vercel son las mismas copias que ya usa este repositorio en `.claude/skills/`. Dentro de
este repositorio, Claude Code muestra las dos versiones y da preferencia a la del proyecto. Son
idénticas.

### No incluidas

| Skill | Motivo |
|---|---|
| `skill-creator` | Ya está activa en tu cuenta de Claude (`anthropic-skills:skill-creator`), en una versión distinta de la de GitHub. Una segunda copia con el mismo nombre competiría con ella |
| `brand-guidelines` | Aplica la marca de Anthropic: sus colores, sus tipografías y su estilo. Instalada para todos los proyectos, pondría esa marca en SHINOVARE y en los clientes. Se instala si lo confirmas |
| `vercel-optimize` | Lee métricas y uso de tu cuenta de Vercel: necesita acceso a la cuenta y tu autorización |
| `deploy-to-vercel`, `vercel-cli-with-tokens` | Despliegan o manejan tokens. Producción necesita tu autorización |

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
| `bash claude-skills/install.sh --uninstall` | Retira las 22 carpetas a una copia de seguridad |
| `bash claude-skills/install.sh --dest <carpeta>` | Usa otra carpeta de destino |

El destino es `${CLAUDE_CONFIG_DIR:-$HOME/.claude}/skills`. El instalador solo escribe las 22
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

Antes de copiar, se leyeron completos los `SKILL.md`, los scripts y las licencias, y se buscaron
llamadas de red e instrucciones ocultas (ignorar indicaciones, ocultar acciones, exfiltrar datos). No
se encontró ninguna. No se ejecutó código de los repositorios de origen: las copias se hicieron con
`cp` desde clones en los commits fijados y se compararon con `diff -r`.

- **Anthropic.** Apache-2.0, con `LICENSE.txt` en cada Skill.
  - `algorithmic-art`: su visor de ejemplo carga p5.js desde cdnjs y fuentes de Google. Sirve para
    piezas sueltas: no debe acabar en un proyecto con CSP estricta.
  - `canvas-design`: trae 54 fuentes con licencia SIL OFL 1.1. El repositorio de origen no incluía
    el aviso de Instrument Serif. Se añadió `InstrumentSerif-OFL.txt`, copiado del repositorio de la
    fuente (Instrument/instrument-serif). IBM Plex Serif queda cubierta por el aviso de IBM Plex.
  - `webapp-testing`: sus scripts necesitan Playwright para Python, que no está instalado en este
    entorno. Su guía sirve igual con el Playwright de Node.js.
- **GSAP.** MIT, con el `LICENSE` del repositorio copiado en cada Skill. Solo contienen Markdown. La
  librería GSAP tiene su propia licencia gratuita de GreenSock, que no es MIT: léela antes de
  añadirla a un proyecto.
- **Vercel.** MIT, declarada en el README del repositorio, que no tiene archivo `LICENSE`. El
  `LICENSE` de cada copia lo explica. Solo Markdown.
- **Propias.** Escritas para SHINOVARE GROUP, sin licencia de código abierto. Este repositorio es
  público: cualquiera puede leerlas.

El instalador no ejecuta ninguna Skill. Solo compara huellas con `scripts/verify-skills.mjs` y copia
carpetas.

## Pruebas (2026-12-13)

| Prueba | Resultado |
|---|---|
| Paquete frente al lock (`npm run skills:verify`) | 22 Skills: huellas, nombres, descripciones y licencias correctos |
| Copias oficiales frente a sus clones (`diff -r`) | Idénticas. Solo se añadió `InstrumentSerif-OFL.txt` y el `LICENSE` de cada Skill de GSAP |
| Instalador en una carpeta de prueba | Instala 22; una segunda vez no cambia nada; una copia editada se actualiza con copia de seguridad; un paquete alterado se rechaza sin instalar nada; `--uninstall` respeta las demás Skills |
| Instalación en `~/.claude/skills` de esta sesión | 22 instaladas y comprobadas. Claude Code las listó como disponibles sin reiniciar |
| `claude plugin validate` (Claude Code 2.1.346) | Reconoce las 22 Skills |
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
