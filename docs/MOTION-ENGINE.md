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
2. **Nunca bloquea una tarea.** La intro no tapa la página ni bloquea el *scroll*: cualquier
   entrada la termina en el acto (el botón, Escape o una tecla que mueva la página, la rueda, un
   toque, un clic o el propio *scroll*). Se reproduce como máximo una vez al día. Comprar, reservar
   o navegar nunca espera a una animación.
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
| Marca persistente (`signature-scene.ts`) | La identidad: el mismo isotipo acompaña al visitante del hero a Evolución | Un lienzo WebGL fijo, por encima del contenido, dibuja el isotipo en cada hueco `[data-mark-slot]` (`data-mark-fill` fija su tamaño). En el hero es pequeña (21 % del alto de la ventana, como mucho 250 px de ancho) y cuelga en el aire de la calle nocturna, dentro de la luz de la farola, como un rótulo: sin reflejo ni sombra de contacto, y con un 20 % menos de luz que en Evolución para que la farola siga siendo lo más brillante del encuadre (la fotografía del hueco recorta su reflejo y baja su brillo lo mismo). Sin 3D, la fotografía del hueco, hecha con la misma geometría, luz y cámara (`scripts/render-stills.mjs`), así que el relevo no se nota. Un toque lo hace girar |
| Luz del titular | Que el titular es metal | CSS: una pasada al cargar (`hero-sheen`) y después sigue al puntero (`--sheen`) |
| Corte de los títulos | Que se entra en una sección nueva | `clip-path` en el ángulo de la costura (33.69°) y una línea de luz en el borde |
| Muestra de material | El material de cada división | Primero entra la tarjeta con el material anterior quieto; a los 280 ms el nuevo lo barre por la costura (`clip-path`), con una sola sombra fija |
| Pósteres del Showcase | Qué hace cada demostración antes de abrirla | El ramo se compone tallo a tallo y se dibuja en el cliente al acercarse el póster (`LazyFloraArt`). El pedido avanza de estado como un panel de aletas y las existencias ruedan como un contador: el texto se mueve, no se funde, así que nunca pierde contraste |
| Objetos del Lab | Qué industria es cada tarjeta | Una fotografía del objeto en la superficie de la tarjeta, con una luz suave encima (la farola de la portada); al pasar el puntero o al enfocarla, esa luz sube, la foto se acerca un 3.5 % y la luz de la costura la cruza |
| Cifras del estimador | Que el resultado cambió | `AnimatedNumber` cuenta hasta el valor nuevo |
| Evolución | Que la marca se abre por su costura | Animaciones ligadas al desplazamiento (`view-timeline`): en 3D lo hace la escena; sin 3D se separan las fotografías de las dos piezas y se enciende la luz de la costura |
| Calle nocturna (`night-street.ts`) | Que la marca está en la calle, de noche, bajo la luz | Un lienzo WebGL 2 detrás del contenido del hero, sin dependencias: una farola de dos cabezas LED a la derecha de la marca, que queda dentro de su luz, y otra más pequeña al fondo de la misma acera, en aire con niebla y nieve que cae. La lejana se aleja lo justo para que sus cabezas queden a la altura del rótulo que hay bajo la marca, a su derecha, y la cercana se pone a la derecha de la lejana; en los teléfonos no cabe y no se dibuja. La niebla se ilumina por dispersión simple desde cada cabeza (muestreo equiangular), calculada una vez por tamaño en una textura de coma flotante; una copia pequeña y desenfocada hace de dispersión múltiple. Cada haz tiene un borde definido, así que el cono se ve en el aire. Los postes son geometría, iluminados por sus cabezas y por la niebla que los rodea. La nieve: unos miles de copos en una sola llamada, cada uno un trazo tan largo como lo que recorre con el obturador abierto, desenfocado según su distancia a la farola y encendido donde le da la luz. Acabado de cine: el destello de las cabezas en el objetivo, curva fílmica, negros profundos, grano y viñeta. En pantallas estrechas el poste crece en lugar de agrandarse la escena. La farola cercana se enciende con un parpadeo y después aparece la nieve: en la intro, a su señal; sin intro, al llegar al hero. Compila sus programas sin esperar al controlador donde existe `KHR_parallel_shader_compile`, y dibuja menos píxeles (hasta la mitad por lado) cuando los fotogramas llegan tarde durante 1,5 s. Se detiene fuera de pantalla y en pestañas ocultas; si el movimiento pasa a reducido, queda un fotograma fijo |
| Intro (`hero-intro.ts`, `hero-state.ts`) | Que la marca nace en la calle, bajo la farola | Se rueda en el propio hero, sin telón. Los textos están desde la primera pintura, tenues. La S se forma con puntos de luz en su sitio, a oscuras, con la farola lejana encendida. A los 1,75 s la farola cercana parpadea y se enciende, la nieve aparece con su luz y el metal de la S sube con ese mismo parpadeo. La cámara empieza cerca de la S (zoom 1,24) y se aleja hasta el encuadre del hero; la calle y la S comparten ese zoom alrededor del centro de la S, así que nunca se despegan. A los 2,55 s suben los textos y al final la barra. Un solo reloj (`hero-state.ts`) dirige la calle, la S y los textos. Hasta que la S está lista la toma se queda en su primer fotograma, con un límite de 1,5 s |
| Salida del hero (`HeroScroll.tsx`, GSAP ScrollTrigger) | Que se entra en la noche, hacia la marca | Ligada al *scroll* sin suavizado: la calle y la S se quedan atrás (0,62 de la velocidad) y la página sube por encima; los textos, a 0,70, pasan bajo la S mientras se apagan. La cámara empuja hacia la S (zoom hasta 1,22) y la calle se oscurece desde los bordes. La S gira un poco al pasar. Nada se fija con *pin* |
| Suelo mojado y aire (`night-street.ts`) | Que ha llovido y que el aire se mueve | Charcos de metro y medio fijados al plano de la calle, que reflejan el resplandor de la niebla con el término de Fresnel del agua, con ondas lentas. Bajo cada cabeza, una estela de reflejo hasta el horizonte. La niebla se mueve en cuatro capas, más grandes y lentas al fondo. El puntero aparta la nieve (más la cercana) y el *scroll* la arrastra con *parallax* por profundidad |
| Fotografía de la calle | Lo mismo, sin WebGL | Donde no deben correr escenas WebGL (nivel `low`: GPU por software, poca memoria, ahorro de datos o movimiento reducido al cargar) o no pueden (sin WebGL 2, o la GPU rechaza los programas), una imagen de la misma escena (`NIGHT_STILLS`) ocupa su sitio: la ancha en escritorio y la alta en teléfonos, escalada y movida para que el poste quede donde lo pondría la escena viva. Solo lleva la farola cercana: la lejana depende de dónde caen los textos en cada pantalla. Con ahorro de datos no se descarga y queda la noche en CSS |
| Teatro de las divisiones (`DivisionTheatre.tsx`, `theatre/`) | Qué hace cada una de las 11 divisiones, con su propia escena | Un lienzo WebGL fijo (`position: sticky`) detrás de la lista de divisiones: once escenas 3D en fila, una por división, cada una sobre su pedestal bajo un foco con su cono de luz y polvo. El *scroll* mueve la cámara de una a otra (sin *pin* ni suavizado): llega, se detiene mientras se lee el texto y sigue. En escritorio el objeto queda a la derecha y el texto a la izquierda, sobre la parte oscura del encuadre; en teléfonos el objeto arriba y el texto abajo. Studio: las piezas de una interfaz encajan en su rejilla. Control: el portátil se abre y el panel arranca con cifras de demostración. Connect: cinco sistemas se enlazan con el centro; la línea de pagos, discontinua y en ámbar, espera credenciales. Tap: una tarjeta se acerca al lector del teléfono y se abre el menú (ilustración). Local: cae un alfiler en la maqueta del barrio. Dashboard: las barras de la semana suben. Intelligence: las señales recorren la red hasta una puerta de política y no la cruzan (sin modelo). Experiences: tres pantallas con prototipos del Lab. Commerce: tres productos cambian de acabado. Infrastructure: una sonda intenta cruzar al otro negocio y la pared la detiene. Security: el dial gira y los cerrojos se cierran. Solo existen las escenas cercanas a la cámara; el resto se construye cuando el navegador está libre y se compila antes de verse. Las escenas que no se ven no se dibujan ni se animan. Los textos de cada división entran y salen con GSAP ScrollTrigger. Sin 3D (movimiento reducido, nivel `low` o una GPU que rechaza los programas), las divisiones son una cuadrícula y cada tarjeta lleva una fotografía de su escena, hecha con el mismo 3D (`scripts/render-theatre.mjs`); solo entonces se descargan esas fotografías |
| Un pedido, de la mesa al panel (`OrderFlow.tsx`, `flow/`) | Qué pasa cuando alguien pide en Casa Comal, el restaurante inventado de las demos, y qué existe hoy de cada paso | Un solo plano continuo en un lienzo WebGL fijo detrás de los siete pasos, construido a escala en metros: la mesa 4 con su tarjeta de mesa, la cocina y la oficina, cada una bajo su lámpara con su cono de luz y polvo, en una sala de listones de nogal. El *scroll* lleva la cámara por una curva (sin *pin*): el teléfono se acerca y toca la tarjeta (con ondas), la cámara entra en la pantalla y se ve la carta, el pedido (las cantidades suben), el pago («Pago de prueba · no se cobra nada», procesando y «Pagado · simulación»); una señal viaja hasta la tableta de la cocina, donde el pedido A-1043 entra en «Recibido» y pasa a «En preparación»; la impresora saca la comanda, que se curva al salir; otra señal llega al monitor de la oficina, donde las ventas de hoy suben $29.00 y el pedido aparece el primero. Todo va hacia delante y hacia atrás con el *scroll*. Las pantallas son lienzos 2D que se redibujan solo cuando cambia su estado. Cada pantalla y la comanda llevan su etiqueta (DEMO, SIMULACIÓN, ILUSTRACIÓN, DATOS FICTICIOS) y el escenario muestra siempre «Simulación · datos ficticios». Cada paso dice en palabras su estado real: la lectura NFC está planificada (hoy la mesa usa un QR), el cobro está pendiente de credenciales, la comanda del Lab se genera en el navegador. Los textos entran y salen con GSAP ScrollTrigger, que también enciende la marca del paso. Sin 3D (movimiento reducido, nivel `low` o una GPU que rechaza los programas), los pasos son una cuadrícula con una imagen fija de cada plano, hecha con el mismo 3D (`scripts/render-theatre.mjs --flow`); solo entonces se descargan |
| Luz del estudio del Lab (`lab/light.ts`, `LightControl.tsx`) | Cómo cambia un acabado con la luz | El reloj y el coche se iluminan solo con su entorno de estudio, sin luces directas, sobre un lienzo transparente; girar ese entorno (`scene.environmentRotation`) mueve la luz y todos los reflejos a la vez, como mover los softboxes alrededor del producto. El deslizador lleva la luz con un amortiguado exponencial por el camino corto (359° está a un grado de 0°); «Pasar la luz» da una vuelta en 3,6 s con una curva de entrada y salida. El bucle del coche sigue durmiendo cuando nada se mueve. Con movimiento reducido no hay barrido y el deslizador coloca la luz de una vez, en un solo fotograma. La bebida no lo lleva: su fondo de estudio se ve a través del vaso y dejaría de coincidir con los reflejos |
| Focos de Evolución (`studio-light.ts`) | Que la marca se abre bajo la luz | Dos lienzos 2D. Detrás de la marca, una capa quieta que se pinta una vez por tamaño: dos focos sobre la marca, con sus haces (degradado cónico y máscara radial con la misma caída que lee la lluvia). Delante, la lluvia: unas 370 gotas (120 en pantallas estrechas, donde el lienzo va a un píxel por píxel CSS porque se envía a la pantalla en cada fotograma) que caen inclinadas hacia la izquierda, como un trazo corto según su velocidad, tenues en la oscuridad y brillantes al cruzar la luz, dibujadas en seis niveles de brillo con un trazo por nivel. Unas 120 motas (60 en pantallas estrechas) flotan dentro de los haces y el puntero que cruza la luz las remueve. Se detiene fuera de pantalla, en pestañas ocultas y mientras suena la intro; con movimiento reducido queda un fotograma fijo |
| Titular de Evolución | Que la frase se lee a medida que la marca se abre | Cada palabra (`Words`) se enciende con el mismo `view-timeline` de la escena, con un desfase por palabra (`--i`) |
| Nombre del pie | Cierre de la página | `SHINOVARE` en la serif a todo el ancho; sube desde el borde de la página al entrar el pie (`animation-timeline: view()`) |

Con movimiento reducido todo queda en su estado final: sin intro, sin 3D animado, sin cortes ni
barridos, la calle nocturna en su fotografía, el ramo del póster terminado, las palabras encendidas
y el polvo quieto (un solo fotograma, siempre el mismo: las motas salen de un generador con semilla).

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

**La fotografía de la calle.** `scripts/render-night.mjs` dibuja la calle nocturna con su propio
código WebGL 2 en Chromium sin ventana (64 muestras de niebla por píxel y cabeza, la nieve quieta a
los 9,4 s) y guarda dos WebP en `public/images/night/`:

- la ancha, para escritorio: 2700 × 1250 (30 KB). Es el hero de 1440 × 900 ensanchado a 2,16:1, con
  2 m de cielo sobre la farola, los que enseña una pantalla de 2560 × 1440;
- la alta, para teléfonos: 780 × 2400 (27 KB), con el poste más alto de las pantallas estrechas.

Las dos llevan solo la farola cercana. La lejana se coloca junto al rótulo que hay bajo la marca, y
ese rótulo cae en otro sitio respecto al poste en cada tamaño de pantalla: dibujada en la imagen,
a 2560 × 1440 quedaba detrás del titular.

La página elige una según el diseño, la escala y la mueve para que el poste caiga donde lo pondría
la escena viva y, si eso dejara un borde del hero sin cubrir, la mueve los pocos píxeles que hacen
falta. `test/night-street.test.ts` lo comprueba con ocho tamaños medidos en el navegador.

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
corre. Así nunca aparece una pantalla negra en equipos sin capacidad. Si el JavaScript de la página
no llega a ejecutarse, los textos suben solos a los 7 s.

Las escenas ligadas al *scroll* usan GSAP y ScrollTrigger (D-25), cargados cuando la página está
inactiva o con el primer *scroll* (`components/site/cinema/gsap.ts`). Las curvas de SIGNATURE se
registran como *eases* (`shv.glide`, etc.). El *scroll* es siempre el del navegador: sin capas de
suavizado y sin *pins*. Con movimiento reducido no se construye ninguna.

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
