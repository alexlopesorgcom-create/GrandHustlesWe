# Decisiones técnicas

Registro de decisiones, cada una con su alternativa y su motivo. La directiva (sección 16) pide
evaluar cada tecnología según la necesidad real y no instalar dependencias de forma indiscriminada.

**Dependencias de producción, en total:**

- `next`, `react`, `react-dom`, `three`, `zod`, `uqr` y `server-only`;
- `@electric-sql/pglite` y `pg`;
- `gsap` (con ScrollTrigger), solo en las páginas públicas (D-25);
- nada más.

## Resumen de la evaluación

| Tecnología | Decisión | Dónde se justifica |
|---|---|---|
| TypeScript, React, Next.js | Adoptadas | D-01 |
| Three.js, WebGL, GLSL | Adoptadas | D-07 |
| React Three Fiber, Drei | No por ahora | D-07 |
| WebGPU | No por ahora; reevaluar | D-07 |
| GSAP, ScrollTrigger | Adoptadas en las páginas públicas, por indicación del propietario | D-25 |
| Motion, Lenis, ScrollSmoother | No | D-08, D-25 |
| Rive, Lottie | Sin uso hasta tener piezas animadas propias | D-08 |
| Blender, GLTF/GLB | Fuera de este alcance: el isotipo es procedimental; el flujo GLB se planifica para los configuradores | D-09 |
| PostgreSQL, Supabase | PostgreSQL adoptado; Supabase como alojamiento posible, no como SDK | D-04 |
| Firebase | Descartado | D-04 |
| React Native, Expo | Recomendados para móvil (PLANIFICADO) | D-22 |
| Flutter | Solo si se justifica | D-22 |
| Playwright, Vitest | Adoptadas | D-11 |

<a id="d-01"></a>
## D-01 · Next.js 16 (App Router), React 19 y TypeScript estricto

Una sola aplicación sirve el sitio estático (rápido), las rutas dinámicas de Control y la API, con
el mismo sistema de tipos y de componentes en todas ellas.

- Las páginas públicas se prerenderizan.
- Control se renderiza en el servidor con sesión.
- `proxy.ts` aplica cabeceras de seguridad a todo.

TypeScript estricto valida los contratos entre paquetes.

<a id="d-02"></a>
## D-02 · *npm workspaces* sin Turborepo ni Nx

Con una aplicación y siete paquetes en TypeScript fuente, una herramienta de orquestación no
aportaba nada medible. Los paquetes se consumen con `transpilePackages`, sin compilar por separado.
Si aparecen `apps/mobile` y despliegues independientes, conviene reevaluarlo.

<a id="d-03"></a>
## D-03 · Control y Experience Lab como rutas de `apps/web`

La directiva propone `apps/control` y `apps/experience-lab` («evalúa una arquitectura modular
similar a…»). Por ahora son rutas, por tres motivos:

- comparten sesión, cabeceras de seguridad y despliegue;
- comparten la guía de diseño;
- separarlas duplicaría la configuración sin ganar aislamiento real, porque el aislamiento está en
  la base de datos (D-04).

El código ya está separado por carpetas (`components/control`, `components/flora`) y por paquetes
(`core`, `design-system`), así que una futura separación es mecánica.

<a id="d-04"></a>
## D-04 · PostgreSQL con Row-Level Security forzada; Firebase descartado

Los datos son relacionales: pedidos con renglones, inventario con movimientos, versiones de
páginas, auditoría. Los reportes necesitan SQL.

El aislamiento entre negocios no depende de que cada consulta recuerde filtrar:

- `FORCE ROW LEVEL SECURITY`;
- rol `shinovare_app` sin privilegios;
- `app.tenant_id` por transacción;
- claves foráneas compuestas.

Supabase es un buen alojamiento de PostgreSQL (`DATABASE_URL`), pero el acceso es solo desde el
servidor: no se expone una API de datos al navegador.

Firebase se descartó por tres motivos:

- es una base de documentos y no tiene un equivalente de RLS para consultas relacionales;
- su modelo de reglas en el cliente encaja peor con «nunca confiar en el frontend»;
- crea dependencia de un proveedor.

<a id="d-05"></a>
## D-05 · PGlite para la demo y las pruebas

PGlite es PostgreSQL compilado a WASM: el mismo SQL, las mismas políticas RLS y los mismos roles
que en producción.

- Las pruebas de aislamiento corren contra RLS real sin Docker.
- La demo pública funciona sin contratar una base de datos.
- Límite: en memoria, se reinicia con el proceso. Por eso **no** se presenta como almacenamiento
  empresarial.

<a id="d-06"></a>
## D-06 · Autenticación propia: scrypt y sesiones opacas en el servidor

Hacen falta membresías en varios negocios, roles por negocio, bloqueo y auditoría, sin depender
de credenciales de un tercero para la demo.

- Las sesiones son tokens opacos cuyo hash se guarda en la base de datos. Se revocan en el
  servidor, cosa que un JWT sin estado no permite.
- Contrapartida: mantener la autenticación es responsabilidad propia.
  - Mitigación: pruebas automáticas, parámetros conservadores, y MFA y restablecimiento por correo
    en el plan.
  - Un proveedor gestionado (Supabase Auth, Clerk…) sigue siendo una opción documentada.

<a id="d-07"></a>
## D-07 · Three.js directo, sin React Three Fiber ni Drei; WebGL 2, todavía no WebGPU

Hay una sola escena (el isotipo y sus partículas) que necesita control fino del bucle:

- pausar fuera de pantalla;
- niveles de calidad;
- liberar recursos;
- volver a la versión estática.

R3F y Drei añadirían un reconciliador y dos dependencias para una escena imperativa. El sombreador
de formación de partículas está escrito en GLSL (`ShaderMaterial`). WebGPU aún no tiene soporte
uniforme en navegadores móviles; se reevaluará con `WebGPURenderer` de three.

<a id="d-08"></a>
## D-08 · Motor de movimiento propio, sin GSAP, ScrollTrigger ni Motion

> Revisada en D-25: GSAP y ScrollTrigger se usan ahora en las páginas públicas. El motor propio
> sigue dando las curvas, los resortes, las preferencias y los niveles de calidad.

Lo que hace falta es acotado:

- curvas;
- resortes;
- progreso de *scroll*;
- respeto de `prefers-reduced-motion`;
- niveles de calidad por dispositivo.

Escrito en propio (`packages/motion-engine`):

- es determinista y está probado: un resorte converge igual a 30 y a 120 Hz;
- comparte exactamente las curvas de los tokens CSS (una prueba lo verifica);
- no añade peso ni términos de licencia que revisar.

Rive y Lottie tienen sentido cuando existan piezas animadas producidas por diseño. Hoy no las hay,
así que no se instalan.

<a id="d-09"></a>
## D-09 · Isotipo procedimental; GLTF/GLB y Blender para los configuradores

El isotipo 3D se extruye de la misma geometría de los tokens (`ISOTIPO_UPPER`/`ISOTIPO_LOWER`). No
hay archivos binarios que mantener y la marca 2D y la 3D no pueden divergir.

Para Automotive y Luxury (PLANIFICADO), el flujo previsto es:

1. modelado en Blender;
2. exportación a GLB con Draco o meshopt;
3. texturas KTX2;
4. carga diferida;
5. niveles de detalle.

<a id="d-10"></a>
## D-10 · Validación con zod en cada servicio

Todos los datos que cruzan una frontera (HTTP, base de datos JSON, configuración guardada) se
validan con esquemas. Los errores se convierten en mensajes por campo en español.

<a id="d-11"></a>
## D-11 · Vitest, Playwright y axe-core

- Vitest prueba la lógica, incluido el aislamiento con RLS real (D-05).
- Playwright prueba los flujos completos en escritorio y en un teléfono emulado (Pixel 7).
- axe-core revisa la accesibilidad automática.
- Las versiones de `@playwright/test` y `playwright-core` están fijadas en 1.63.0, la del navegador
  instalado. Otra versión cambia los tipos y el navegador esperado.

<a id="d-12"></a>
## D-12 · Pago alojado por el proveedor; claves de producción rechazadas en el código

Se usan Stripe Checkout y Square Payment Links, así que ninguna tarjeta pasa por nuestros
servidores.

- `assertStripeTestKey` rechaza claves `sk_live_` y `rk_live_` (y cualquier formato que no sea de prueba).
- `squareBaseUrl` solo admite `sandbox`.

Activar cobros reales exige cambiar el código **y** obtener autorización (sección 21 de la
directiva).

<a id="d-13"></a>
## D-13 · Zona horaria por negocio

Cada negocio declara su zona IANA. La recogida se valida con el reloj de la tienda, y las ventas
diarias se agrupan por el día de la tienda, no por el día UTC ni por el del servidor.

<a id="d-14"></a>
## D-14 · El equipo SHINOVARE entra primero a su propio espacio

Un miembro del equipo que también pertenece a negocios de clientes abre primero el espacio de
SHINOVARE (prospectos y simulador). Llega a los negocios mediante el selector «Negocio», que
comprueba la membresía en el servidor.

Antes entraba al negocio más antiguo, que no era lo que anunciaba la pantalla de acceso. Esto se
corrigió y está cubierto por pruebas unitarias y E2E.

<a id="d-15"></a>
## D-15 · Sin 3D en tiempo real cuando WebGL es software

Con SwiftShader, llvmpipe o el adaptador básico de Windows, el 3D se ejecuta en la CPU. Las
mediciones mostraron una tarea de ≈1.1 s, que dispara el TBT ([PERFORMANCE.md](PERFORMANCE.md)).

- En ese caso la portada usa la versión estática del isotipo y omite la intro.
- `?quality=high|medium|low` permite forzar el nivel, para demostraciones y pruebas.

<a id="d-16"></a>
## D-16 · Un único vocabulario de estados

`DELIVERY_STATUS` (`packages/design-system/src/react`) define los cinco estados de la directiva y
las etiquetas Proyecto real, Prototipo y Concepto. El sitio, el Lab y Control usan la misma fuente;
nada se muestra como «conectado» o «disponible» sin serlo.

<a id="d-17"></a>
## D-17 · Tipografías con licencia abierta, servidas desde el propio dominio

| Uso | Fuente |
|---|---|
| Sistema | Archivo, Instrument Serif, IBM Plex Mono |
| Atelier Flora | Fraunces |

- Se cargan con `next/font`, que las descarga al compilar y las sirve desde el mismo origen.
- El navegador no hace peticiones a terceros, y la CSP lo exige.
- Las cuatro están publicadas bajo la SIL Open Font License.

<a id="d-18"></a>
## D-18 · Imágenes en la base de datos, de forma provisional

Las fotos que se suben desde Control se guardan en PostgreSQL (máximo 4 MB, tipo comprobado por
contenido) y se sirven con caché inmutable. Para producción con volumen hace falta almacenamiento
de objetos (S3, R2 o Supabase Storage): PENDIENTE DE CREDENCIALES.

<a id="d-19"></a>
## D-19 · Grabación vertical a 540×960, escalada a 1080×1920

El *screencast* de Chromium sin interfaz entrega fotogramas al tamaño en píxeles CSS, sin importar
la densidad. Grabar directamente a 1080×1920 dejaba la interfaz en una esquina.

Se graba a 540×960 con interfaz táctil y se escala ×2 con ffmpeg (lanczos y enfoque suave), que
produce H.264 a 30 fps.

<a id="d-20"></a>
## D-20 · Idiomas con grupos de rutas

`(es)` y `(en)` son *layouts* raíz separados, de modo que cada documento declara su `lang` correcto
desde el servidor. Control está solo en español por ahora; su versión en inglés está PLANIFICADA.

<a id="d-21"></a>
## D-21 · Límites de frecuencia en memoria, con interfaz para un almacén compartido

Bastan para un proceso; en un despliegue con varias instancias no bastan. La interfaz
`RateLimitStore` permite conectar Redis o Postgres sin tocar las rutas. Ver
[SECURITY.md](SECURITY.md).

<a id="d-22"></a>
## D-22 · Móvil: Expo (React Native) como base recomendada

Comparte TypeScript, los esquemas de `@shinovare/core` y los tokens de SIGNATURE, y da acceso a
cámara, biometría, almacenamiento seguro y notificaciones con módulos mantenidos.

Flutter solo se justificaría con requisitos gráficos o de rendimiento que React Native no cubra.
Ver [MOBILE.md](MOBILE.md).

<a id="d-23"></a>
## D-23 · Las secciones de la portada se maquetan después de la carga

Las secciones bajo el hero llevan `content-visibility: auto` mientras la página carga, cada una con
la altura medida a ese ancho. El primer pintado solo maqueta el hero. Al terminar la carga,
`Reveal.tsx` maqueta una sección por cada momento libre y la marca con `data-cv-done`, y desde ahí
son secciones normales. Un salto a una sección antes de ese momento maqueta primero las que faltan,
y mientras falte alguna los saltos son instantáneos, de modo que aterrizan en su sitio.

Mantener `content-visibility` para siempre ahorraba unos 30 ms más de INP en el laboratorio
(teléfono). Se descartó por dos motivos:

- las capturas de página completa dejaban en blanco las secciones que no estaban en pantalla;
- los saltos dependían de tamaños recordados, que se quedan viejos al girar el teléfono.

Mediciones en [PERFORMANCE.md](PERFORMANCE.md#medición-de-laboratorio-del-2026-12-22).

<a id="d-24"></a>
## D-24 · El movimiento de la portada se queda en el compositor

Lo que se mueve mientras alguien puede tocar la página se anima con propiedades que el compositor
mueve sin repintar: `transform`, `opacity` y `clip-path`.

En Chromium 158, una animación de `mask-position` repintaba el texto en cada fotograma (122
pintados por segundo); la misma animación con `clip-path` no repintaba ninguno. Por eso el corte de
los títulos y el barrido de la muestra de material usan `clip-path`.

Por la misma razón la muestra lleva **una** sombra fija debajo de la pieza, en lugar de un
`drop-shadow` en cada una de las dos piezas que el barrido recorta. Ese desenfoque se recalculaba en
cada fotograma del barrido. En una tanda del teléfono del laboratorio, quitar las dos sombras bajó el
clic en una división unos 40 ms. La sombra fija que las sustituye no se vuelve a dibujar durante el
barrido.

Y por la misma razón los dos movimientos de una división se turnan: primero entra la tarjeta y,
a los 280 ms, el material barre. Una entrada que contiene las capas del barrido hay que redibujarla
entera en cada fotograma. La espera la lleva el componente (`MaterialSpecimen`), no un
`animation-delay`: una animación de CSS que espera ya tiene sus capas, y retrasarla 380 ms no
cambió nada en la medición.

En Safari y Firefox no se ha comprobado qué propiedades mueve el compositor.

<a id="d-25"></a>
## D-25 · GSAP y ScrollTrigger en las páginas públicas

El 23 de diciembre de 2026 el propietario pidió una narrativa de *scroll* cinematográfica y escribió:
«Utiliza GSAP ScrollTrigger, Three.js, React Three Fiber y shaders personalizados cuando sean
necesarios y compatibles con nuestra arquitectura». Esa indicación es la autorización que el
CLAUDE.md exige para una dependencia nueva.

Qué se adopta:

- `gsap` 3.15.1, versión fija, con su complemento ScrollTrigger. Pesa unos 118 KB sin comprimir y no
  usa `eval` ni `new Function`, así que la CSP no cambia.
- Se carga bajo demanda (`components/site/cinema/gsap.ts`): nunca antes de la primera pintura, y
  solo en las páginas que lo usan.
- Las curvas de SIGNATURE se registran como *eases* de GSAP (`shv.glide`, `shv.precise`,
  `shv.enter`, `shv.exit` y `shv.seam`). Siguen saliendo de `packages/motion-engine`.

Qué no se adopta:

- React Three Fiber: las escenas siguen siendo imperativas (D-07). Un reconciliador más no aporta
  nada a escenas que ya controlan su propio bucle y su pausa fuera de pantalla.
- Lenis y ScrollSmoother: el *scroll* es el del navegador. Ninguna escena lo secuestra ni lo
  suaviza.
- Los *pins* de ScrollTrigger: las escenas fijas usan `position: sticky`. Así no hay saltos cuando
  las secciones se maquetan después de la carga (D-23), ni un `position: fixed` dentro de una sección
  con contención.

Licencia: la «Standard No Charge License» de GSAP (https://gsap.com/standard-license) permite usarlo
gratis en sitios comerciales. Excluye los productos que compiten con los creadores visuales de
sitios web. Por eso GSAP no se usa en el editor de páginas de SHINOVARE Control.

Con `prefers-reduced-motion` (o la preferencia guardada en el pie), ninguna escena de GSAP se
construye. Si la preferencia cambia con la página abierta, se deshacen todas y la página vuelve a su
estado final.

