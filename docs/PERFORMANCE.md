# Rendimiento — objetivos y mediciones

Los objetivos de la directiva (sección 17) **son objetivos, no resultados**. Abajo se separa lo que
se midió, cómo, y lo que todavía no se ha medido.

## Objetivos

| Métrica | Objetivo |
|---|---|
| LCP (pintado del elemento principal) | ≤ 2.5 s |
| INP (respuesta a la interacción) | ≤ 200 ms |
| CLS (desplazamiento de diseño) | ≤ 0.1 |
| Animación | cerca de 60 FPS en dispositivos compatibles |

## Medición de laboratorio del 2026-12-12

- **Herramienta:** `node scripts/measure-performance.mjs http://localhost:3000 --runs=3`.
- **Datos crudos:** [`evidence/performance/performance-2026-12-12.json`](../evidence/performance/performance-2026-12-12.json).
- **Entorno:**
  - compilación de producción (`next build && next start`);
  - Chromium 158 sin interfaz, con **GPU por software (SwiftShader)**;
  - Node 22.23;
  - mediana de 3 ejecuciones por página.
- **Perfiles:**
  - Escritorio: 1440×900, sin limitar CPU ni red.
  - Teléfono: Pixel 7 emulado, CPU 4× más lenta, red de 150 ms RTT, 1.6 Mbps de bajada y 750 kbps
    de subida.

| Perfil | Página | LCP | CLS | INP (lab) | TBT | FPS al desplazar | Fotograma p95 |
|---|---|---|---|---|---|---|---|
| Escritorio | Inicio | 184 ms | 0 | 56 ms | 30 ms | 59.9 | 16.7 ms |
| Escritorio | Inicio · 3D forzado (`?quality=high`) | 144 ms | 0 | 80 ms | 1 174 ms | 59.9 | 33.3 ms |
| Escritorio | Atelier Flora | 184 ms | 0 | 40 ms | 0 ms | 59.9 | 16.7 ms |
| Escritorio | SIGNATURE | 124 ms | 0 | 24 ms | 5 ms | 59.9 | 16.7 ms |
| Escritorio | Experience Lab | 120 ms | 0 | — | 0 ms | 59.9 | 16.8 ms |
| Escritorio | Control · acceso | 148 ms | 0 | 16 ms | 0 ms | 59.9 | 16.7 ms |
| Teléfono | Inicio | 796 ms | 0 | 112 ms | 383 ms | 59.9 | 16.7 ms |
| Teléfono | Inicio · 3D forzado | 836 ms | 0 | 184 ms | 1 806 ms | 30.0 | 50.0 ms |
| Teléfono | Atelier Flora | 924 ms | 0.025 | 104 ms | 242 ms | 59.9 | 16.7 ms |
| Teléfono | SIGNATURE | 872 ms | 0.012 | 56 ms | 355 ms | 59.9 | 16.8 ms |
| Teléfono | Experience Lab | 696 ms | 0 | — | 164 ms | 59.9 | 16.7 ms |
| Teléfono | Control · acceso | 708 ms | 0.03 | 24 ms | 121 ms | 59.9 | 16.7 ms |

«—» indica que esa página no tiene interacciones en el guion de medición.

**Lectura:**

- En estas condiciones, **todas las páginas cumplen LCP, CLS e INP**.
- La excepción de fluidez es el **3D forzado sobre GPU por software en el teléfono**: 30 FPS y un
  TBT de 1.8 s.
- Precisamente por eso, la portada **ya no ejecuta el 3D en tiempo real cuando detecta WebGL por
  software** ([DECISIONS.md](DECISIONS.md#d-15)).

Antes de ese cambio, la portada normal medía:

| Perfil | TBT | INP |
|---|---|---|
| Escritorio | 1 232 ms | — |
| Teléfono | 1 941 ms | 184–224 ms |

El perfil de CPU mostró una sola tarea de ≈1.1 s. Casi toda era compilación de WebGL y generación
del entorno de iluminación (PMREM).

## Qué **no** se ha medido

Tiene estado **PENDIENTE DE PRUEBAS**:

- **GPU reales.** Las filas «3D forzado» miden el peor caso (3D en CPU). El comportamiento con una
  GPU de verdad no se ha medido aquí.
- **Dispositivos físicos** (iPhone, Android de gama media o baja) ni Safari o Firefox.
- **Datos de campo de usuarios reales** (CrUX o RUM): no hay despliegue público.
- **INP real.** El INP de laboratorio sale de interacciones guionizadas (clics y teclas) medidas
  con Event Timing. El INP real depende de lo que hagan las personas.

## Técnicas aplicadas

Cada técnica de la sección 17 de la directiva, con su estado:

| Técnica | Estado |
|---|---|
| Carga diferida del 3D | IMPLEMENTADO Y PROBADO: la escena se importa dinámicamente después de la hidratación, y la prueba E2E de la intro la carga |
| Niveles de detalle adaptativos | IMPLEMENTADO Y PROBADO: tres niveles, partículas 9 000 / 16 000 y densidad de píxeles 1–2 con ajuste en marcha ([MOTION-ENGINE.md](MOTION-ENGINE.md)) |
| Pausa fuera de pantalla | IMPLEMENTADO, PENDIENTE DE PRUEBAS: `IntersectionObserver` y `visibilitychange`, sin prueba automática propia |
| Alternativa sin WebGL | IMPLEMENTADO Y PROBADO: isotipo estático |
| Movimiento reducido | IMPLEMENTADO Y PROBADO (E2E) |
| Texturas comprimidas | No aplica todavía: no se cargan texturas; se generan en tiempo de ejecución. KTX2 está planificado para los configuradores con modelos GLB |
| Imágenes WebP/AVIF | Las ilustraciones son SVG o CSS. Las fotos subidas se aceptan en WebP/AVIF/JPEG/PNG y se sirven tal cual; convertirlas o redimensionarlas está PLANIFICADO |
| Navegación accesible | IMPLEMENTADO Y PROBADO (axe-core y teclado) |
| Pantallas pequeñas y grandes | IMPLEMENTADO Y PROBADO: escritorio de 1440×900 y Pixel 7 (412 px), sin desplazamiento lateral |

## Repetir la medición

```bash
npm run build && npm start            # en otra terminal
node scripts/measure-performance.mjs http://localhost:3000 --runs=3
```

El resultado se guarda en `evidence/performance/performance-AAAA-MM-DD.json`.
