# SHINOVARE MOTION ENGINE y motor 3D

Estado: **IMPLEMENTADO Y PROBADO** (curvas, resortes, matemáticas, geometría, niveles de calidad).
El comportamiento en GPU reales está **PENDIENTE DE PRUEBAS**: ver [PERFORMANCE.md](PERFORMANCE.md).

Paquetes:

- `packages/motion-engine`: sin dependencias, salvo React como *peer*;
- `packages/three-engine`: three 0.187.

## Reglas de movimiento

1. **Cada animación explica algo:**
   - una flor que entra en el ramo;
   - un estado que cambia;
   - una sección que se revela;
   - el isotipo que se forma.
2. **Nunca bloquea una tarea.** La intro se salta con un botón o con Escape, y se reproduce como
   máximo una vez al día. La página que hay debajo funciona sin ella. Comprar, reservar o navegar
   nunca espera a una animación.
3. **Movimiento reducido.** Con `prefers-reduced-motion: reduce`, o la preferencia guardada en el
   pie de página:
   - no hay intro;
   - no hay *parallax*;
   - las revelaciones aparecen sin desplazamiento;
   - el 3D queda estático.
4. **Fuera de pantalla no se anima.**
   - El escenario 3D se pausa con `IntersectionObserver` y con `visibilitychange`.
   - Cada región `[data-play]` recibe `data-playing` mientras está en pantalla (con un margen del
     10 %). Si no lo tiene, el CSS pausa todas las animaciones de su interior.
   - El brillo del titular solo sigue al puntero con el hero en pantalla.
5. **El movimiento se queda en el compositor** mientras alguien puede tocar la página:
   `transform`, `opacity` y `clip-path`, no máscaras ni filtros animados
   ([DECISIONS.md](DECISIONS.md#d-24)).

## API del motor de movimiento

| Módulo | Contenido |
|---|---|
| `easing` | `cubicBezier`, `CURVES` (`glide`, `precise`, `enter`, `exit`, `seam`), `cssCurve`. Son **las mismas** curvas que los tokens CSS, y una prueba lo verifica |
| `spring` | Resortes con integración de paso fijo, independiente de la frecuencia de pantalla. Preajustes `gentle`, `snappy`, `heavy` (objetos 3D, sin rebote) y `bouncy` (confirmaciones) |
| `ticker` | Un único `requestAnimationFrame` compartido por todos los suscriptores |
| `math` | `clamp`, `lerp`, `mapRange`, `smoothstep`, `damp` (amortiguación independiente de los fotogramas), PRNG con semilla |
| `geometry` | Punto en polígono, remuestreo de contornos para *morphing*, muestreo de puntos dentro de un polígono, desplazamientos escalonados para vistas explosionadas |
| `dom` | Progreso de *scroll*, revelado al entrar en vista, división de texto, puntero magnético, FLIP, View Transitions con alternativa, vibración háptica donde exista |
| `react` | `useReducedMotion`, `useInView`, `useScrollProgress`, `useReveal`, `useFrame` |
| `preferences` | Movimiento reducido, señales del dispositivo y decisión del nivel de calidad. `documentMotionReduced()` lee la preferencia de la página (`html[data-motion]`, la elegida en el pie; si no hay, la del sistema) y `onDocumentMotionChange()` avisa cuando cambia |

## Niveles de calidad (`decideTier`)

| Nivel | Cuándo | Qué se muestra |
|---|---|---|
| `low` | Sin WebGL; **WebGL por software** (SwiftShader, llvmpipe, Basic Render Driver o un contexto con `failIfMajorPerformanceCaveat` que falla); ahorro de datos; movimiento reducido; ≤ 2 núcleos; ≤ 2 GB de memoria | Isotipo estático en SVG/CSS; sin escena WebGL |
| `medium` | Solo WebGL 1; pantallas táctiles con ≤ 4 núcleos o ≤ 4 GB; pantallas de más de 2 millones de píxeles sin un equipo potente | WebGL con antialiasing, densidad de píxeles ≤ 1.5 y 9 000 partículas |
| `high` | ≥ 8 núcleos y ≥ 8 GB sin pantalla táctil, y el resto de equipos con pantallas de tamaño normal | WebGL con antialiasing, densidad ≤ 2 y 16 000 partículas |

- **Ajuste en marcha:** si la escena baja de 45 fps durante dos segundos seguidos, reduce la
  densidad de píxeles en pasos de 0.5. Prefiere perder resolución antes que fotogramas.
- **Parámetros de URL** para demostraciones y pruebas:
  - `?quality=low|medium|high` fuerza el nivel;
  - `?intro=0|1` controla la intro.
- **Señal de renderizado por software:** se añadió tras medir una tarea de ≈1.1 s al iniciar el 3D
  en CPU. Ver [DECISIONS.md](DECISIONS.md#d-15).

## Movimiento de la portada

Cada pieza, qué explica y cómo se mueve:

| Pieza | Qué explica | Técnica |
|---|---|---|
| Marca persistente (`signature-scene.ts`, `MarkArt.tsx`) | La identidad: el mismo isotipo acompaña al visitante del hero a Evolución | Un lienzo WebGL fijo dibuja el isotipo en cada hueco `[data-mark-slot]`, con un recorte por hueco. Sin 3D, el SVG del hueco, con los mismos materiales. Un toque lo hace girar |
| Luz del titular | Que el titular es metal | CSS: una pasada al cargar (`hero-sheen`) y después sigue al puntero (`--sheen`) |
| Corte de los títulos | Que se entra en una sección nueva | `clip-path` en el ángulo de la costura (33.69°) y una línea de luz en el borde |
| Muestra de material | El material de cada división | Primero entra la tarjeta con el material anterior quieto; a los 280 ms el nuevo lo barre por la costura (`clip-path`), con una sola sombra fija |
| Pósteres del Showcase | Qué hace cada demostración antes de abrirla | El ramo se compone tallo a tallo y se dibuja en el cliente al acercarse el póster (`LazyFloraArt`). El pedido avanza de estado como un panel de aletas y las existencias ruedan como un contador: el texto se mueve, no se funde, así que nunca pierde contraste |
| Objetos del Lab | Qué industria es cada tarjeta | El trazo se dibuja al entrar la tarjeta |
| Cifras del estimador | Que el resultado cambió | `AnimatedNumber` cuenta hasta el valor nuevo |
| Evolución | Que la marca se abre por su costura | Animaciones ligadas al desplazamiento (`view-timeline`) |

Con movimiento reducido todo queda en su estado final: sin intro, sin 3D animado, sin cortes ni
barridos, y el ramo del póster terminado.

## Motor 3D

| Pieza | Función |
|---|---|
| `createStage` | Renderizador con nivel de calidad, pausa fuera de pantalla, limitador de densidad y liberación de recursos |
| `createStudioEnvironment` | Iluminación de estudio procedimental (PMREM), sin texturas HDR externas: *softbox* superior, suelo gris, dos tiras frontales que se deslizan al girar `scene.environmentRotation`, tiras laterales, contraluz y un acento azul rasante |
| `createMaterial` | Materiales PBR: titanio pulido, metal cepillado, cerámica, cristal óptico, fibra de carbono, mate; texturas generadas en tiempo de ejecución |
| `createIsotipo` | Isotipo extruido a partir de la geometría de los tokens, con la costura como plano de corte |
| `createFormation` | Partículas con sombreador GLSL propio que forman el isotipo |
| `createContactShadow` | Sombra de contacto suave: un degradado radial dibujado en un *canvas*, sin mapas de sombras |

`webglAvailable()` y el script previo al pintado deciden antes del primer fotograma si la intro
corre. Así nunca aparece una pantalla negra en equipos sin capacidad.

## Pruebas

`packages/motion-engine/test/motion.test.ts` tiene 15 casos:

- extremos de las curvas;
- convergencia y ausencia de sobreoscilación con amortiguación crítica;
- independencia de la frecuencia (30 Hz frente a 120 Hz);
- determinismo del PRNG;
- geometría;
- niveles para equipos débiles;
- reconocimiento del renderizado por software.

E2E en `tests/e2e/site.spec.ts`:

- la intro se salta;
- no se reproduce con movimiento reducido;
- la demostración de movimiento lo indica.
