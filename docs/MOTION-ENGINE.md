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
| `low` | Sin WebGL; **WebGL por software** (SwiftShader, llvmpipe, Basic Render Driver o un contexto con `failIfMajorPerformanceCaveat` que falla); ahorro de datos; movimiento reducido; ≤ 2 núcleos; ≤ 2 GB de memoria | Las fotografías del isotipo (renderizadas con el mismo motor 3D); sin escena WebGL |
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
| Marca persistente (`signature-scene.ts`) | La identidad: el mismo isotipo acompaña al visitante del hero a Evolución | Un lienzo WebGL fijo, por encima del contenido, dibuja el isotipo en cada hueco `[data-mark-slot]` (`data-mark-fill` fija su tamaño). En el hero se apoya en el suelo de espejo del estudio, con su reflejo (`createMirrorReflection`) y su sombra de contacto. Sin 3D, la fotografía del hueco, hecha con la misma geometría, luz y cámara (`scripts/render-stills.mjs`), así que el relevo no se nota. Un toque lo hace girar |
| Luz del titular | Que el titular es metal | CSS: una pasada al cargar (`hero-sheen`) y después sigue al puntero (`--sheen`) |
| Corte de los títulos | Que se entra en una sección nueva | `clip-path` en el ángulo de la costura (33.69°) y una línea de luz en el borde |
| Muestra de material | El material de cada división | Primero entra la tarjeta con el material anterior quieto; a los 280 ms el nuevo lo barre por la costura (`clip-path`), con una sola sombra fija |
| Pósteres del Showcase | Qué hace cada demostración antes de abrirla | El ramo se compone tallo a tallo y se dibuja en el cliente al acercarse el póster (`LazyFloraArt`). El pedido avanza de estado como un panel de aletas y las existencias ruedan como un contador: el texto se mueve, no se funde, así que nunca pierde contraste |
| Objetos del Lab | Qué industria es cada tarjeta | Una fotografía del objeto en la superficie de la tarjeta, con una luz suave encima (la farola de la portada); al pasar el puntero o al enfocarla, esa luz sube, la foto se acerca un 3.5 % y la luz de la costura la cruza |
| Cifras del estimador | Que el resultado cambió | `AnimatedNumber` cuenta hasta el valor nuevo |
| Evolución | Que la marca se abre por su costura | Animaciones ligadas al desplazamiento (`view-timeline`): en 3D lo hace la escena; sin 3D se separan las fotografías de las dos piezas y se enciende la luz de la costura |
| Luz nocturna (`studio-light.ts`) | Que la marca está en la calle, de noche, bajo la luz (hero) o bajo dos focos (Evolución) | Dos lienzos 2D. Detrás de la marca, una capa quieta que se pinta una vez por tamaño: en el hero, una farola de dos cabezas a la derecha de la marca (poste, brazo y cabezas con chaflanes en grafito, lentes encendidas y su halo) y otra más pequeña y tenue al fondo de la calle, al otro lado; sus haces (degradado cónico y máscara radial con la misma caída que lee la lluvia) y, en el suelo mojado, el charco de luz y el reflejo alargado de cada lente. En Evolución, dos focos sobre la marca. Delante, la lluvia: unas 680 gotas (220 en pantallas estrechas, donde el lienzo va a un píxel por píxel CSS porque se envía a la pantalla en cada fotograma; algo más de la mitad en Evolución) que caen inclinadas hacia la izquierda, como un trazo corto según su velocidad, tenues en la oscuridad y brillantes al cruzar la luz, dibujadas en seis niveles de brillo con un trazo por nivel; las cercanas caen más rápido y llegan más abajo del horizonte. Unas 120 motas flotan dentro de los haces y el puntero que cruza la luz las remueve. Se detiene fuera de pantalla, en pestañas ocultas y mientras suena la intro; con movimiento reducido queda un fotograma fijo |
| Encendido de la farola | Que la luz de la escena se enciende | CSS: al acabar la intro (o al llegar al hero), la capa de la farola se enciende con un solo parpadeo en 1.5 s (`lamp-on`) y la lluvia aparece 450 ms después (`rain-in`). Las dos son animaciones de opacidad que la intro y la salida de pantalla pausan; con movimiento reducido no hay ninguna |
| Titular de Evolución | Que la frase se lee a medida que la marca se abre | Cada palabra (`Words`) se enciende con el mismo `view-timeline` de la escena, con un desfase por palabra (`--i`) |
| Nombre del pie | Cierre de la página | `SHINOVARE` en la serif a todo el ancho; sube desde el borde de la página al entrar el pie (`animation-timeline: view()`) |

Con movimiento reducido todo queda en su estado final: sin intro, sin 3D animado, sin cortes ni
barridos, el ramo del póster terminado, las palabras encendidas y el polvo quieto (un solo
fotograma, siempre el mismo: las motas salen de un generador con semilla).

## Motor 3D

| Pieza | Función |
|---|---|
| `createStage` | Renderizador con nivel de calidad, pausa fuera de pantalla, limitador de densidad y liberación de recursos |
| `createStudioEnvironment` | Iluminación de estudio procedimental (PMREM), sin texturas HDR externas: *softbox* superior, suelo gris, dos tiras frontales que se deslizan al girar `scene.environmentRotation`, tiras laterales, contraluz y un acento azul rasante |
| `createMaterial` | Materiales PBR: titanio pulido, metal cepillado, cerámica, cristal óptico, fibra de carbono, mate; texturas generadas en tiempo de ejecución |
| `createIsotipo` | Isotipo extruido a partir de la geometría de los tokens, con la costura como plano de corte |
| `createFormation` | Partículas con sombreador GLSL propio que forman el isotipo |
| `createContactShadow` | Sombra de contacto suave: un degradado radial dibujado en un *canvas*, sin mapas de sombras |
| `createMirrorReflection` | Reflejo en un suelo oscuro pulido sin una segunda pasada: las mallas del objeto se dibujan otra vez, reflejadas, con materiales que se desvanecen bajo el suelo. Un fragmento que quedaría por debajo de medio nivel de 255 se descarta antes de iluminarse |

**Fotografías desde el motor.** `scripts/render-stills.mjs` abre Chromium sin ventana, carga el
motor 3D del repositorio tal cual y acumula 96 muestras por imagen (antialias, sombras suaves de una
luz de área y el desenfoque del espejo). Así salen la marca del hero, sus dos piezas, las seis
muestras de material y cinco portadas del Lab (objetos modelados en código, en
`scripts/stills/props.ts`). Las portadas de reloj, coche y bebida salen de sus escenas 3D con
`scripts/lab-posters.mjs covers`. No se descarga nada: ni modelos, ni HDR, ni texturas.

Las imágenes con transparencia (la marca y sus piezas) pierden al guardarse la cola invisible de los
degradados: los píxeles con alfa 1 o 2 de 255 pasan a transparentes. WebP guarda el alfa sin
pérdida, y esa cola costaba alrededor de un 10 % del archivo. En `/lab`, con la ventana ancha, la primera fila
de tarjetas llega con la página, sin entrada: la entrada espera a los scripts y retrasaba la foto
principal (medición en [PERFORMANCE.md](PERFORMANCE.md)). En pantallas más estrechas esas tarjetas
quedan debajo del texto inicial y conservan su entrada.

**La luz de la marca en vivo.** Las caras pulidas de la S son espejos planos. Cuando la marca gira,
su reflejo gira el doble, y el *softbox* que las ilumina en la fotografía es estrecho. Con el estudio
quieto, el vaivén y el puntero llevaban las caras a la parte oscura del estudio la mitad del tiempo, y
la S cromada de la fotografía pasaba a gris plomo en cuanto llegaba el 3D. En el teléfono y en
Evolución ocurría siempre, porque allí la S está centrada y en la fotografía está a la derecha.

Ahora el estudio gira con la marca, 1,86 veces su giro. Además se gira y se inclina el ángulo que hay
entre el sitio de la S en el encuadre y el de la fotografía. Así la S conserva la luz de la fotografía
en el hero del escritorio, en el del teléfono y en Evolución, y los reflejos todavía se deslizan un
poco. Para estudiar esos ángulos, `scripts/render-stills.mjs --preview <carpeta> hero` acepta
`--opt ry=…`, `rx=…`, `yaw=…` y `tilt=…`.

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
