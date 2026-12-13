# Pruebas

## Cómo ejecutarlas

```bash
npm install
npm run typecheck          # TypeScript estricto en todos los paquetes y la app
npm test                   # Vitest: pruebas unitarias y de integración (PGlite, sin Docker)
npm run build              # compilación de producción de apps/web
npm run test:e2e           # Playwright: usa la compilación; si no hay servidor en :3000, ejecuta `npm run start`
```

`npm run test:e2e` equivale a `playwright test --trace off`. Para probar otro servidor, define
`E2E_BASE_URL`. Para depurar un fallo, repite esa prueba con `--trace on`.

### Contra PostgreSQL real (opcional)

```bash
SHINOVARE_TEST_PG_ADMIN_URL=postgres://<rol con CREATEDB y CREATEROLE>@<host>/<base> \
  npx vitest run packages/core/test/postgres.live.test.ts
```

La suite crea una base de datos desechable y la elimina al terminar; nunca toca la base de la URL.
Sin la variable, sus 4 casos se omiten.

### Contra un Preview de Vercel

```bash
E2E_BASE_URL=https://shinovare-genesis-preview-grand-hustles.vercel.app npx playwright test --trace off
```

- Las pruebas escriben en la base de datos del Preview: pedidos, prospectos, sucursales y
  auditoría. La de productos y la del editor dejan la tienda como estaba.
- La barra de herramientas de Vercel debe estar desactivada en el proyecto: la CSP bloquea su
  script y cada página registraría un error de consola.
- Si el Preview está protegido, `E2E_VERCEL_BYPASS` lleva el secreto de *Protection Bypass for
  Automation*. Nunca se guarda en el repositorio.

## Pruebas unitarias y de integración (Vitest)

| Archivo | Casos | Qué demuestra |
|---|---|---|
| `packages/core/test/tenant-isolation.test.ts` | 19 | Un negocio no puede leer, modificar, borrar, referenciar, publicar ni exportar datos de otro. Lo comprueba en la capa de servicios **y** en la base de datos: con RLS real, una consulta sin filtro solo devuelve filas propias |
| `packages/core/test/commerce.test.ts` | 17 | Los precios los calcula el servidor; idempotencia; sin sobreventa (pedidos concurrentes); máquina de estados de pago y conciliación; webhooks procesados una sola vez; cotización de Flora; horarios en la zona de la tienda |
| `packages/core/test/editor-and-business.test.ts` | 11 | Editor: autoguardado con concurrencia optimista, borradores invisibles hasta publicar, historial y restauración. CRM de prospectos, estimador, simulador y guardas de IA |
| `packages/core/test/auth-and-permissions.test.ts` | 10 | Errores genéricos, tokens con hash, cierre de sesión en el servidor, bloqueo tras 5 intentos, matriz de permisos, espacio de plataforma al iniciar sesión, gestión de equipo |
| `packages/core/test/time.test.ts` | 6 | Zonas IANA, cambios de horario de verano, formato en la zona de la tienda, próxima hora de recogida |
| `packages/database/test/migrations.test.ts` | 6 | Migraciones idempotentes, RLS forzada en cada tabla, rol de aplicación sin acceso a tablas globales, auditoría de solo inserción, claves compuestas entre negocios |
| `packages/integrations/test/integrations.test.ts` | 15 | Firmas de Stripe y Square, rechazo de claves `live` y de producción, idempotencia y cuenta conectada, mapeo de eventos, estado real del registro (el almacenamiento solo figura como verificado si el servidor arrancó con PostgreSQL), correo no configurado |
| `packages/security/test/security.test.ts` | 14 | scrypt y política de contraseñas, AES-GCM con datos asociados, límites de frecuencia con LRU, detección de imágenes por bytes, inyección CSV, escape de JSON, mismo origen, CSP, comparación en tiempo constante |
| `packages/motion-engine/test/motion.test.ts` | 15 | Curvas, resortes independientes de la frecuencia, PRNG, geometría, niveles de calidad, detección de renderizado por software |
| `packages/design-system/test/tokens.test.ts` | 7 | Contraste WCAG calculado, CSS generado sin desviaciones, referencias de paleta válidas, curvas iguales en CSS y en el motor, simetría del isotipo |
| `packages/core/test/postgres.live.test.ts` (opcional) | 4 | Contra PostgreSQL real: una conexión que el servidor cierra no tumba el proceso; cuatro instancias que arrancan a la vez sobre una base vacía siembran la demo una sola vez; un rol sin privilegios de superusuario no ve filas sin negocio activo (RLS forzada); una sesión creada en una instancia es válida en otra |
| **Total** | **120 + 4 opcionales** | |

## Pruebas de extremo a extremo (Playwright 1.63 con Chromium)

| Proyecto · archivo | Casos | Qué cubre |
|---|---|---|
| setup · `auth.setup.ts` | 3 | Inicia sesión una vez por rol (propietaria, personal, equipo SHINOVARE) |
| desktop · `site.spec.ts` | 11 | Intro que se salta y no aparece con movimiento reducido; las ocho escenas; once divisiones con teclado y su estado real; sin enlaces rotos (ES/EN); Lab; guía SIGNATURE; preferencia de movimiento; el formulario de contacto dice lo que pasó realmente |
| desktop · `flora.spec.ts` | 5 | Compositor (flores, giro, envoltura, listón, tarjeta, precio, textos de los botones tal como se ven); guardar y compartir por enlace; pedido con entrega, reintento idempotente y comprobante protegido; recogida fuera de horario rechazada por el servidor |
| desktop · `control.spec.ts` | 8 | Resumen e integraciones con estado real; productos (precio, inventario, foto y flor nueva visibles en la tienda; al final lo devuelve todo a su estado); editor (autoguardado, vista previa, conflicto, publicar, historial, restaurar); pedidos; ajustes que bloquean la tienda y el servidor; exportación CSV auditada; equipo y sucursal; CSRF y validación |
| desktop · `permissions.spec.ts` | 6 | Control exige sesión; API con 401; `?next=` externo ignorado; credenciales incorrectas con mensaje genérico; el rol de personal no ve precios, editor ni ajustes; aislamiento entre negocios |
| desktop · `platform.spec.ts` | 3 | Una solicitud del sitio llega al CRM y genera una propuesta; simulador con teclado; el selector de negocio aísla los pedidos |
| desktop · `a11y.spec.ts` | 20 | axe-core (WCAG 2.0/2.1/2.2 A y AA) en las páginas públicas, Flora, el formulario con errores y cada página de Control |
| mobile (Pixel 7) · `mobile.spec.ts` | 21 | Sin desplazamiento lateral en cada página; menús del sitio y de Control con Escape y retorno del foco; flujo de Flora en el teléfono con botón de confirmar ≥ 44 px |
| **Total** | **77** | |

Las pruebas de accesibilidad fallan ante infracciones **serias o críticas**. Las menores quedan
como anotaciones del informe. Esto no equivale a una auditoría de accesibilidad
([SECURITY.md](SECURITY.md#declaración-de-alcance)).

## Evidencia generada por scripts

| Script | Produce |
|---|---|
| `node scripts/capture-screenshots.mjs [baseURL]` | `evidence/screenshots/{desktop,mobile}/*.jpg` (pantallas a 2×) |
| `node scripts/measure-performance.mjs [baseURL] [--runs=3]` | `evidence/performance/performance-AAAA-MM-DD.json` |
| `npm run record:vertical -- [baseURL] [--no-order]` | `evidence/videos/shinovare-demo-9x16-AAAA-MM-DD.{webm,mp4}` (1080×1920; los MP4 no se versionan) |
| `node scripts/audit-ui.mjs [baseURL]` | Informe en la consola: palabras pegadas dentro de botones y etiquetas, imágenes rotas, textos recortados y errores de consola en 18 páginas, en escritorio y teléfono. Termina con código 1 si encuentra algo. Contra el Preview (2026-12-13): 36 de 36 vistas sin problemas |

## Última ejecución

2026-12-13:

| Comando | Contra | Resultado |
|---|---|---|
| `npm run typecheck` | — | Sin errores |
| `npx vitest run` | PGlite | **120 de 120** superadas; los 4 casos contra PostgreSQL real se omiten sin su variable |
| `npx vitest run` con `SHINOVARE_TEST_PG_ADMIN_URL` | PostgreSQL 16 local, rol propietario sin privilegios de superusuario | **124 de 124** superadas |
| `npx playwright test --trace off` | Compilación de producción local (`next build` + `next start`, PGlite) | **77 de 77** superadas (1.5 min) |
| `npx playwright test --trace off` con `E2E_BASE_URL` | [Preview de Vercel](DEPLOYMENT.md) con Neon PostgreSQL | **77 de 77** superadas (2.4 min): 3 de preparación, 53 de escritorio y 21 de teléfono |
| `npm run audit:deps` | — | 0 vulnerabilidades conocidas |

Navegador: Chromium 158 sin interfaz, el que trae Playwright 1.63, con GPU por software.
