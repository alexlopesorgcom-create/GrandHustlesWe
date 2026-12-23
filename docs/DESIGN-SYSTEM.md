# SHINOVARE SIGNATURE — sistema de diseño

Estado: **IMPLEMENTADO Y PROBADO** (tokens, temas, contraste, componentes base).

Guía viva: `/signature` (ES) y `/en/signature` (EN). Paquete: `packages/design-system`.

## Principios

1. **Precisión antes que decoración.** Las esquinas son **chaflanes** (cortes a 45°) en lugar de
   radios, porque repiten los cortes del isotipo. La «costura» (*seam*), una diagonal de 33.69° =
   atan(12/18), divide el isotipo y aparece como regla, transición y detalle de componentes.
2. **Materiales con significado.** Cada división tiene un material: titanio pulido, cerámica,
   cristal óptico, fibra de carbono, metal cepillado o mate. Se aplica igual en CSS
   (`.shv-mat-*`) y en 3D (`createMaterial`).
3. **El movimiento explica, no adorna.** Ver [MOTION-ENGINE.md](MOTION-ENGINE.md).
4. **La accesibilidad se verifica con cálculos y pruebas, no con criterio visual.**

## Tokens

La fuente única es `packages/design-system/src/tokens.ts`. `npm run tokens` genera
`src/css/tokens.css`, y una prueba falla si el CSS se desvía de los tokens.

### Paleta

| Familia | Pasos | Uso |
|---|---|---|
| Obsidian | 950 `#060709`, 900 `#0a0c0f`, 850 `#0e1115` | Fondos del tema oscuro |
| Graphite | 800 `#14171c` … 300 `#6c7482` | Superficies y líneas |
| Titanium | 500 `#808896`, 400 `#8a919b`, 300 `#a3a9b2` | Texto secundario sobre oscuro |
| Platinum | 200 `#c7cbd1`, 100 `#e1e3e6`, 50 `#eef0f2` | Texto principal sobre oscuro |
| Porcelain | 100 `#f1eee8`, 50 `#f7f5f1`, 0 `#fcfbf9` | Tema claro |
| Electric | 700 `#1d3fb0` … 300 `#a3b8ff` | Acento, foco y enlaces |
| Signal | éxito `#3fb98a`, aviso `#e3a63c`, peligro `#ec5a5f`, información `#6b8fff` | Estados; siempre acompañados de texto |

### Roles semánticos

Los componentes usan **roles**, nunca pasos de la paleta:

- **Fondos y superficies:** `--bg`, `--bg-raised`, `--surface`, `--surface-2`.
- **Texto:** `--ink`, `--ink-strong`, `--ink-muted`, `--ink-faint`.
- **Líneas:** `--line`, `--line-strong`.
- **Acento y foco:** `--accent`, `--accent-ink`, `--accent-fill`, `--focus`, `--on-accent`.

Hay dos temas:

- `obsidian`, oscuro: el corporativo y Control;
- `porcelain`, claro: la guía y las páginas editoriales.

**Garantía probada:** cada rol de texto alcanza al menos 4.5:1 (WCAG AA) sobre cada fondo de su
tema (`tokens.test.ts`). La guía muestra la tabla de contraste calculada en vivo a partir de los
tokens.

### Tipografía

| Rol | Familia | Uso |
|---|---|---|
| Editorial | Instrument Serif | Titulares del sitio (portada, secciones, Lab, guía) y su énfasis en cursiva |
| Display | Archivo | Texto, cifras, botones e interfaz |
| Mono | IBM Plex Mono | Datos, referencias, etiquetas técnicas |

Los titulares del sitio se componen como en una revista: la serif en redonda y la frase que remata
en cursiva. En los textos, esa frase va entre asteriscos (`'Eleven divisions. *One system.*'`) y
`Emph` la pone en cursiva; el nombre accesible del titular no cambia. Las experiencias del Lab
conservan la tipografía de su sector.

Escala fluida con `clamp()`: `display-xl` (3.1–9.25 rem) … `micro` (0.6875 rem).

### Espacio, forma y tiempo

| Grupo | Valores |
|---|---|
| Espacio | 4, 8, 12, 16, 24, 32, 48, 64, 96, 128, 192 px |
| Chaflanes | 6, 10, 16, 28 px |
| Duraciones | 90, 160, 260, 520, 1200 ms (instantánea → cinematográfica) |
| Curvas | `glide`, `precise`, `enter`, `exit`, `seam` (cúbicas Bézier compartidas con el motor de movimiento) |
| Puntos de corte | 640, 900, 1200, 1600 px |
| Costura | 33.69° desde la vertical (`--seam`): el corte del isotipo, que repiten los títulos, la muestra de material y la luz de la marca |

### Materiales

`MATERIALS` (`@shinovare/design-system`) da el nombre y el acabado de los seis materiales en
español e inglés. Los acabados son los parámetros del material 3D de `@shinovare/three-engine`, y
`materials.test.ts` comprueba que coinciden.

| Material | Acabado |
|---|---|
| Titanio pulido | metalness 1 · roughness 0.1 |
| Platino cepillado | anisotropía 0.6 · roughness 0.32 |
| Cristal óptico | IOR 1.52 · dispersión 0.4 |
| Fibra de carbono | sarga 2×2 · clearcoat 1 |
| Cerámica | clearcoat 1 · sheen 0.15 |
| Grafito mate | roughness 0.85 · sin reflejos |

Donde no hay 3D, el isotipo se muestra en fotografías renderizadas con estos mismos materiales y el
mismo estudio (`scripts/render-stills.mjs`): la marca del hero, sus dos piezas y las seis muestras.
`MarkArt` (SVG) queda para el tamaño de logotipo, donde un render no aporta nada.

### Variantes por industria

Cada experiencia digital tiene su dirección de arte con los mismos componentes y garantías:

| Industria | Superficie | Acento | Material | Tipo |
|---|---|---|---|---|
| Corporativo | `#060709` | `#3b6cff` | titanio pulido | display |
| Atelier Flora | `#f5f1ea` | `#3f5d4a` | papel y lino | editorial |
| Automotive | `#0b0c0e` | `#d8dde3` | pintura con barniz | display |
| Horology | `#0d0f14` | `#c9a96b` | acero cepillado | editorial |
| Beverage | `#0f1a12` | `#9bd16b` | vidrio y líquido | display |
| Food | `#f6efe4` | `#c4552d` | cerámica | editorial |
| Fashion | `#efeeea` | `#111111` | mate | display |
| Beauty | `#f4ece8` | `#9c5b4e` | cerámica | editorial |
| Architecture | `#e9e9e6` | `#3b6cff` | concreto | display |

Solo Atelier Flora está construida. Las demás variantes están PLANIFICADAS: existen sus tokens, no
sus experiencias.

## Componentes

React (`@shinovare/design-system/react`) y clases CSS (`.shv-*`):

| Componente | Garantías |
|---|---|
| `Button`, `ButtonLink` | Foco visible; carga con `aria-busy` y botón desactivado; alturas de 36 px (s), 46 px (m) y 56 px (l). Las acciones principales en el teléfono usan m o l (≥ 44 px), y una prueba lo verifica en Flora |
| `Field` | Etiqueta asociada, ayuda y error con `aria-describedby`, `aria-invalid`; el error se anuncia (`role="alert"`) |
| `Segmented`, `Switch`, `Chip` | `Segmented`: grupo `radiogroup` con foco itinerante y flechas. `Switch`: botón con `role="switch"` y `aria-checked`. `Chip`: botón con `aria-pressed` |
| `StatusBadge` | Los cinco estados de la directiva más Real / Prototipo / Concepto (`DELIVERY_STATUS`) |
| `Notice`, `ToastProvider` / `useToast` | Avisos con `role="note"`, o `alert` si son de peligro; notificaciones en una región `role="status"` con `aria-live="polite"` |
| `PhoneFrame`, `LaptopFrame`, `BeforeAfter` | Marcos de presentación que no desbordan en pantallas pequeñas. `BeforeAfter` es un `slider` que se mueve con las flechas y anuncia su posición (`aria-valuetext`); los dos paneles comparten celda, así que el más alto fija la altura, y cada etiqueta vive en su panel |
| `Isotipo`, `Wordmark` | Marca con nombre accesible único |
| `IndexList`, `SectionLabel` | Navegación y numeración editorial |
| `formatMoney` | Moneda con `Intl.NumberFormat` |

## Accesibilidad verificada

Pruebas automáticas, sin declaración de cumplimiento:

- **Contraste por cálculo:** `tokens.test.ts`, más la tabla viva de la guía.
- **axe-core (WCAG 2.0/2.1/2.2 A y AA)** en las páginas públicas, Control, Flora y el formulario
  con errores: sin infracciones serias ni críticas (`tests/e2e/a11y.spec.ts`).
- **Navegación con teclado:** menús con Escape que devuelven el foco, pestañas con flechas y
  tablas desplazables enfocables.
- **Movimiento reducido** respetado en CSS, en el motor y en 3D.
- **`forced-colors`** (alto contraste de Windows): los iconos dibujados con CSS caen a
  `ButtonText`.
