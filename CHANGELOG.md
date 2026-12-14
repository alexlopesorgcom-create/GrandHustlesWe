# Registro de cambios

Formato basado en [Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/). Versionado
semántico. Todo el trabajo está en la rama `claude/shinovare-project-genesis-ulsneq`; `main` no se
ha tocado.

## [Sin publicar]

### Añadido

- **Skills de Claude Code** en `.claude/skills/`: Impeccable, 12 de Emil Kowalski y 3 de Vercel.
  - Son copias sin modificar, fijadas en un commit, con su licencia.
  - Se revisaron sus instrucciones, licencias, scripts y red antes de instalarlas.
  - Se excluyeron las que despliegan o manejan tokens.
  - Detalle en [docs/SKILLS.md](docs/SKILLS.md).
- `CLAUDE.md`: reglas del proyecto y qué Skill usar en cada tarea.
- `.impeccable/config.json`: telemetría y *hook* de diseño de Impeccable desactivados.
- `scripts/verify-skills.mjs` (`npm run skills:verify`): comprueba huellas SHA-256, metadatos,
  licencias y exclusiones frente a `.claude/skills/skills.lock.json`.
- `.gitattributes` guarda las Skills sin convertir finales de línea.
- **Skills personales** en `claude-skills/`, para todos los proyectos
  ([claude-skills/README.md](claude-skills/README.md)):
  - 30 oficiales sin modificar: `frontend-design`, `algorithmic-art`, `canvas-design`,
    `webapp-testing`, `skill-creator` y `brand-guidelines` de Anthropic; las 8 de GSAP; las 3 de
    Vercel que ya usa el proyecto y, con autorización del propietario, `vercel-optimize`,
    `deploy-to-vercel` y `vercel-cli-with-tokens`, con reglas de uso.
  - Con la autorización del propietario para instalar todas: 7 más de Anthropic
    (`web-artifacts-builder`, `theme-factory`, `mcp-builder`, `internal-comms`, `slack-gif-creator`,
    `academy-guide` y `discernment-nudge`) y 3 de Vercel (`vercel-composition-patterns`,
    `vercel-react-native-skills` y `writing-guidelines`). Quedan fuera `docx`, `pdf`, `pptx` y `xlsx`
    (ya activas en la cuenta), `claude-api` (Claude Code ya la incluye) y `doc-coauthoring` (sin
    licencia).
  - 6 propias para gráficos y movimiento: `canvas-2d`, `threejs-webgl`, `glsl-shaders`,
    `particle-systems`, `cinematic-motion` y `touch-interactions`, con plantillas probadas.
  - `shinovare-design-engine`: dirige el diseño de una web por fases y comprueba el resultado en el
    navegador con `scripts/visual-qa.mjs`.
  - `install.sh` las instala en `~/.claude/skills/` tras comprobar cada huella del lock
    `claude-skills/skills.lock.json`. Cada ejecución guarda en su propia carpeta de
    `skills-backup/` las copias que reemplaza o desinstala.
- `scripts/verify-skills.mjs` acepta `--dir`, `--lock` y `--allow-extra`; `npm run skills:verify`
  comprueba también `claude-skills/`.

### Cambiado

- `.gitignore` excluye el estado local de Claude Code y de Impeccable.
- `.vercelignore` no sube `.claude/`, `.impeccable/`, `claude-skills/` ni `CLAUDE.md`.
- `CLAUDE.md`: las páginas nuevas o rediseñadas empiezan por `shinovare-design-engine`; las
  librerías que recomiendan las Skills siguen necesitando autorización.

## [0.1.1] — 2026-12-13 · PostgreSQL real y Preview en Vercel

### Añadido

- **Preview en Vercel** en un proyecto nuevo y separado, `shinovare-genesis`, con Neon PostgreSQL
  gratuito conectado solo a Preview: <https://shinovare-genesis-preview-grand-hustles.vercel.app>.
  Ningún despliegue de producción ([docs/DEPLOYMENT.md](docs/DEPLOYMENT.md)).
- **Pruebas contra PostgreSQL real** (`6b25950`), opcionales: conexiones cerradas por el servidor,
  cuatro instancias que arrancan a la vez, rol sin privilegios de superusuario con RLS forzada y
  sesiones compartidas entre instancias.
- `X-Robots-Tag: noindex, nofollow` en los entornos de Vercel que no son de producción (`e9bdf02`).
- `.vercelignore`: solo se sube lo que la aplicación necesita (`b4c9833`).
- `scripts/audit-ui.mjs`: revisión de interfaz de solo lectura, en escritorio y teléfono, que encuentra
  palabras pegadas, imágenes rotas, textos recortados y errores de consola.

### Cambiado

- El estado del almacenamiento en Control refleja lo que el servidor comprobó al arrancar:
  «Conectada · verificada al iniciar» solo con PostgreSQL (`6b25950`).
- Los textos de la demo dicen si la base de datos es temporal o compartida (`6b25950`).
- La prueba de productos devuelve la tienda a su estado al terminar, como ya hacía la del editor
  (`6828571`).
- Las capturas de `evidence/screenshots/` se tomaron del Preview. El script espera a que terminen
  las animaciones antes de capturar.

### Corregido

- **Caída del proceso** cuando PostgreSQL cerraba una conexión inactiva (`57P01`): el *pool* no
  tenía manejador de errores (`6b25950`).
- **Siembra y migraciones concurrentes**: varias funciones que arrancan a la vez sobre una base
  vacía podían migrar y sembrar al mismo tiempo. Ahora se turnan con bloqueos *advisory*, y una
  prueba comprueba que solo una siembra (`6b25950`).
- **Contraste** de las filas agotadas de Flora, por debajo de AA (`6b25950`).
- **Teléfono**: la tarjeta de la base de datos desbordaba Control con PostgreSQL; nombres de
  variables partidos a mitad de palabra (`6b25950`).
- **Compilación en Vercel**: faltaba TypeScript en el espacio de trabajo de la aplicación
  (`6b57fe5`).
- **Flora**: la barra inferior mostraba «Guardardiseño». Las pruebas comprobaban el nombre
  accesible, no el texto visible; ahora comprueban también este (`2b1b0c5`).
- **Errores de consola en Vercel**: la barra de herramientas de Vercel cargaba un script que la CSP
  bloquea. Se desactivó la barra en el proyecto y no se relajó la CSP.

## [0.1.0] — 2026-12-12 · Project Genesis

Primera versión del monorepo. Estado detallado en [docs/STATUS.md](docs/STATUS.md).

### Añadido

- **Core multi-negocio** (`b4433c4`):
  - adaptadores de PGlite y PostgreSQL;
  - migraciones de solo adición;
  - RLS forzada en cada tabla de negocio;
  - claves foráneas compuestas;
  - auditoría de solo inserción.
  - Servicios:
    - sesiones con CSRF, roles y permisos;
    - catálogo e inventario;
    - pedidos idempotentes con precios calculados en el servidor;
    - máquina de estados de pago;
    - borradores y versiones del editor;
    - CRM de prospectos, reportes y exportación;
    - planes, estimador y simulador de rentabilidad;
    - política de IA (proveedor desactivado).
  - 19 pruebas de aislamiento entre negocios.
- **Seguridad** (`b4433c4`): scrypt, tokens opacos, AES-256-GCM, límites de frecuencia,
  validación de imágenes por contenido, protección contra inyección CSV, CSP.
- **Connect** (`8d0e5fd`):
  - firmas de webhooks de Stripe y Square;
  - rechazo de claves de producción en el código;
  - checkout alojado idempotente y OAuth de Square;
  - correo con Resend;
  - registro de integraciones con su estado real.
- **SHINOVARE SIGNATURE, MOTION ENGINE y motor 3D** (`a77e1eb`):
  - tokens y temas con pruebas de contraste, materiales y componentes con chaflanes;
  - motor de curvas y resortes con niveles de calidad;
  - escena three.js con entorno de estudio, materiales PBR, isotipo extruido y partículas GLSL.
- **Sitio corporativo** (`71cadd3`):
  - ocho escenas en español e inglés;
  - intro GENESIS que se salta;
  - isotipo 3D persistente;
  - once divisiones con demostraciones en vivo;
  - Showcase con etiquetas honestas;
  - estimador;
  - formulario que informa del resultado real.
- **Atelier Flora** (`32daefd`):
  - compositor de ramos tallo a tallo con arte SVG procedimental, giro con arrastre o flechas;
  - envoltura, listón y tarjeta;
  - diseños guardados y compartibles;
  - recogida o entrega por zonas;
  - pedido idempotente;
  - comprobante protegido.
- **SHINOVARE Control** (`c5dc223`):
  - acceso con límites de frecuencia y selector de negocio;
  - tablero de pedidos;
  - productos e inventario con fotos;
  - editor visual con autoguardado, vista previa, conflictos, historial y restauración;
  - reportes con CSV, integraciones, equipo y sucursales, ajustes, auditoría;
  - CRM con generador de propuestas;
  - simulador.
  - Zona horaria por tienda.
- **Guía viva `/signature`, índice `/lab` y cobertura E2E ampliada** (`ee826bf`).
- **Suites de accesibilidad (axe-core) y de teléfono (Pixel 7)** (`3e71115`).
- **Script de medición de rendimiento y resultados de laboratorio** (`55f0b83`).
- **Scripts de evidencia:**
  - `scripts/capture-screenshots.mjs`: 22 capturas de escritorio y 8 de teléfono;
  - `scripts/record-vertical.mjs`: video 9:16 de 1080×1920.
- **Prueba E2E de «Agotar»:** un producto agotado en Control deja de poder añadirse en la tienda.
- **Documentación completa** en `docs/`: auditoría, arquitectura, decisiones, sistema de diseño,
  movimiento, seguridad, integraciones, modelo de negocio con estimación de costos, móvil,
  rendimiento, pruebas, estado y hoja de ruta.

### Cambiado

- El equipo SHINOVARE entra primero a su propio espacio (prospectos y simulador) y llega a los
  negocios de clientes mediante el selector «Negocio». Antes entraba al negocio más antiguo
  (`ee826bf`).
- Sin 3D en tiempo real cuando WebGL se ejecuta por software (`55f0b83`):
  - la portada usa la versión estática;
  - el TBT de la portada bajó de 1 232 a 30 ms en escritorio y de 1 941 a 383 ms en el teléfono
    emulado (mediciones de laboratorio).
- `@playwright/test` y `playwright-core` quedan fijados en 1.63.0.

### Corregido

- **Accesibilidad** (`3e71115`):
  - nombres accesibles que no coincidían con el texto visible;
  - `aria-label` no permitido en la marca;
  - contraste de los textos secundarios de Flora;
  - tablero de pedidos desplazable sin foco;
  - menú sin Escape.
- **Teléfono** (`3e71115`):
  - la portada medía 801 px de ancho por pistas `1fr` y un marco de portátil fijo;
  - Control se ensanchaba por textos ocultos que escapaban de su contenedor;
  - Flora no tenía `<main>`.
- **Control en el teléfono:** el botón de menú mostraba un cuadro vacío; ahora dibuja el icono y se
  transforma en una X al abrirse.
- **Subida de fotos:** el selector ofrecía GIF, que el servidor rechaza; ahora ofrece JPEG, PNG,
  WebP y AVIF, los mismos formatos que acepta el servidor.
- **Integraciones:** el registro pedía variables distintas de las que leen las rutas, así que el
  estado mostrado no coincidía con el funcionamiento real:
  - Resend ahora pide `SHINOVARE_LEADS_EMAIL`;
  - Square ahora pide `SQUARE_WEBHOOK_URL`.
  - Una prueba lo protege.
- **Pruebas que daban falsos positivos:** la de desbordamiento en el teléfono comparaba contra
  `innerWidth`, que crece cuando la página desborda; ahora compara contra el ancho del dispositivo.

### Seguridad

- La auditoría de **GrandHustlesApp** (solo lectura) encontró una confirmación de pago falsa y
  claves de administración en el historial público. No se modificó: requiere autorización. Ver
  [docs/AUDIT.md](docs/AUDIT.md).
