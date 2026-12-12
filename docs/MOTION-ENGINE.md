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
4. **Fuera de pantalla no se anima.** El escenario 3D se pausa con `IntersectionObserver` y con
   `visibilitychange`.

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
| `preferences` | Movimiento reducido, señales del dispositivo y decisión del nivel de calidad |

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

## Motor 3D

| Pieza | Función |
|---|---|
| `createStage` | Renderizador con nivel de calidad, pausa fuera de pantalla, limitador de densidad y liberación de recursos |
| `createStudioEnvironment` | Iluminación de estudio procedimental (PMREM), sin texturas HDR externas |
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
