# Despliegue de Preview en Vercel

Fecha: 2026-12-23 · Rama: `claude/shinovare-project-genesis-ulsneq` · Preview: `9b2d584` · Producción: `4209ce8`

## Enlace

**<https://shinovare-genesis-preview-grand-hustles.vercel.app>**

- Entorno **Preview**, no producción.
- Público por decisión del propietario («Público con el enlace»).
- Queda fuera de los buscadores: cada respuesta lleva `X-Robots-Tag: noindex, nofollow`.
- Cuentas y contraseña de demostración: las del [README](../README.md#cuentas-de-demostración).

## Qué se creó

Todo está en el equipo de Vercel **Grand Hustles** (plan Hobby). No se modificó ningún proyecto
existente: `shinovare-group`, `prietitas-wellness`, `sentinel-ia`, `drphvn-void-personal-preview`,
`grand-hustles-webp` y `grand-hustles-webp-82fw`.

| Recurso | Detalle |
|---|---|
| Proyecto `shinovare-genesis` | Nuevo y separado. Raíz `apps/web`, Next.js, Node 26.x, funciones en `iad1` |
| Base de datos | Neon PostgreSQL, plan gratuito, instalada desde el Marketplace de Vercel con la autorización del propietario. Recurso `shinovare-genesis-preview-db`, región `iad1`, **conectada solo al entorno Preview** |
| Variables | Las que crea Neon, solo en Preview. Además `SHINOVARE_DEMO=1`, que siembra la demo sobre PostgreSQL, y `SHINOVARE_SITE_URL`. **Producción no tiene ninguna variable** |
| Alias estable | `shinovare-genesis-preview-grand-hustles.vercel.app`, que apunta al último Preview |
| Barra de herramientas de Vercel | Desactivada en este proyecto (`enablePreviewFeedback: false`). Su script viene de `vercel.live`, la CSP lo bloquea y cada página registraba un error en la consola. Se desactivó la barra en lugar de abrir la CSP a otro origen |
| Protección de despliegues | Ninguna, por la decisión del propietario de compartir el enlace |

Al instalar Neon se aceptaron, para el equipo, los términos del Marketplace de Vercel y los de Neon
(`vercel integration accept-terms neon`).

## Producción

**<https://shinovare-genesis.vercel.app>** (también `shinovare-genesis-grand-hustles.vercel.app`)

- **Actual:** despliegue `dpl_GZrUdwBKfYNZPFRe3BNQfJ9aFrP7`, código `4209ce8` (inglés como versión
  principal, acabado editorial y portada nocturna; se compiló desde `4cfc739`, que solo añade
  documentación). Publicado el 2026-12-23 con la autorización expresa del propietario: a la pregunta
  «¿Publico esta versión con la portada de noche, que abre en inglés, en el sitio público de
  SHINOVARE que tienes en Instagram?» respondió «Sí, pero ya ve del video que te mandé así de ese
  estilo de realismo…». Se compiló con `--prod --skip-domain` y después se promovió con
  `vercel promote`; según la API de Vercel está `READY` y `shinovare-genesis.vercel.app` y
  `shinovare-genesis-grand-hustles.vercel.app` apuntan a él. El mismo código se verificó antes en el
  Preview `dpl_8dKLbQHa3zgDiBhpZ9jaJZkwV1n4` (más abajo).
- Anterior: `dpl_9ZX7DArJx7RFVs9QbdmLPgXCjLKU`, código `258dcbe` (el Boreal con render de
  estudio). Publicado el 2026-12-22 con la autorización expresa del propietario: a la pregunta
  «¿Publico en producción, en el sitio público de SHINOVARE, esta versión con el Boreal nuevo?»
  respondió «Si sigue mejorando, todo visualmente, todo lo visual». Se compiló con
  `--prod --skip-domain` y después se promovió con `vercel promote`. Antes, en local contra
  `next start` con el mismo código: tipos, 184 pruebas unitarias, 92 de 92 E2E y `audit-ui` sin
  problemas; el mismo código en el Preview `dpl_5ixYopUwH2fkNECauRnBfqeCKoTe` se revisó con Chromium.
- Antes: `dpl_GaNDwJjwP1fUtXu9METdJRAW6Uae`, código `a11a933`, publicado el 2026-12-22 con la
  autorización «pones ese en la nueva versión de producción y me das el link para verla». Se compiló
  y se promovió igual.
- **Producción no tiene variables**: sin `DATABASE_URL`, el servidor usa la base de demostración en
  memoria (PGlite), sembrada con las cuentas de demostración. Los datos se pierden cuando se reinicia
  una instancia. La base Neon sigue conectada solo a Preview.
- Sus respuestas no llevan `X-Robots-Tag: noindex` (`apps/web/proxy.ts` solo lo añade fuera de
  producción), así que los buscadores pueden indexarla.
- Vercel marcó las tres como `READY`. **No se abrieron desde este entorno**: su red no permite esos
  dominios.
- El primer despliegue de producción (`dpl_3jBXncMKH6uVa3WDwHNDVrxMHh66`, con `--skip-domain` y
  protegido) falló en la compilación y se eliminó.
- Cada despliegue de producción nuevo necesita otra autorización expresa del propietario.

## Despliegues de Preview

| Despliegue | Código | Estado |
|---|---|---|
| `dpl_GU9Jaxoz2EUH421ee1kVCfpT6Xp6` | `9b2d584` | **Actual**: el alias apunta aquí. Trae la intro rodada en la calle nocturna (la S se forma con puntos de luz y la farola la ilumina), la salida del *hero* con GSAP ScrollTrigger, el teatro de las once divisiones, el pedido continuo de la mesa al panel y la luz giratoria del Lab, que **no están en producción** |
| `dpl_3XkK4tUHuWW4U1hattF35AfgSy9A` | `aa9a679` | Anterior. Sigue en su propia URL. Trae la calle nocturna en WebGL (niebla, nieve y dos farolas) con la S pequeña dentro de la luz, que **no está en producción** |
| `dpl_BsgR1SDVVFkUJ2Y8ZjifWnc1jmAL` | `6d19b14` | Anterior. Sigue en su propia URL. Primera calle nocturna en WebGL, con la S grande |
| `dpl_8dKLbQHa3zgDiBhpZ9jaJZkwV1n4` | `4209ce8` | Anterior. Sigue en su propia URL. Es el mismo código que la producción actual (la portada nocturna en Canvas 2D) |
| `dpl_FmpT1hhDXBkVcFVBE3piARLae5Kw` | `48e475c` | Anterior. Sigue en su propia URL. Abre en inglés y trae el acabado editorial con la luz de estudio, que **no están en producción** |
| `dpl_EjruBsF4sXAccfdqQrb7aCwU8u39` | `1f61251` | Anterior. Sigue en su propia URL. Primer Preview del acabado editorial. En Chrome la barra superior no tenía cristal esmerilado, igual que en las versiones anteriores y en la producción, y los titulares se veían a través de ella (corregido en `48e475c`) |
| `dpl_6939UgdUkpXUMFNSJMJwfAVnRBs1` | `f64d9c0` | Anterior. Sigue en su propia URL. Trae el rediseño «Estudio de materiales» y Brote en 3D, que **no están en producción** |
| `dpl_6ywcjwknedKNx19daLihTham2w8e` | `afe14d7` | Anterior. Sigue en su propia URL. Primer Preview del rediseño. Su marca en 3D pasaba a gris plomo durante la mitad del vaivén, y siempre en el teléfono (corregido en `f64d9c0`) |
| `dpl_AMNZqiqYPsaDAmHw3acvHHnoH3jz` | `c8502c0` | Anterior. Sigue en su propia URL. Trae Brote en 3D, que **no está en producción** |
| `dpl_5ixYopUwH2fkNECauRnBfqeCKoTe` | `258dcbe` | Anterior. Sigue en su propia URL. Es el mismo código que la producción actual |
| `dpl_3yCDkPJCe2H5nxd3Xe2anmnieoLw` | `450a7da` | Anterior. Sigue en su propia URL |
| `dpl_AK1H4aJzWsK3YAyD5Z9hLT1Y7QMy` | `2219c74` | Anterior. Sigue en su propia URL. En su póster de Control, la cifra de existencias baja del contraste AA durante un instante de cada ciclo (corregido en `450a7da`) |
| `dpl_7j78zjqeauqA3gZxbznqTXMYzBdt` | `c97f7ce` | **Falló en la compilación** y no sirve la web: `next build` revisaba los tipos de `apps/web/test/`, que importa Vitest, y Vercel no lo instala. Corregido en `2219c74` |
| `dpl_8iXu91LKTuV3B5NzRMGfkG8dMMAD` | `6828571` | Anterior (2026-12-13). Sigue en su propia URL, con la misma base de datos |
| `dpl_HX7fMqy3CuL2MaKKUXS2YAfwUJPi` | `e9bdf02` | Anterior. Sigue en su propia URL, con la misma base de datos |
| `dpl_7sDvcNgTLNkA6bSvA6LqFhChV4pn` | `6b57fe5` | Primer Preview. Sigue en su propia URL; carga la barra de Vercel que la CSP bloquea |

No se eliminó ninguno de los anteriores, tampoco el fallido: eliminarlos es irreversible y se deja a
decisión del propietario.

El proyecto tiene además tres despliegues del 2026-12-17 que no salen de este procedimiento:

| Despliegue | Estado |
|---|---|
| `dpl_FEEvqdUvtWmJn1ice3CXQTyrB7sn` | Listo |
| `dpl_7yCvLEYr5Lz8Vqe9ZZx8U2wyPHZb` | Listo |
| `dpl_9dSDT9VeEwFZXYQ4TCZYmM5w72sp` | Error: «The specified Root Directory "apps/web" does not exist» |

- Llevan el metadato `demo: shinovare-flow-catalog` y no se crearon con la CLI.
- El más reciente indica la revisión `3ce04b7`, que no está en los repositorios de este proyecto.
- Ninguno es de producción ni tiene el alias. No se tocaron: su origen queda por confirmar con el
  propietario.

## Cómo publicar un Preview nuevo

Nunca con `--prod`.

```bash
VERCEL_TELEMETRY_DISABLED=1 npx vercel@69.1.0 deploy --environment preview --yes --scope grand-hustles
```

Después, el alias estable se mueve al despliegue nuevo con la API de Vercel:

```bash
curl -X POST "https://api.vercel.com/v2/deployments/<id del despliegue>/aliases?teamId=<id del equipo>" \
  -H "Authorization: Bearer $VERCEL_TOKEN" -H 'Content-Type: application/json' \
  -d '{"alias":"shinovare-genesis-preview-grand-hustles.vercel.app"}'
```

`.vercelignore` limita lo que se sube: sin `.env`, pruebas, documentación, evidencias ni scripts.

Vercel instala solo las dependencias de `apps/web`, sin las de desarrollo de la raíz. Por eso las
pruebas unitarias de la web (`apps/web/test/`) quedan fuera de `apps/web/tsconfig.json` y de la
subida: importan Vitest, y `next build` revisa los tipos de todo lo que incluye ese tsconfig. Un
`npm run build` en local no lo detecta, porque allí Vitest sí está instalado. `npm run typecheck`
revisa esas pruebas desde el tsconfig de la raíz.

## Verificación del Preview actual (2026-12-23, código `9b2d584`)

| Comprobación | Resultado |
|---|---|
| Alias | Apunta a `dpl_GU9Jaxoz2EUH421ee1kVCfpT6Xp6`, según la API de Vercel. El de producción sigue en `dpl_GZrUdwBKfYNZPFRe3BNQfJ9aFrP7` (`4209ce8`) |
| `/` | 307 a `/en`, con la consulta intacta |
| `/en`, `/es`, `/lab`, `/en/lab`, `/lab/automotive`, `/en/lab/automotive`, `/lab/luxury`, `/en/lab/luxury`, `/lab/food`, `/signature`, `/lab/flora`, `/control/login`, `/api/health` y `/og/shinovare.jpg` | 200, con `X-Robots-Tag: noindex, nofollow` |
| Imágenes servidas | Las 36 imágenes fijas del teatro (`/images/theatre/`) y del pedido (`/images/flow/`) son idénticas, byte a byte, a las del repositorio |
| Pruebas del sitio, solo lectura: `E2E_BASE_URL=<enlace> npx playwright test tests/e2e/site.spec.ts --project desktop --no-deps --grep-invert "contacto:" --trace off` | **26 de 26** superadas (3,5 min). No escriben en la base de datos del Preview |
| Capturas en 1440 × 900 (DSF 2) y en un iPhone 13 emulado, en Chromium con GPU por software: la intro, la portada, tres actos del teatro, seis pasos del pedido, la luz del coche a 0° y a 140°, y el reloj | Se ven como se esperaba y la consola no registra errores. Una selección está en `evidence/screenshots/genesis-film/` |

- **Intro de escritorio:** se capturó con el reloj de la página 12 veces más lento, solo en el
  navegador de prueba. Con GPU por software, cada fotograma a DSF 2 tarda más que la intro entera
  (4,2 s). El sitio no cambia.
- **En local**, contra `next start` con el código de la aplicación de `464b74f` (`9b2d584` solo
  añade documentación):
  - tipos y 207 pruebas unitarias;
  - 100 de 100 E2E;
  - `audit-ui` sin problemas;
  - la medición de [PERFORMANCE.md](PERFORMANCE.md).
- **Fallo encontrado y corregido durante la verificación** (`464b74f`): los escenarios 3D del teatro
  y del pedido seguían en pantalla 100svh después de su película. Tapaban las pestañas de
  divisiones y, en el teléfono, recibían sus toques.

## Verificación anterior (2026-12-23, código `aa9a679`)

| Comprobación | Resultado |
|---|---|
| Alias | Apunta a `dpl_3XkK4tUHuWW4U1hattF35AfgSy9A`, según la API de Vercel. El de producción sigue en `dpl_GZrUdwBKfYNZPFRe3BNQfJ9aFrP7` (`4209ce8`) |
| `/` | 307 a `/en`, con la consulta intacta |
| `/en`, `/es`, `/lab`, `/en/lab`, `/signature`, `/lab/flora`, `/control/login`, `/api/health`, `/og/shinovare.jpg` y las dos fotografías de la calle (`/images/night/`) | 200, con `X-Robots-Tag: noindex, nofollow` |
| Imágenes servidas | La de compartir y las dos fotografías de la calle son idénticas, byte a byte, a las del repositorio |
| Pruebas del sitio, solo lectura: `E2E_BASE_URL=<enlace> npx playwright test tests/e2e/site.spec.ts --project desktop --no-deps --grep-invert "contacto:" --trace off` | **21 de 21** superadas (1,7 min). No escriben en la base de datos del Preview |
| Portada en 1440 × 900 y en un iPhone 13 emulado: la escena WebGL (`?quality=high`), la fotografía y el movimiento reducido, en Chromium con GPU por software | Se ven como se esperaba: la S dentro de la luz de la farola, la farola lejana junto al rótulo en escritorio y ninguna en el teléfono. La consola no registra errores. Capturas en `evidence/screenshots/night-street/` |

- En local, contra `next start` con el mismo código: tipos, 207 pruebas unitarias, 95 de 95 E2E,
  `audit-ui` sin problemas y la medición de [PERFORMANCE.md](PERFORMANCE.md).
- El Preview anterior, `dpl_BsgR1SDVVFkUJ2Y8ZjifWnc1jmAL` (`6d19b14`), se verificó igual: las
  mismas rutas en 200, las imágenes idénticas a las del repositorio y 21 de 21 pruebas del sitio en
  solo lectura.

## Verificación anterior (2026-12-23, código `4209ce8`)

| Comprobación | Resultado |
|---|---|
| Alias | Apunta a `dpl_8dKLbQHa3zgDiBhpZ9jaJZkwV1n4`, según la API de Vercel. El de producción sigue en `dpl_9ZX7DArJx7RFVs9QbdmLPgXCjLKU` |
| `/` | 307 a `/en`, con la consulta intacta (`/?intro=0` → `/en?intro=0`) |
| `/en`, `/es`, `/lab`, `/en/lab`, `/signature`, `/en/signature`, `/lab/flora`, `/control/login`, `/api/health` y `/og/shinovare.jpg` | 200, con `X-Robots-Tag: noindex, nofollow` |
| `/en` | `lang="en"`. La URL canónica, `x-default` (`/en`) y la imagen para compartir usan la dirección del propio Preview |
| Hoja de estilos servida | Trae el encendido de la farola (`lamp-on`), la entrada de la lluvia (`rain-in`), la luz de las portadas del Lab y las dos propiedades del cristal de la barra |
| Imagen para compartir | La servida es idéntica, byte a byte, a `apps/web/public/og/shinovare.jpg` (la calle de noche con la farola) |
| Pruebas del sitio: `E2E_BASE_URL=<enlace> npx playwright test tests/e2e/site.spec.ts --project=desktop --trace off` | **25 de 25** superadas (2,2 min). Por error se lanzaron **sin** `--no-deps --grep-invert "contacto:"`, el filtro de las verificaciones anteriores, así que escribieron en la base de datos del Preview (ver abajo) |
| Portada en escritorio (1440 × 900) y en un iPhone 14 emulado, Lab con la luz y Evolución con la lluvia, en Chromium con GPU por software | Se ven como se esperaba. La consola no registra errores, tampoco de la CSP |

- En local, contra `next start` con el mismo código: tipos, 194 pruebas unitarias, 95 de 95 E2E con
  el servidor recién arrancado, `audit-ui` sin problemas y una pasada de la medición de rendimiento
  ([PERFORMANCE.md](PERFORMANCE.md)).
- Esta versión no cambia el servidor, las sesiones ni la seguridad, así que no se repitieron las
  comprobaciones de cabeceras, cookies y API.
- **Lo que escribió en el Preview la pasada sin filtro:**
  - El paso previo inició sesión con las tres cuentas de demostración. Esas tres sesiones se
    cerraron después desde el botón «Cerrar sesión», que borra solo la sesión de quien lo pulsa; se
    comprobó que sus cookies ya no abren `/control`. Para comprobar el punto siguiente se abrió y se
    cerró igual una cuarta sesión. Los archivos locales con esos cookies (`tests/e2e/.auth/`,
    ignorados por git) se borraron.
  - La prueba del formulario de contacto guardó una solicitud ficticia, «Prueba E2E Sitio», con un
    correo `example.test`, del 23 de diciembre de 2026 a las 6:52. Se ve en Control → Prospectos,
    junto a otras iguales de las verificaciones del 13 de diciembre. **No se ha borrado**: borrar
    datos necesita la autorización del propietario.
  - No salió ningún correo: el aviso por correo (Resend) está sin configurar en el Preview, según
    `/api/health`.
  - Las próximas verificaciones contra el Preview vuelven a usar el filtro.

## Verificación anterior (2026-12-23, código `48e475c`)

| Comprobación | Resultado |
|---|---|
| Alias | Apunta a `dpl_FmpT1hhDXBkVcFVBE3piARLae5Kw`, según la API de Vercel. El de producción sigue en `dpl_9ZX7DArJx7RFVs9QbdmLPgXCjLKU` |
| `/` | 307 a `/en`, con la consulta intacta (`/?intro=0` → `/en?intro=0`) |
| `/en`, `/es`, `/lab`, `/en/lab`, `/signature`, `/en/signature`, `/lab/flora`, `/control/login`, `/api/health` y `/og/shinovare.jpg` | 200 |
| `/en` y `/es` | `lang` correcto. La URL canónica, `x-default` (`/en`) y la imagen para compartir usan la dirección del propio Preview |
| Hoja de estilos servida | La regla de la barra lleva `backdrop-filter` además de `-webkit-backdrop-filter` |
| Pruebas del sitio, con el mismo comando que en la verificación anterior | **21 de 21** superadas (1,8 min) |
| Portada con la fotografía y con el 3D forzado, Divisiones, Evolución con el 3D, pie y portada en un teléfono de 390 × 844, en Chromium con GPU por software | Se ven como se esperaba. La consola no registra errores, tampoco de la CSP |

- En local, contra `next start` con el mismo código: tipos, 190 pruebas unitarias, 95 de 95 E2E,
  `audit-ui` sin problemas y una pasada de la medición de rendimiento ([PERFORMANCE.md](PERFORMANCE.md)).
- Como antes, no se repitieron contra el Preview las pruebas que escriben en su base de datos.
- Esta versión no cambia las sesiones ni la seguridad. Del servidor solo añade la redirección de
  `/`, así que no se repitieron las comprobaciones de cabeceras, cookies y API.
- Una pasada completa de E2E justo después de otra puede fallar en el inicio de sesión: el límite de
  10 inicios cada 10 minutos se guarda en la memoria del servidor y `reuseExistingServer` lo
  conserva entre pasadas. Con el servidor recién arrancado pasan las 95.

## Verificación anterior (2026-12-23, código `f64d9c0`)

| Comprobación | Resultado |
|---|---|
| Alias | Apunta a `dpl_6939UgdUkpXUMFNSJMJwfAVnRBs1`, según la API de Vercel. El de producción sigue en `dpl_9ZX7DArJx7RFVs9QbdmLPgXCjLKU` |
| `/`, `/en`, `/lab`, `/en/lab`, `/signature`, `/lab/beverage`, `/lab/automotive`, `/api/health` y las fotografías de la marca | 200 |
| Pruebas del sitio, con el mismo comando que en la verificación anterior | **20 de 20** superadas (1,8 min) |
| Portada con la fotografía (movimiento reducido) y con el 3D forzado (`?quality=high`), en Chromium con GPU por software: escritorio en español, iPhone 13 emulado en inglés y la escena Evolución | El 3D sustituye a la fotografía y se ve igual de cromado en el escritorio y en el teléfono. La consola no registra errores, tampoco de la CSP |

- En local, contra `next start` con el mismo código: tipos, 184 pruebas unitarias, 94 de 94 E2E,
  `audit-ui` sin problemas y una pasada de la medición de rendimiento ([PERFORMANCE.md](PERFORMANCE.md)).
- Como antes, no se repitieron contra el Preview las pruebas que escriben en su base de datos.
- Esta versión no cambia el servidor, las sesiones ni la seguridad, así que no se repitieron las
  comprobaciones de cabeceras, cookies y API.

## Verificación anterior (2026-12-22, código `c8502c0`)

| Comprobación | Resultado |
|---|---|
| Alias | Apunta a `dpl_AMNZqiqYPsaDAmHw3acvHHnoH3jz`, según la API de Vercel |
| `/`, `/en`, `/lab`, `/lab/beverage`, `/en/lab/beverage`, `/lab/automotive`, `/api/health` | 200 |
| Pruebas del sitio, con el mismo comando que en la verificación anterior | **20 de 20** superadas (1,7 min), entre ellas las dos nuevas de Brote en 3D |
| Brote con el 3D forzado (`?quality=high`), en Chromium con GPU por software: escritorio en español y en inglés, iPhone 13 emulado | El 3D sustituye al dibujo en los tres casos y la etiqueta sale en el idioma de la página. La consola no registra errores, tampoco de la CSP |

- En local, contra `next start` con el mismo código: tipos, 184 pruebas unitarias, 94 de 94 E2E,
  `audit-ui` sin problemas y la medición de rendimiento ([PERFORMANCE.md](PERFORMANCE.md)).
- Como antes, no se repitieron contra el Preview las pruebas que escriben en su base de datos.
- Esta versión no cambia el servidor, las sesiones ni la seguridad, así que no se repitieron las
  comprobaciones de cabeceras, cookies y API.

## Verificación anterior (2026-12-22, código `450a7da`)

| Comprobación | Resultado |
|---|---|
| `/`, `/en`, `/lab`, `/signature`, `/lab/flora` | 200. `/control` responde 307 hacia el inicio de sesión |
| `/api/health` | 200: base de datos `postgres`, persistente, demo activa; integraciones «Pendiente de credenciales» |
| Pruebas del sitio: `E2E_BASE_URL=<enlace> npx playwright test tests/e2e/site.spec.ts --project desktop --no-deps --grep-invert "contacto:" --trace off` | **18 de 18** superadas (49 s), en escritorio (1440×900). Son las del sitio que no escriben datos: no inician sesión ni envían el formulario de contacto |
| QA visual (`visual-qa.mjs --webgl`): 5 páginas en escritorio y en teléfono, más una pasada con movimiento reducido | 0 problemas bloqueantes y 0 avisos; axe sin infracciones; CLS de laboratorio ≤ 0.0012; sin errores de consola |
| Contraste del póster de Control: axe cada 250 ms de su ciclo de 10 s | Sin infracciones. En `2219c74` hubo una a los 9.75 s, y por eso se publicó `450a7da` |
| Ramo del póster de Atelier Flora, tras detenerse en él 4 s | Dibujado (26 tallos) en escritorio y en teléfono, sin errores de consola |
| Cabeceras | CSP, HSTS (dos años, con subdominios), `X-Frame-Options`, `nosniff`, `Referrer-Policy`, `Permissions-Policy`, COOP y `X-Robots-Tag`; sin `X-Powered-By` |
| Mismo origen | Un POST a `/api/leads` sin cabecera `Origin` o desde otro origen: 403 |

- La suite completa (85 de 85) y `node scripts/audit-ui.mjs` (sin problemas) se ejecutaron en local,
  con el mismo código.
- No se repitieron contra el Preview porque escriben en su base de datos: inician sesión y crean
  pedidos, prospectos y sucursales de prueba.
- El resto de comprobaciones de la tabla siguiente no se repitió: cookies, credenciales incorrectas,
  API de Control sin sesión, código enviado al navegador y rutas internas de Vercel. Esta versión no
  cambió el servidor, las sesiones ni la seguridad.

## Verificación anterior (2026-12-13, código `6828571`)

| Comprobación | Resultado |
|---|---|
| `/api/health` | 200: base de datos `postgres`, persistente, demo activa; integraciones «Pendiente de credenciales» |
| Pruebas E2E: `E2E_BASE_URL=<enlace> npx playwright test --trace off` | **77 de 77** superadas (2.4 min): 3 de preparación, 53 de escritorio (1440×900) y 21 de teléfono (Pixel 7) |
| `node scripts/audit-ui.mjs <enlace>`: 18 páginas, en escritorio y en teléfono | 36 de 36 vistas sin palabras pegadas, imágenes rotas, textos recortados ni errores de consola |
| Capturas de evidencia (`scripts/capture-screenshots.mjs`) | 22 de escritorio y 8 de teléfono, tomadas del Preview |
| Cabeceras | CSP, HSTS (dos años, con subdominios), `X-Frame-Options`, `nosniff`, `Referrer-Policy`, `Permissions-Policy`, COOP y `X-Robots-Tag`; sin `X-Powered-By` |
| Mismo origen | Un POST desde otro origen o sin cabecera `Origin`: 403 |
| Cookies | Sesión: `Secure`, `HttpOnly`, `SameSite=Lax`. CSRF: `Secure`, `SameSite=Strict` |
| Credenciales incorrectas | 401, con el mismo mensaje para un usuario inexistente y para una contraseña errónea |
| API de Control sin sesión | 401 |
| Código enviado al navegador | 15 archivos JS (841 KB) revisados: ninguna clave ni cadena de conexión. Los mapas de código devuelven 403 |
| Rutas internas de Vercel (`/_src`, `/_logs`) | No sirven contenido: responden 307 hacia vercel.com |

Antes de esta versión, la misma suite dio 36 de 77 en Vercel: todas las fallas eran el error de
consola de la barra de Vercel. Con la barra desactivada dio 77 de 77, y otra vez 77 de 77 con la
versión actual.

## Datos de la demostración

- La demo se siembra una sola vez al arrancar, aunque varias funciones arranquen a la vez.
- Las pruebas E2E escriben en esta base de datos: pedidos («Cliente E2E…»), prospectos («Prueba E2E
  Sitio»), sucursales («Sucursal E2E…») y entradas de auditoría. Se conservan porque son registros;
  la aplicación no ofrece borrarlos.
- La prueba de productos deja la tienda como la encontró:
  - devuelve el precio y la foto de la rosa que cambia;
  - archiva la flor que crea.
- Tras las primeras ejecuciones, la tienda se ordenó con las funciones de la propia aplicación, como
  la propietaria de la demo:
  - se archivaron dos flores de prueba;
  - la rosa volvió a su precio y foto de origen;
  - el inventario se repuso a las cantidades sembradas con movimientos de «reabastecer», que quedan
    registrados.
- No se borró nada.

## Límites y riesgos conocidos

- **Demo pública.** Cualquiera con el enlace puede entrar a Control con la contraseña pública y
  cambiar los datos ficticios. El propietario lo aceptó. No hay datos reales ni claves de pago.
- **Límites de frecuencia por instancia.** Viven en la memoria de cada función. En Vercel cada
  instancia lleva su propia cuenta; el almacén compartido está PENDIENTE DE CREDENCIALES
  ([SECURITY.md](SECURITY.md#límites-de-frecuencia--implementado-y-probado-con-una-limitación-conocida)).
- **Fotos en la base de datos.** Se guardan en PostgreSQL, hasta 4 MB cada una. El plan gratuito de
  Neon tiene un límite de almacenamiento y de cómputo por proyecto; consulta los
  [planes de Neon](https://neon.com/docs/introduction/plans).
- **Plan Hobby de Vercel.** Según los [términos de Vercel](https://vercel.com/legal/terms), es
  para uso personal o no comercial. Un lanzamiento comercial requiere el plan Pro
  ([BUSINESS-MODEL.md](BUSINESS-MODEL.md)).
- **Seguridad de la cuenta de Vercel.** La CLI de Vercel recomienda activar la verificación en dos
  pasos. Solo el titular puede hacerlo, desde el navegador:
  <https://vercel.com/account/settings/authentication?setup=authenticator>.
