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

## Pruebas unitarias y de integración (Vitest)

| Archivo | Casos | Qué demuestra |
|---|---|---|
| `packages/core/test/tenant-isolation.test.ts` | 19 | Un negocio no puede leer, modificar, borrar, referenciar, publicar ni exportar datos de otro. Lo comprueba en la capa de servicios **y** en la base de datos: con RLS real, una consulta sin filtro solo devuelve filas propias |
| `packages/core/test/commerce.test.ts` | 17 | Los precios los calcula el servidor; idempotencia; sin sobreventa (pedidos concurrentes); máquina de estados de pago y conciliación; webhooks procesados una sola vez; cotización de Flora; horarios en la zona de la tienda |
| `packages/core/test/editor-and-business.test.ts` | 11 | Editor: autoguardado con concurrencia optimista, borradores invisibles hasta publicar, historial y restauración. CRM de prospectos, estimador, simulador y guardas de IA |
| `packages/core/test/auth-and-permissions.test.ts` | 10 | Errores genéricos, tokens con hash, cierre de sesión en el servidor, bloqueo tras 5 intentos, matriz de permisos, espacio de plataforma al iniciar sesión, gestión de equipo |
| `packages/core/test/time.test.ts` | 6 | Zonas IANA, cambios de horario de verano, formato en la zona de la tienda, próxima hora de recogida |
| `packages/database/test/migrations.test.ts` | 6 | Migraciones idempotentes, RLS forzada en cada tabla, rol de aplicación sin acceso a tablas globales, auditoría de solo inserción, claves compuestas entre negocios |
| `packages/integrations/test/integrations.test.ts` | 14 | Firmas de Stripe y Square, rechazo de claves `live` y de producción, idempotencia y cuenta conectada, mapeo de eventos, estado real del registro, correo no configurado |
| `packages/security/test/security.test.ts` | 14 | scrypt y política de contraseñas, AES-GCM con datos asociados, límites de frecuencia con LRU, detección de imágenes por bytes, inyección CSV, escape de JSON, mismo origen, CSP, comparación en tiempo constante |
| `packages/motion-engine/test/motion.test.ts` | 15 | Curvas, resortes independientes de la frecuencia, PRNG, geometría, niveles de calidad, detección de renderizado por software |
| `packages/design-system/test/tokens.test.ts` | 7 | Contraste WCAG calculado, CSS generado sin desviaciones, referencias de paleta válidas, curvas iguales en CSS y en el motor, simetría del isotipo |
| **Total** | **119** | |

## Pruebas de extremo a extremo (Playwright 1.63 con Chromium)

| Proyecto · archivo | Casos | Qué cubre |
|---|---|---|
| setup · `auth.setup.ts` | 3 | Inicia sesión una vez por rol (propietaria, personal, equipo SHINOVARE) |
| desktop · `site.spec.ts` | 11 | Intro que se salta y no aparece con movimiento reducido; las ocho escenas; once divisiones con teclado y su estado real; sin enlaces rotos (ES/EN); Lab; guía SIGNATURE; preferencia de movimiento; el formulario de contacto dice lo que pasó realmente |
| desktop · `flora.spec.ts` | 5 | Compositor (flores, giro, envoltura, listón, tarjeta, precio); guardar y compartir por enlace; pedido con entrega, reintento idempotente y comprobante protegido; recogida fuera de horario rechazada por el servidor |
| desktop · `control.spec.ts` | 8 | Resumen e integraciones con estado real; productos (precio, inventario, foto y flor nueva visibles en la tienda); editor (autoguardado, vista previa, conflicto, publicar, historial, restaurar); pedidos; ajustes que bloquean la tienda y el servidor; exportación CSV auditada; equipo y sucursal; CSRF y validación |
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

## Última ejecución

2026-12-12, contra la compilación de producción (`next build` + `next start`, base de datos de
demostración recién iniciada):

| Comando | Resultado |
|---|---|
| `npm run typecheck` | Sin errores |
| `npx vitest run` | **119 de 119** pruebas superadas, en 10 archivos (7.5 s) |
| `npx playwright test --trace off` | **77 de 77** pruebas superadas: 3 de preparación, 53 de escritorio y 21 de teléfono (1.5 min) |
| `npm audit` | 0 vulnerabilidades conocidas |

Navegador: Chromium 158 sin interfaz, el que trae Playwright 1.63, con GPU por software.
