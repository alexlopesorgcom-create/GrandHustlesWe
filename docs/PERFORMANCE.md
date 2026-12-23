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

## Medición de laboratorio del 2026-12-23 · teatro de divisiones y pedido continuo

Tanda posterior al teatro de las once divisiones, la secuencia «Un pedido, de la mesa al panel» y
la luz giratoria del Lab.

- **Herramienta y entorno:** los mismos que en las tandas anteriores (Chromium sin ventana con GPU
  por software; escritorio 1440 × 900 sin limitar; teléfono Pixel 7 con la CPU 4× más lenta y red
  de 150 ms y 1,6 Mbps). Tres pasadas por página; la tabla da la mediana.
- **Filas nuevas:** «Teatro · 3D forzado» y «Pedido · 3D forzado» cuentan los fotogramas mientras
  se recorren esas escenas, una vez dibujadas (`scrollFrom` en el script). Antes solo se medían los
  primeros 4000 px de la portada.
- **Datos crudos:** [`evidence/performance/performance-2026-12-23-464b74f.json`](../evidence/performance/performance-2026-12-23-464b74f.json).
- **Código medido:** commit `464b74f`.

| Perfil | Página | LCP | CLS | INP (lab) | TBT | FPS al desplazar | Fotograma p95 |
|---|---|---|---|---|---|---|---|
| Escritorio | Inicio (`/en`) | 268 ms | 0 | 88 ms | 93 ms | 59.9 | 16.8 ms |
| Escritorio | Inicio · 3D forzado (`?quality=high`) | 256 ms | 0 | 440 ms | 4 737 ms | 5 | 633 ms |
| Escritorio | Teatro · 3D forzado | 264 ms | 0 | — | 4 830 ms | 4.6 | 700 ms |
| Escritorio | Pedido · 3D forzado | 272 ms | 0 | — | 4 932 ms | 2.6 | 433 ms |
| Escritorio | Atelier Flora | 288 ms | 0 | 80 ms | 9 ms | 59.9 | 16.7 ms |
| Escritorio | SIGNATURE | 292 ms | 0 | 40 ms | 108 ms | 59.9 | 16.7 ms |
| Escritorio | Experience Lab | 288 ms | 0 | — | 2 ms | 59.9 | 16.7 ms |
| Escritorio | Lab · Brote | 200 ms | 0 | 64 ms | 41 ms | 59.9 | 16.8 ms |
| Escritorio | Brote · 3D forzado | 212 ms | 0 | 1 136 ms | 8 092 ms | 2.4 | 500 ms |
| Escritorio | Control · acceso | 212 ms | 0 | 16 ms | 26 ms | 59.9 | 16.8 ms |
| Teléfono | Inicio (`/en`) | 1 356 ms | 0.014 | 80 ms | 959 ms | 59.9 | 16.8 ms |
| Teléfono | Inicio · 3D forzado | 1 404 ms | 0.014 | 624 ms | 3 226 ms | 3.2 | 700 ms |
| Teléfono | Teatro · 3D forzado | 1 280 ms | 0.014 | — | 2 849 ms | 3.5 | 733 ms |
| Teléfono | Pedido · 3D forzado | 1 232 ms | 0.014 | — | 4 450 ms | 2.5 | 500 ms |
| Teléfono | Atelier Flora | 1 356 ms | 0.025 | 96 ms | 328 ms | 59.9 | 16.8 ms |
| Teléfono | SIGNATURE | 1 332 ms | 0.013 | 64 ms | 580 ms | 59.9 | 16.7 ms |
| Teléfono | Experience Lab | 1 060 ms | 0.001 | — | 352 ms | 59.9 | 16.7 ms |
| Teléfono | Lab · Brote | 1 124 ms | 0.002 | 152 ms | 608 ms | 59.9 | 33.4 ms |
| Teléfono | Brote · 3D forzado | 1 104 ms | 0.002 | 1 216 ms | 2 568 ms | 0.3 | 6 466 ms |
| Teléfono | Control · acceso | 984 ms | 0.03 | 32 ms | 213 ms | 59.9 | 16.7 ms |

**Lectura:**

- **Lo que recibe un visitante en esta máquina cumple LCP, CLS e INP en todas las páginas**, y
  desplaza a 59,9 FPS. En el Inicio sin forzar, el teatro y el pedido son imágenes fijas: la GPU por
  software cuenta como nivel `low`, que no carga el 3D.
- **Con el 3D forzado sobre GPU por software (el peor caso), el teatro y el pedido bajan a 2,5–5
  FPS** y el TBT sube a 2,8–4,9 s. El INP del Inicio forzado llega a 440 ms en escritorio y a 624 ms
  en el teléfono (antes, 112 y 144 ms: entonces el teatro no existía). En la web real este caso no
  se da, porque el nivel `low` no carga el 3D.
- **El coste es de píxeles, no de CPU por fotograma.** Se contaron las llamadas de dibujo
  envolviendo el contexto WebGL desde fuera de la web, en escritorio y en un iPhone 13 emulado:
  el teatro hace 16–31 por fotograma y el pedido 9–20. Los lienzos fuera de pantalla hacen 0. Todo
  está muy por debajo del presupuesto de unas 100 para teléfonos.
- **TBT del Inicio en el teléfono: 959 ms de mediana** (234 ms en la tanda anterior). Parte es ruido
  de la máquina, porque las demás páginas también suben (SIGNATURE pasa de 389 a 580 ms, Experience
  Lab de 152 a 352 ms).
  - Se compararon las tareas largas al cargar con el mismo guion (Pixel 7, CPU 4×, tres pasadas).
    El Preview anterior (`aa9a679`, sin teatro ni pedido) da 401–462 ms; esta versión, 347–753 ms,
    con una mediana de unos 570 ms.
  - El aumento atribuible al teatro y al pedido ronda los +150 ms con la CPU 4× más lenta, lo que
    cuesta hidratar once actos y siete pasos. Mejora pendiente: renderizar esas listas en el
    servidor y dejar en el cliente solo el lienzo.
- **Corregido durante esta medición** (commit `464b74f`): el escenario fijo del teatro seguía en
  pantalla 100svh después de acabar el teatro. Tapaba las pestañas de divisiones y, en el teléfono,
  recibía sus toques. El script se detuvo al no poder pulsarlas. El escenario del pedido tenía el
  mismo fallo.
- **Sin medir:** GPU reales, Safari y teléfonos reales. Tampoco las páginas del coche y del reloj
  del Lab, donde está la luz giratoria: no forman parte de la lista del script.

## Medición de laboratorio del 2026-12-23 · la S en la luz de la farola

Tanda posterior a la nueva composición de la portada: la S más pequeña (21 % del alto de la
ventana), dentro de la luz de la farola, el titular más pequeño y la farola lejana junto al rótulo
(ninguna en teléfonos).

- **Herramienta y entorno:** los mismos que en las tandas anteriores. Tres pasadas por página
  (`--runs=3`); la tabla da la mediana.
- **Datos crudos:** [`evidence/performance/performance-2026-12-23-4658d6f.json`](../evidence/performance/performance-2026-12-23-4658d6f.json).
- **Código medido:** commit `4658d6f`.

| Perfil | Página | LCP | CLS | INP (lab) | TBT | FPS al desplazar | Fotograma p95 |
|---|---|---|---|---|---|---|---|
| Escritorio | Inicio (`/en`) | 184 ms | 0 | 72 ms | 19 ms | 59.9 | 16.7 ms |
| Escritorio | Inicio · 3D forzado (`?quality=high`) | 192 ms | 0 | 112 ms | 2 877 ms | 59.9 | 83.4 ms |
| Escritorio | Atelier Flora | 196 ms | 0 | 48 ms | 0 ms | 59.9 | 16.7 ms |
| Escritorio | SIGNATURE | 176 ms | 0 | 40 ms | 33 ms | 59.9 | 16.7 ms |
| Escritorio | Experience Lab | 200 ms | 0 | — | 0 ms | 59.9 | 16.7 ms |
| Escritorio | Lab · Brote | 152 ms | 0 | 40 ms | 6 ms | 59.9 | 16.8 ms |
| Escritorio | Brote · 3D forzado | 156 ms | 0 | 760 ms | 5 865 ms | 3.2 | 350 ms |
| Escritorio | Control · acceso | 180 ms | 0 | 16 ms | 5 ms | 59.9 | 16.7 ms |
| Teléfono | Inicio (`/en`) | 1 072 ms | 0.014 | 40 ms | 234 ms | 59.9 | 16.7 ms |
| Teléfono | Inicio · 3D forzado | 1 112 ms | 0.014 | 144 ms | 2 496 ms | 59.5 | 83.4 ms |
| Teléfono | Atelier Flora | 1 328 ms | 0.025 | 96 ms | 285 ms | 59.9 | 16.7 ms |
| Teléfono | SIGNATURE | 1 156 ms | 0.013 | 56 ms | 389 ms | 59.9 | 16.7 ms |
| Teléfono | Experience Lab | 932 ms | 0.001 | — | 152 ms | 59.9 | 16.7 ms |
| Teléfono | Lab · Brote | 996 ms | 0.002 | 88 ms | 272 ms | 59.9 | 16.8 ms |
| Teléfono | Brote · 3D forzado | 1 004 ms | 0.002 | 976 ms | 7 620 ms | 0.3 | 5 749.8 ms |
| Teléfono | Control · acceso | 904 ms | 0.03 | 24 ms | 154 ms | 59.9 | 16.7 ms |

**Lectura:**

- **Todas las páginas cumplen LCP, CLS e INP**, salvo Brote con el 3D forzado, el mismo peor caso
  de siempre.
- **El LCP de Inicio ya no es la fotografía de la marca**, que ahora es más pequeña: es el titular
  en escritorio (184 ms) y el texto de entrada en el teléfono (1 072 ms). La fotografía de la marca
  baja de tamaño (`sizes`), así que el navegador descarga una versión más ligera.
- **Inicio con 3D forzado en el teléfono pasa de 30 a 59,5 FPS** al desplazarse. La marca 3D ocupa
  menos píxeles y el teléfono ya no dibuja la farola lejana.
- **Sin medir:** GPU reales, Safari y teléfonos reales.

## Medición de laboratorio del 2026-12-23 · calle nocturna en WebGL

Tanda posterior a la calle nocturna en WebGL 2: la farola de dos cabezas y la del fondo en niebla
iluminada, con nieve, detrás de la marca. Donde no deben correr escenas WebGL (nivel `low`, que en
este entorno, con GPU por software, es el de todas las páginas salvo las de 3D forzado), el hero
muestra la fotografía de la misma escena.

- **Herramienta y entorno:** los mismos que en las tandas anteriores. Tres pasadas por página
  (`--runs=3`); la tabla da la mediana.
- **Datos crudos:** [`evidence/performance/performance-2026-12-23-14b13a1.json`](../evidence/performance/performance-2026-12-23-14b13a1.json).
- **Código medido:** commit `14b13a1`.

| Perfil | Página | LCP | CLS | INP (lab) | TBT | FPS al desplazar | Fotograma p95 |
|---|---|---|---|---|---|---|---|
| Escritorio | Inicio (`/en`) | 200 ms | 0 | 64 ms | 31 ms | 59.9 | 16.8 ms |
| Escritorio | Inicio · 3D forzado (`?quality=high`) | 188 ms | 0 | 136 ms | 3 020 ms | 59.9 | 99.9 ms |
| Escritorio | Atelier Flora | 180 ms | 0 | 40 ms | 0 ms | 59.9 | 16.7 ms |
| Escritorio | SIGNATURE | 176 ms | 0 | 24 ms | 31 ms | 59.9 | 16.7 ms |
| Escritorio | Experience Lab | 192 ms | 0 | — | 0 ms | 59.9 | 16.8 ms |
| Escritorio | Lab · Brote | 148 ms | 0 | 40 ms | 0 ms | 59.9 | 16.7 ms |
| Escritorio | Brote · 3D forzado | 156 ms | 0 | 792 ms | 5 859 ms | 3.2 | 366.6 ms |
| Escritorio | Control · acceso | 180 ms | 0 | 16 ms | 0 ms | 59.9 | 16.7 ms |
| Teléfono | Inicio (`/en`) | 1 140 ms | 0.008 | 64 ms | 301 ms | 59.9 | 16.7 ms |
| Teléfono | Inicio · 3D forzado | 1 112 ms | 0.008 | 152 ms | 2 774 ms | 30.0 | 116.6 ms |
| Teléfono | Atelier Flora | 1 320 ms | 0.025 | 144 ms | 326 ms | 59.9 | 16.7 ms |
| Teléfono | SIGNATURE | 1 184 ms | 0.013 | 72 ms | 432 ms | 59.9 | 16.7 ms |
| Teléfono | Experience Lab | 964 ms | 0.001 | — | 224 ms | 59.9 | 16.8 ms |
| Teléfono | Lab · Brote | 976 ms | 0.002 | 104 ms | 262 ms | 59.9 | 33.3 ms |
| Teléfono | Brote · 3D forzado | 996 ms | 0.002 | 1 064 ms | 7 643 ms | 0.3 | 5 699.8 ms |
| Teléfono | Control · acceso | 920 ms | 0.03 | 32 ms | 133 ms | 59.9 | 16.8 ms |

**Lectura:**

- **Todas las páginas cumplen LCP, CLS e INP**, salvo Brote con el 3D forzado, el mismo peor caso
  de las tandas anteriores. El LCP de Inicio sigue siendo la fotografía de la marca.
- **La primera versión de la calle subió el TBT de Inicio y se corrigió antes de publicarla.** Con
  el commit `bca150a`
  ([`performance-2026-12-23-bca150a.json`](../evidence/performance/performance-2026-12-23-bca150a.json))
  el TBT de Inicio fue de 482 ms en escritorio y 775 ms en el teléfono, porque en el nivel `low` el
  hero todavía dibujaba un fotograma WebGL. Una traza mostró una tarea de unos 400 ms: al enviar el
  fotograma, el compositor por software esperaba (`ReadPixels`) a que SwiftShader compilara y
  ejecutara los seis programas de la escena. Medido paso a paso, con la primera llamada de cada
  programa: la niebla tardó de 167 a 262 ms, los postes de 97 a 113, la nieve de 111 a 137 y el
  acabado de 105 a 136. El nivel `low` significa que no hay escenas WebGL, así que ahora ahí se ve la
  fotografía: TBT de 31 ms en escritorio y 301 ms en el teléfono. El hero en Canvas 2D de `4209ce8`
  daba 75 y 419 ms.
- **3D forzado (`?quality=high` con GPU por software, el peor caso):** la primera medición de la
  calle viva dio 30 FPS en escritorio. Con la resolución adaptativa la página vuelve a 59,9 FPS al
  desplazarse, con un fotograma p95 de 99,9 ms. En el teléfono da 30 FPS (10 con `4209ce8`), y el
  INP baja a 152 ms (216 ms en la primera medición). El TBT, de 3 020 ms en escritorio (1 609 con
  `4209ce8`), es el arranque de los programas WebGL ejecutados en la CPU.
- **Sin medir:** GPU reales, Safari y teléfonos reales. En un equipo con GPU la escena se compila y
  se dibuja en el proceso de la GPU; aquí no se puede comprobar cuánto cuesta.

## Medición de laboratorio del 2026-12-23 · portada nocturna

Tanda posterior a la portada nocturna: la S en una calle mojada bajo una farola de dos cabezas, con
otra farola al fondo, lluvia en Canvas 2D (unas 680 gotas en escritorio y 220 en teléfono, donde su
lienzo va a 1×) y el encendido de la farola en CSS; Evolución conserva sus dos focos con algo de
lluvia, y las portadas del Lab llevan un halo de luz.

- **Herramienta y entorno:** los mismos que en las tandas anteriores. Una sola pasada por página
  (`--runs=1`).
- **Datos crudos:** [`evidence/performance/performance-2026-12-23-4209ce8.json`](../evidence/performance/performance-2026-12-23-4209ce8.json).
- **Código medido:** commit `4209ce8`.

| Perfil | Página | LCP | CLS | INP (lab) | TBT | FPS al desplazar | Fotograma p95 |
|---|---|---|---|---|---|---|---|
| Escritorio | Inicio (`/en`) | 216 ms | 0 | 80 ms | 75 ms | 59.9 | 16.7 ms |
| Escritorio | Inicio · 3D forzado (`?quality=high`) | 208 ms | 0 | 120 ms | 1 609 ms | 59.9 | 49.9 ms |
| Escritorio | Atelier Flora | 388 ms | 0 | 56 ms | 0 ms | 59.9 | 16.7 ms |
| Escritorio | SIGNATURE | 224 ms | 0 | 32 ms | 60 ms | 59.9 | 16.8 ms |
| Escritorio | Experience Lab | 252 ms | 0 | — | 0 ms | 59.9 | 16.7 ms |
| Escritorio | Lab · Brote | 180 ms | 0 | 40 ms | 23 ms | 59.9 | 16.8 ms |
| Escritorio | Brote · 3D forzado | 180 ms | 0 | 880 ms | 7 388 ms | 3.0 | 550.0 ms |
| Escritorio | Control · acceso | 444 ms | 0 | — | 0 ms | 59.9 | 16.7 ms |
| Teléfono | Inicio (`/en`) | 1 148 ms | 0.008 | 112 ms | 419 ms | 59.9 | 16.7 ms |
| Teléfono | Inicio · 3D forzado | 1 156 ms | 0.008 | 96 ms | 2 589 ms | 10.0 | 150.0 ms |
| Teléfono | Atelier Flora | 1 292 ms | 0.025 | 128 ms | 400 ms | 59.9 | 16.8 ms |
| Teléfono | SIGNATURE | 1 252 ms | 0.013 | 80 ms | 556 ms | 59.9 | 16.7 ms |
| Teléfono | Experience Lab | 988 ms | 0.001 | — | 308 ms | 59.9 | 16.7 ms |
| Teléfono | Lab · Brote | 1 012 ms | 0.002 | 80 ms | 383 ms | 59.9 | 33.3 ms |
| Teléfono | Brote · 3D forzado | 976 ms | 0.002 | 1 152 ms | 8 934 ms | 0.3 | 6 999.6 ms |
| Teléfono | Control · acceso | 916 ms | 0.03 | 32 ms | 138 ms | 59.9 | 16.7 ms |

**Lectura:**

- **Todas las páginas cumplen LCP, CLS e INP**, salvo Brote con el 3D forzado, el mismo peor caso
  de las tandas anteriores.
- **La lluvia no baja los FPS de la portada** en este entorno: 59,9 FPS con un fotograma p95 de
  16,7 ms en escritorio y en el teléfono. La primera pasada, con la lluvia del teléfono a 1,5× y
  260 gotas, dio un p95 de 33,4 ms en el teléfono; con el lienzo a 1× y 220 gotas, cuatro pasadas
  seguidas del mismo desplazamiento dieron 16,8 ms, con entre 2 y 6 fotogramas largos sueltos de
  unos 175. Con el hero quieto en pantalla y la CPU 4× más lenta, las funciones de fotograma de la
  página (la lluvia y las motas entre ellas) ocupan 1,74 ms de mediana (p95 2,67 ms), y la entrega
  de cada fotograma al compositor (`Commit` en la traza) bajó de 11,6 a 7,8 ms de mediana al pasar
  el lienzo de la lluvia a 1×.
- **El CLS de Inicio en el teléfono sube de 0,001 a 0,008.** El texto de presentación ocupa cinco
  líneas con la fuente de reserva y cuatro con Archivo; las acciones, que ahora caben en la primera
  pantalla, suben 29 px cuando llega la fuente. Sigue lejos del objetivo (0,1).
- **El TBT de Inicio baja** (de 132 a 75 ms en escritorio y de 598 a 419 ms en el teléfono). Con una
  sola pasada por página, la variación entre pasadas es grande: no se atribuye a ningún cambio.
- **Dos lecturas sueltas que no vienen de esta versión:** Lab · Brote en el teléfono da un p95 de
  33,3 ms (16,7 ms en la tanda anterior) y Control · acceso en escritorio no registró su
  interacción (INP «—»; 16 ms antes). Ninguna de las dos páginas cambió.
- **La lluvia solo se dibuja con su escena en pantalla.** Comprobado en Chromium con esta versión:
  el lienzo de cada escena deja de cambiar cuando sale de la vista y vuelve a cambiar al volver;
  durante la intro, la farola y la lluvia siguen apagadas; con movimiento reducido queda un
  fotograma fijo sin animaciones.
- **Con una GPU real, Safari o un teléfono real no se ha medido:** PENDIENTE DE PRUEBAS.

## Medición de laboratorio del 2026-12-23 · inglés principal y acabado editorial

Tanda posterior al acabado editorial: titulares en serif, la luz de estudio (dos focos y polvo en
Canvas 2D) en el hero y en Evolución, la fuente serif precargada y la barra con su cristal
esmerilado ya activo en Chrome.

- **Herramienta y entorno:** los mismos que en la medición del 2026-12-12 (más abajo). Una sola
  pasada por página (`--runs=1`).
- **Inicio se mide ahora en `/en`**, porque `/` redirige allí: es la página a la que llega el
  visitante.
- **Datos crudos:** [`evidence/performance/performance-2026-12-23-48e475c.json`](../evidence/performance/performance-2026-12-23-48e475c.json).
- **Código medido:** commit `48e475c`.

| Perfil | Página | LCP | CLS | INP (lab) | TBT | FPS al desplazar | Fotograma p95 |
|---|---|---|---|---|---|---|---|
| Escritorio | Inicio (`/en`) | 236 ms | 0 | 72 ms | 132 ms | 59.9 | 16.7 ms |
| Escritorio | Inicio · 3D forzado (`?quality=high`) | 180 ms | 0 | 96 ms | 1 790 ms | 59.9 | 50.0 ms |
| Escritorio | Atelier Flora | 212 ms | 0 | 40 ms | 0 ms | 59.9 | 16.7 ms |
| Escritorio | SIGNATURE | 184 ms | 0 | 24 ms | 54 ms | 59.9 | 16.8 ms |
| Escritorio | Experience Lab | 144 ms | 0 | — | 0 ms | 59.9 | 16.8 ms |
| Escritorio | Lab · Brote | 156 ms | 0 | 32 ms | 14 ms | 59.9 | 16.7 ms |
| Escritorio | Brote · 3D forzado | 156 ms | 0 | 736 ms | 6 198 ms | 3.3 | 316.8 ms |
| Escritorio | Control · acceso | 180 ms | 0 | 16 ms | 3 ms | 59.9 | 16.7 ms |
| Teléfono | Inicio (`/en`) | 1 128 ms | 0.001 | 88 ms | 598 ms | 59.9 | 16.8 ms |
| Teléfono | Inicio · 3D forzado | 1 136 ms | 0.001 | 104 ms | 2 454 ms | 10.0 | 133.4 ms |
| Teléfono | Atelier Flora | 1 348 ms | 0.025 | 144 ms | 299 ms | 59.9 | 16.8 ms |
| Teléfono | SIGNATURE | 1 108 ms | 0.013 | 48 ms | 358 ms | 59.9 | 16.7 ms |
| Teléfono | Experience Lab | 952 ms | 0.001 | — | 165 ms | 59.9 | 16.8 ms |
| Teléfono | Lab · Brote | 1 024 ms | 0.002 | 88 ms | 256 ms | 59.9 | 16.7 ms |
| Teléfono | Brote · 3D forzado | 988 ms | 0.002 | 1 016 ms | 7 639 ms | 2.6 | 483.3 ms |
| Teléfono | Control · acceso | 916 ms | 0.03 | 24 ms | 108 ms | 59.9 | 16.7 ms |

**Lectura:**

- **Todas las páginas cumplen LCP, CLS e INP**, salvo Brote con el 3D forzado, el mismo peor caso
  de las tandas anteriores.
- **Inicio en el teléfono pierde algo de margen.** El LCP sube de 968 ms (tanda de `def9fc7`) a
  1 128 ms, y el TBT, de 369 a 598 ms. Una pasada anterior con el mismo código, antes de corregir la
  barra, dio 1 092 ms y 474 ms: la variación entre pasadas sueltas es grande. La causa no se ha
  aislado. Posibles causas: la fuente serif, ahora precargada, comparte con la foto la línea lenta del
  perfil, y la luz de estudio dibuja sus haces y el primer polvo al abrir la página. El TBT no es un
  objetivo de la directiva, y el INP sigue en 88 ms.
- **La barra esmerilada no baja los FPS al desplazarse** en este entorno: 59,9 FPS, con un fotograma
  p95 de 16,7 ms en escritorio y de 16,8 ms en el teléfono.
- **El 3D forzado en el teléfono da 10 FPS** (12 en las dos tandas anteriores). Sigue siendo el peor
  caso con GPU por software, y la portada no ejecuta el 3D en ese modo
  ([DECISIONS.md](DECISIONS.md#d-15)).
- **El polvo solo se dibuja con su escena en pantalla.** Comprobado en Chromium: el contenido del
  lienzo deja de cambiar cuando su escena sale de la vista y vuelve a cambiar al volver.
- **Con una GPU real, Safari o un teléfono real no se ha medido:** PENDIENTE DE PRUEBAS.

## Medición de laboratorio del 2026-12-23 · rediseño «Estudio de materiales»

Tanda posterior al rediseño: la marca del hero, sus dos piezas, las muestras de material y las
portadas del Lab pasan de dibujos SVG a fotografías renderizadas con el motor 3D, y el hero gana el
suelo de espejo con su reflejo.

- **Herramienta y entorno:** los mismos que en la medición del 2026-12-12 (más abajo).
- **Datos crudos:** [`evidence/performance/performance-2026-12-23.json`](../evidence/performance/performance-2026-12-23.json).
  La primera tanda del rediseño, antes de los ajustes de carga que se explican abajo, está en
  [`performance-2026-12-23-first.json`](../evidence/performance/performance-2026-12-23-first.json).
- **Código medido:** commit `def9fc7`.

| Perfil | Página | LCP | CLS | INP (lab) | TBT | FPS al desplazar | Fotograma p95 |
|---|---|---|---|---|---|---|---|
| Escritorio | Inicio | 204 ms | 0 | 72 ms | 34 ms | 59.9 | 16.7 ms |
| Escritorio | Inicio · 3D forzado (`?quality=high`) | 212 ms | 0 | 80 ms | 2 134 ms | 59.9 | 50.0 ms |
| Escritorio | Atelier Flora | 236 ms | 0 | 64 ms | 0 ms | 59.9 | 16.7 ms |
| Escritorio | SIGNATURE | 212 ms | 0 | 32 ms | 59 ms | 59.9 | 16.7 ms |
| Escritorio | Experience Lab | 184 ms | 0 | — | 0 ms | 59.9 | 16.7 ms |
| Escritorio | Lab · Brote | 168 ms | 0 | 48 ms | 16 ms | 59.9 | 16.8 ms |
| Escritorio | Brote · 3D forzado | 176 ms | 0 | 1 128 ms | 8 303 ms | 2.3 | 466.7 ms |
| Escritorio | Control · acceso | 224 ms | 0 | 16 ms | 23 ms | 59.9 | 16.7 ms |
| Teléfono | Inicio | 968 ms | 0 | 72 ms | 369 ms | 59.9 | 16.7 ms |
| Teléfono | Inicio · 3D forzado | 948 ms | 0 | 80 ms | 2 797 ms | 12.0 | 100.1 ms |
| Teléfono | Atelier Flora | 1 012 ms | 0.025 | 104 ms | 375 ms | 59.9 | 16.8 ms |
| Teléfono | SIGNATURE | 1 092 ms | 0.012 | 56 ms | 484 ms | 59.9 | 16.7 ms |
| Teléfono | Experience Lab | 796 ms | 0 | — | 253 ms | 59.9 | 16.7 ms |
| Teléfono | Lab · Brote | 812 ms | 0.002 | 112 ms | 357 ms | 59.9 | 33.4 ms |
| Teléfono | Brote · 3D forzado | 820 ms | 0.002 | 1 216 ms | 9 451 ms | 59.9 | 7 249.7 ms |
| Teléfono | Control · acceso | 772 ms | 0.03 | 32 ms | 148 ms | 59.9 | 16.7 ms |

**Lectura:**

- **Todas las páginas cumplen LCP, CLS e INP.** Las únicas filas fuera de objetivo son las de Brote
  con el 3D forzado, como en la tanda anterior: ese peor caso no cambió con el rediseño.
- **El elemento principal de la portada es ahora la fotografía del hero**, no el texto. En la
  primera tanda, en el teléfono, llegó a los **2 268 ms**: este Chromium elige la primera versión
  con al menos tantos píxeles como pide la pantalla, y en una de densidad 2,6 eso era la de 1 280 px
  (93 KB). En el perfil de teléfono, a 1,6 Mbps, compartía la línea con una fuente de 88 KB y unos
  200 KB de JavaScript. Dos ajustes:
  - hasta 900 px de ancho, `<picture>` ofrece como mucho la versión de 760 px, el doble de los
    píxeles de la foto en pantalla;
  - al guardar las fotos con transparencia se borra la cola invisible de sus degradados (alfa 1 o 2
    de 255), un 10 % del archivo.

  La foto que recibe el teléfono pesa ahora 33 KB, y el LCP baja a **968 ms**. Antes del rediseño,
  con el texto como elemento principal, era de 804 ms.
- **Experience Lab en escritorio: 184 ms.** En la primera tanda del rediseño llegó a 1 136 ms (antes
  del rediseño, con el título como elemento principal, 100 ms). Las tarjetas entran cuando los
  scripts marcan que están en pantalla, y hasta entonces son invisibles. Con fotografías, la primera
  foto pasó a ser el elemento principal y esperaba a esa entrada. En ventanas de más de 1 100 px, la
  primera fila llega ahora con la página. En el teléfono se mantiene la entrada: allí las tarjetas
  empiezan debajo del texto inicial. Una tanda intermedia, con la primera fila sin entrada en todos
  los anchos, dio en el teléfono CLS 0,017 (el cambio de fuente desplazaba la primera tarjeta) y un
  LCP 190 ms más tarde
  ([`performance-2026-12-23-eager.json`](../evidence/performance/performance-2026-12-23-eager.json)).
- **El 3D forzado en el teléfono baja de 30 a 12 FPS.** Es el peor caso: la GPU por software
  calcula cada píxel en la CPU, que además va cuatro veces más lenta. La S del hero ocupa ahora el
  86 % de su hueco en lugar del 62 %, casi el doble de píxeles, y se dibuja otra vez reflejada. El
  reflejo descarta antes de iluminarlos los fragmentos que quedarían por debajo de medio nivel
  de 255. Con ese cambio, la cifra pasó de 10 FPS en la primera tanda a 12 en esta, aunque la
  variación entre tandas también cuenta. La portada no ejecuta el 3D con WebGL por software
  ([DECISIONS.md](DECISIONS.md#d-15)).
- **Con una GPU real no se ha medido:** PENDIENTE DE PRUEBAS. En un teléfono de gama baja, la S más
  grande y su reflejo cuestan más que antes; el limitador de densidad de píxeles de `createStage`
  reduce la resolución si los fotogramas tardan.
- **Brote con el 3D forzado en el teléfono** da una mediana de 59,9 FPS con un fotograma p95 de
  7,2 s: pocos fotogramas, separados por bloqueos de varios segundos. Esa mediana no indica
  fluidez. En la tanda anterior, la misma página dio 2,4 FPS.
- **Repetición con `f64d9c0`** (la luz del estudio sigue ahora a la marca en vivo): una pasada
  (`--runs=1`) en las mismas condiciones da valores parecidos a los de la tabla y las mismas
  conclusiones: todas las páginas cumplen LCP, CLS e INP salvo Brote con el 3D forzado. Inicio:
  LCP 228 ms en escritorio y 964 ms en el teléfono, con CLS 0. Con el 3D forzado: 59,9 FPS en
  escritorio y 12 en el teléfono. Datos:
  [`performance-2026-12-23-f64d9c0.json`](../evidence/performance/performance-2026-12-23-f64d9c0.json).

## Medición de laboratorio del 2026-12-22 · Brote en 3D

Tanda posterior al vaso y la botella en 3D de Brote (`/lab/beverage`). El script mide ahora esa
página dos veces: tal como la recibe este navegador y con el 3D forzado (`?quality=high`).

- **Herramienta y entorno:** los mismos que en la medición del 2026-12-12 (más abajo). En Brote se
  añade el pepino y se cambia la base con el teclado.
- **Datos crudos:** [`evidence/performance/performance-2026-12-22-brote.json`](../evidence/performance/performance-2026-12-22-brote.json).
- **Código medido:** commit `4d47f5f`.

| Perfil | Página | LCP | CLS | INP (lab) | TBT | FPS al desplazar | Fotograma p95 |
|---|---|---|---|---|---|---|---|
| Escritorio | Lab · Brote | 128 ms | 0 | 32 ms | 0 ms | 59.9 | 16.7 ms |
| Escritorio | Brote · 3D forzado (`?quality=high`) | 260 ms | 0 | 872 ms | 6 836 ms | 2.7 | 400 ms |
| Teléfono | Lab · Brote | 772 ms | 0.002 | 80 ms | 219 ms | 59.9 | 16.8 ms |
| Teléfono | Brote · 3D forzado | 760 ms | 0.002 | 1 128 ms | 8 418 ms | 2.4 | 6 533 ms |

Las demás páginas de la tanda siguen cumpliendo LCP, CLS e INP, y el 3D forzado de la portada sigue
en 30 FPS en el teléfono. Sus valores están en el JSON.

**Lectura:**

- **Lab · Brote cumple LCP, CLS e INP.** Este navegador solo tiene WebGL por software, así que la
  página muestra el dibujo, igual que a cualquier visitante en esa situación.
- **El 3D forzado no cumple el INP ni la fluidez: 2,4–2,7 FPS.** Es el peor caso. El vaso, el
  líquido y la barra se rasterizan en la CPU, en tres pasadas: la escena, la refracción y el reflejo
  de la barra. Por eso el Lab no ejecuta el 3D cuando detecta WebGL por software
  ([DECISIONS.md](DECISIONS.md#d-15)).
- **El coste está en la rasterización, no en el JavaScript.** En una medición aparte, cronometrando
  las llamadas de `requestAnimationFrame` en escritorio, cada fotograma ocupa el hilo principal
  1,4–1,6 ms (mediana; p95 de 2,3 ms como máximo).
- **Ningún toque compila shaders.** Contando las llamadas a `linkProgram`, la carga enlaza
  42 programas, y añadir cualquier botánico o cambiar la base no enlaza ninguno. Sin la
  precompilación, la primera aparición de cada botánico enlazaba 1 o 2 programas en ese momento.
- **Con una GPU real no se ha medido:** PENDIENTE DE PRUEBAS (ver «Qué no se ha medido»).

## Medición de laboratorio del 2026-12-22

Medición posterior a la renovación de los gráficos y el movimiento de la portada.

- **Herramienta y entorno:** los mismos que en la medición del 2026-12-12 (más abajo).
- **Datos crudos:** [`evidence/performance/performance-2026-12-22.json`](../evidence/performance/performance-2026-12-22.json).
- **Código medido:** commit `c97f7ce`. Después solo cambió el póster de Control: la cifra y el
  estado se mueven con `transform` en lugar de fundirse con `opacity`. Las dos propiedades las
  mueve el compositor.
- **Código publicado en el Preview:** commit `450a7da`, medido en otra tanda a las 03:21 UTC
  ([`performance-2026-12-22-450a7da.json`](../evidence/performance/performance-2026-12-22-450a7da.json)).
  Todas las páginas cumplen LCP, CLS e INP, y el 3D forzado en el teléfono sigue en 30 FPS. Sus
  valores salen más bajos que los de la tabla (Inicio en escritorio: INP 48 ms; en el teléfono:
  TBT 214 ms). Es la variación entre tandas que se explica abajo, no una mejora del cambio.

| Perfil | Página | LCP | CLS | INP (lab) | TBT | FPS al desplazar | Fotograma p95 |
|---|---|---|---|---|---|---|---|
| Escritorio | Inicio | 188 ms | 0 | 96 ms | 28 ms | 59.9 | 16.8 ms |
| Escritorio | Inicio · 3D forzado (`?quality=high`) | 180 ms | 0 | 104 ms | 1 437 ms | 59.9 | 33.4 ms |
| Escritorio | Atelier Flora | 196 ms | 0 | 56 ms | 0 ms | 59.9 | 16.8 ms |
| Escritorio | SIGNATURE | 176 ms | 0 | 32 ms | 34 ms | 59.9 | 16.8 ms |
| Escritorio | Experience Lab | 116 ms | 0 | — | 0 ms | 59.9 | 16.7 ms |
| Escritorio | Control · acceso | 188 ms | 0 | 16 ms | 8 ms | 59.9 | 16.7 ms |
| Teléfono | Inicio | 816 ms | 0 | 64 ms | 351 ms | 59.9 | 16.7 ms |
| Teléfono | Inicio · 3D forzado | 828 ms | 0 | 72 ms | 2 035 ms | 30.0 | 50.0 ms |
| Teléfono | Atelier Flora | 1 004 ms | 0.025 | 96 ms | 309 ms | 59.9 | 16.7 ms |
| Teléfono | SIGNATURE | 1 040 ms | 0.012 | 56 ms | 388 ms | 59.9 | 16.7 ms |
| Teléfono | Experience Lab | 788 ms | 0 | — | 222 ms | 59.9 | 16.7 ms |
| Teléfono | Control · acceso | 776 ms | 0.03 | 32 ms | 182 ms | 59.9 | 16.7 ms |

**Lectura:**

- En estas condiciones, **todas las páginas cumplen LCP, CLS e INP**.
- El 3D forzado en el teléfono sigue en 30 FPS. Por eso la portada no ejecuta el 3D cuando detecta
  WebGL por software ([DECISIONS.md](DECISIONS.md#d-15)).
- **Esta máquina varía de una tanda a otra.** El mismo día, sin cambios en esa página, el TBT de
  Control · acceso en el teléfono midió 131, 251 y 182 ms en tres tandas. Por eso esta tabla no se
  compara fila a fila con la del 2026-12-12. La comparación con la versión anterior se hizo
  intercalando las dos versiones en la misma tanda (abajo).

### Comparación con la versión anterior (Inicio)

- **Versiones:** la anterior a la renovación (commit `dec6a94`) y la final, servidas a la vez.
- **Método:** se midieron por turnos, con el guion de `measure-performance.mjs`: desplazarse a
  Digital World y pulsar tres divisiones. Mediana de las ejecuciones.

| Perfil | Ejecuciones | LCP | TBT | INP (lab) |
|---|---|---|---|---|
| Teléfono | 9 | 964 → **848 ms** | 531 → **395 ms** | 160 → **64 ms** |
| Escritorio | 7 | 208 → 228 ms | 50 → 41 ms | 64 → 96 ms |

Dónde se va el tiempo del clic más lento en una división. Son datos de Event Timing, mediana de 5
ejecuciones:

| Perfil | Versión | INP | Espera | Procesamiento | Presentación |
|---|---|---|---|---|---|
| Teléfono | anterior | 136 ms | 15 ms | 48 ms | 69 ms |
| Teléfono | final | 72 ms | 25 ms | 17 ms | 18 ms |
| Escritorio | anterior | 56 ms | 3 ms | 11 ms | 42 ms |
| Escritorio | final | 88 ms | 2 ms | 2 ms | 82 ms |

**Lectura:**

- **En el teléfono, la portada carga antes y responde antes.** El clic ya no espera a que React
  construya el panel: la pestaña se marca en el primer fotograma y el panel se construye justo
  después, en una transición.
- **En el escritorio, el INP sube de 64 a 96 ms** y sigue dentro del objetivo.
  - El procesamiento baja a 2 ms. Casi todo el tiempo es presentar el fotograma: dibujar la tarjeta
    que entra, que ahora lleva la muestra de material, y componerla.
  - En esta máquina el compositor trabaja en la CPU.
  - Con una GPU real esa parte debería costar mucho menos, pero no se ha medido.
- **El LCP de escritorio sube 20 ms.** La portada tiene más contenido:
  - antes, 18.6 KB de HTML comprimido y 722 elementos;
  - ahora, 29.0 KB y 1 156 elementos.

### Técnicas de la renovación

| Técnica | Qué se midió |
|---|---|
| Las secciones bajo el hero se maquetan después de la carga, una por momento libre ([D-23](DECISIONS.md#d-23)) | El primer pintado maqueta solo el hero. Las secciones quedan maquetadas entre 0.2 y 0.3 s después de la carga, y entre 0.9 y 1.4 s con la CPU 4× más lenta (4 cargas de cada caso). Una prueba E2E comprueba que los saltos del menú aterrizan antes y después |
| El ramo del póster de Flora se dibuja en el cliente al acercarse | El HTML de la portada pasó de 43 a 29 KB comprimido |
| Cortes de los títulos y barrido de la muestra con `clip-path` ([D-24](DECISIONS.md#d-24)) | En una prueba aislada en Chromium 158, una animación de `mask-position` repintó 122 veces en un segundo y la misma con `clip-path`, ninguna |
| Una sola sombra fija en la muestra | Quitar las dos sombras del barrido bajó el clic unos 40 ms en el teléfono (una tanda, de 232 a 192 ms). La sombra fija que las sustituye no se vuelve a dibujar durante el barrido |
| La pestaña primero; el panel, en una transición de React | INP del teléfono: de 184 a 72 ms en una tanda intercalada |
| El barrido, después de la entrada de la tarjeta (280 ms) | Sin medición propia. Saca las capas del barrido de los primeros fotogramas del clic, y las pulsaciones rápidas no llegan a empezar barridos |
| Texturas de cepillado y mate con una octava de ruido | La mitad del cálculo del ruido. En capturas a densidad 2, ningún píxel cambia más de 6/255 |
| Fuera de pantalla, nada se anima (`[data-play]`) | Una prueba E2E comprueba que el póster se detiene al salir de pantalla y sigue al volver |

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
- **Datos de campo de usuarios reales** (CrUX o RUM): no se recogen. El sitio no tiene instalada
  ninguna medición de usuarios reales.
- **INP real.** El INP de laboratorio sale de interacciones guionizadas (clics y teclas) medidas
  con Event Timing. El INP real depende de lo que hagan las personas.

## Técnicas aplicadas

Cada técnica de la sección 17 de la directiva, con su estado:

| Técnica | Estado |
|---|---|
| Carga diferida del 3D | IMPLEMENTADO Y PROBADO: la escena se importa dinámicamente después de la hidratación, y la prueba E2E de la intro la carga |
| Niveles de detalle adaptativos | IMPLEMENTADO Y PROBADO: tres niveles, partículas 9 000 / 16 000 y densidad de píxeles 1–2 con ajuste en marcha ([MOTION-ENGINE.md](MOTION-ENGINE.md)) |
| Pausa fuera de pantalla de las animaciones CSS | IMPLEMENTADO Y PROBADO: regiones `[data-play]`; una prueba E2E comprueba que el póster se detiene al salir de pantalla y sigue al volver |
| Pausa fuera de pantalla del 3D | IMPLEMENTADO, PENDIENTE DE PRUEBAS: `IntersectionObserver` y `visibilitychange`, sin prueba automática propia |
| Alternativa sin WebGL | IMPLEMENTADO Y PROBADO: fotografías de la marca renderizadas con el propio motor; una prueba E2E comprueba que la del hero carga y se ve |
| Movimiento reducido | IMPLEMENTADO Y PROBADO (E2E) |
| Texturas comprimidas | No aplica todavía: no se cargan texturas; se generan en tiempo de ejecución. KTX2 está planificado para los configuradores con modelos GLB |
| Imágenes WebP/AVIF | IMPLEMENTADO Y PROBADO en las fotografías del sitio (marca, materiales y portadas del Lab): WebP en dos a cuatro anchuras con `srcset`, `sizes` y dimensiones fijas. En pantallas de hasta 900 px, la foto del hero llega como mucho al doble de sus píxeles (`<picture>`). Las fotos subidas en Control se aceptan en WebP/AVIF/JPEG/PNG y se sirven tal cual; convertirlas o redimensionarlas está PLANIFICADO |
| Navegación accesible | IMPLEMENTADO Y PROBADO (axe-core y teclado) |
| Pantallas pequeñas y grandes | IMPLEMENTADO Y PROBADO: escritorio de 1440×900 y Pixel 7 (412 px), sin desplazamiento lateral |

## Repetir la medición

```bash
npm run build && npm start            # en otra terminal
node scripts/measure-performance.mjs http://localhost:3000 --runs=3
```

El resultado se guarda en `evidence/performance/performance-AAAA-MM-DD.json`.
