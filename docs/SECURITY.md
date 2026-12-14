# SHINOVARE SECURITY — controles, límites y hallazgos

Fecha de revisión: 2026-12-12 · Rama: `claude/shinovare-project-genesis-ulsneq`

## Declaración de alcance

Este documento describe **controles técnicos implementados y sus pruebas automáticas**. No es una
certificación.

- **SHINOVARE no declara cumplimiento** de PCI DSS, SOC 2, ADA, WCAG ni de otras normas. Para eso
  hace falta una evaluación formal hecha por terceros y documentada.
- Lo que sí hay son pruebas automáticas que verifican comportamientos concretos. Por ejemplo,
  axe-core no encuentra infracciones «serias» ni «críticas» en las páginas probadas. Eso no equivale
  a una auditoría de accesibilidad.
- No hubo prueba de penetración externa.

## Controles implementados

Cada control indica dónde vive y qué prueba lo cubre. Estados según
[STATUS.md](STATUS.md).

### Identidad y sesiones — IMPLEMENTADO Y PROBADO

| Control | Detalle | Código | Prueba |
|---|---|---|---|
| Contraseñas | scrypt (N = 2^15, r = 8, p = 1, maxmem 128 MB), sal aleatoria, normalización NFKC, formato `scrypt$logN$r$p$salt$hash` | `packages/security/src/password.ts` | `security.test.ts › passwords` |
| Error genérico | Contraseña incorrecta y usuario inexistente producen el mismo mensaje | `packages/core/src/services/auth.ts` | `auth-and-permissions.test.ts`, `permissions.spec.ts` |
| Bloqueo | La cuenta se bloquea tras 5 intentos fallidos | `auth.ts` (`MAX_FAILED_LOGINS`) | `locks the account after 5 failed attempts` |
| Sesión | Token opaco aleatorio; en la base de datos solo se guarda su hash. Caducidad absoluta de 12 h. El cierre de sesión la invalida en el servidor. | `auth.ts`, `packages/security/src/tokens.ts` | `issues opaque session + CSRF tokens; only hashes are stored`, `logout invalidates…` |
| Cookies | `shv_session`: `HttpOnly`, `SameSite=Lax`, `Secure` en producción. `shv_csrf`: `SameSite=Strict`, legible por el propio script (doble envío). | `apps/web/lib/server/http.ts` | E2E `control.spec.ts › API: CSRF…` |
| CSRF | Toda escritura de Control exige la cabecera `x-csrf-token`, que debe coincidir con la sesión, y pasar la comprobación de mismo origen | `apps/web/lib/server/http.ts`, `packages/security/src/http.ts` | `security.test.ts › same-origin check`, E2E |
| Redirecciones | `?next=` solo acepta rutas bajo `/control` (expresión regular estricta); cualquier otra va a `/control` | `apps/web/app/(es)/control/login/page.tsx` | `permissions.spec.ts › …una redirección externa en ?next= se ignora` |

`SHINOVARE_INSECURE_COOKIES=1` desactiva `Secure` **solo** para pruebas locales sobre HTTP
(`next start` sin TLS). No debe definirse en ningún despliegue.

### Autorización y aislamiento entre negocios — IMPLEMENTADO Y PROBADO

- **Permisos en el servidor.** Cada servicio llama a `requirePermission`. La interfaz oculta lo que
  un rol no puede hacer, pero la decisión siempre la toma el servidor.
  - Roles: propietario, administrador, gerente y personal (`packages/core/src/permissions.ts`).
  - Los permisos de plataforma (`leads.*`, `finance.simulate`) solo existen dentro del espacio de
    SHINOVARE.
- **Row-Level Security forzada** (`FORCE ROW LEVEL SECURITY`) en las 15 tablas con `tenant_id`.
  - Las consultas de la aplicación se ejecutan como el rol restringido `shinovare_app`, con
    `set local role` y `app.tenant_id` por transacción (`withTenant`).
  - Si una consulta olvida el `WHERE tenant_id`, sigue sin ver ni modificar filas de otro negocio.
- **Claves foráneas compuestas** `(tenant_id, id)`. Las comprobaciones de clave foránea no pasan por
  RLS, así que esto impide que una fila de A apunte a una de B.
- **`audit_log` de solo inserción** para el rol de aplicación: no tiene permisos de UPDATE ni DELETE.
- **Cambio de espacio** (`/api/auth/switch`): solo hacia negocios donde el usuario tiene membresía.

Pruebas:

- `packages/core/test/tenant-isolation.test.ts`, 19 casos: leer, modificar, borrar, referenciar,
  publicar y exportar entre negocios. Incluye consultas sin filtro.
- `packages/database/test/migrations.test.ts`.
- E2E: `permissions.spec.ts` y `platform.spec.ts › selector de negocio`.

### Comercio y pagos — IMPLEMENTADO Y PROBADO (modo de prueba); cobro real PENDIENTE DE CREDENCIALES

- **El servidor calcula los precios.** El cliente solo envía cantidades e identificadores.
- **Pedidos idempotentes:** el navegador genera una clave (`idempotencyKey`) que viaja en el cuerpo.
  Repetir la misma solicitud devuelve el pedido original y no descuenta inventario dos veces. Las
  llamadas a Stripe también envían `Idempotency-Key`.
- Sin sobreventa. Con pedidos concurrentes por las últimas unidades, gana exactamente uno.
- **Ninguna tarjeta toca nuestros servidores.** El cobro ocurre en páginas alojadas por Stripe
  Checkout o Square Payment Links, y no se guarda ningún dato de tarjeta.
  - Esto reduce el alcance de PCI DSS, pero **no** constituye una declaración de cumplimiento.
- **Claves de producción rechazadas en el código**, no solo en la configuración:
  - Stripe acepta únicamente `sk_test_` y `rk_test_`.
  - Square solo funciona en `sandbox`.
  - Ver [INTEGRATIONS.md](INTEGRATIONS.md).
- **Webhooks:**
  - Firmas verificadas en tiempo constante.
    - Stripe: tolerancia de 300 s; acepta varias firmas `v1` para la rotación del secreto.
    - Square: HMAC sobre la URL más el cuerpo.
  - Cada evento se procesa exactamente una vez (`webhook_events`); los fallidos se pueden reintentar.
  - La conciliación nunca hace retroceder un pedido pagado y marca los montos que no coinciden.

### Entrada, salida y archivos — IMPLEMENTADO Y PROBADO

- **Validación con zod** en todos los servicios. Límite de tamaño del cuerpo JSON. Identificadores
  de negocio validados como UUID antes de llegar a SQL.
- **Imágenes subidas:**
  - El tipo se detecta por su contenido (bytes mágicos): JPEG, PNG, WebP y AVIF, hasta 4 MB.
  - Se rechazan SVG y cualquier otro formato. El nombre del archivo y el MIME que declara el cliente
    se ignoran.
  - Se sirven con `nosniff` y `Content-Security-Policy: default-src 'none'; … sandbox`.
- **Exportaciones CSV** protegidas contra inyección de fórmulas (`=`, `+`, `-`, `@`…).
- **JSON incrustado en `<script>`** escapado.
- **Secretos en reposo** (tokens OAuth de comerciantes): AES-256-GCM con datos asociados ligados al
  negocio. Un valor copiado a otra fila no se descifra.
  - La clave sale de `SHINOVARE_ENCRYPTION_KEY` (32 bytes en base64) y nunca sale del servidor.

### Cabeceras HTTP — IMPLEMENTADO Y PROBADO, con una limitación conocida

`apps/web/proxy.ts` aplica en cada documento y cada respuesta de API:

- **Content-Security-Policy:**
  - `default-src 'self'`
  - `object-src 'none'`
  - `frame-ancestors 'self'`
  - `base-uri 'self'`
  - `form-action 'self'`
  - `connect-src 'self'`
  - imágenes y fuentes del propio origen, más `data:` y `blob:`
  - `upgrade-insecure-requests` cuando la petición llega por HTTPS
- `X-Content-Type-Options: nosniff`
- `X-Frame-Options: SAMEORIGIN`
- `Cross-Origin-Opener-Policy: same-origin`
- `Referrer-Policy: strict-origin-when-cross-origin`
- `Permissions-Policy: camera=(self), microphone=(), geolocation=(), payment=(self), usb=(), interest-cohort=()`
- `Strict-Transport-Security: max-age=63072000; includeSubDomains` cuando la petición llega por
  HTTPS
- `X-Robots-Tag: noindex, nofollow` en los entornos de Vercel que no son de producción (los Preview
  tienen datos de demostración bajo un enlace público). Verificado a mano en el Preview; ninguna
  prueba automática lo cubre

**Limitación conocida: `'unsafe-inline'` en `script-src` y `style-src`.**

- Next.js inserta scripts de arranque en línea, y la portada usa un script mínimo que decide si
  mostrar la intro antes de pintar.
- Una CSP basada en *nonce* obliga a renderizar cada página dinámicamente y renunciar al HTML
  estático. Hoy se prioriza el rendimiento medido ([PERFORMANCE.md](PERFORMANCE.md)).
- Mitigación actual:
  - Solo hay cuatro `dangerouslySetInnerHTML`, todos con contenido propio y fijo: el script previo al
    pintado, la decisión de la intro, y el JSON-LD con `<` escapado.
  - React escapa todo lo demás.
  - No se carga ningún script de terceros. En los Preview, Vercel inyecta su barra de herramientas
    (`vercel.live`); la CSP la bloquea, así que está desactivada en el proyecto
    (`enablePreviewFeedback: false`) en lugar de abrir la CSP a otro origen.
- Plan: CSP con *nonce* para las rutas dinámicas de Control (las que tienen datos de clientes), y
  hashes para el script de la intro. Estado: PLANIFICADO.

### Límites de frecuencia — IMPLEMENTADO Y PROBADO, con una limitación conocida

| Acción | Límite | Clave |
|---|---|---|
| Inicio de sesión | 10 cada 10 min | IP y cuenta |
| Formulario de contacto | 5 por hora | IP |
| Pedidos de la tienda | 20 por hora | IP |
| Diseños guardados | 40 por hora | IP |
| Subida de imágenes | 60 por hora | negocio |
| Sonda de aislamiento | 30 cada 10 min | IP |

**Limitación:** los contadores viven en la memoria de cada proceso (`RateLimiter` con desalojo LRU).
Con varias instancias o funciones *serverless*, cada una tiene su propia cuenta, y un reinicio la
pone a cero.

- Para producción hace falta un almacén compartido que implemente `RateLimitStore`: Redis/Upstash, o
  una tabla en Postgres.
- La interfaz ya existe (`packages/security/src/rate-limit.ts`).
- Estado del almacén compartido: PENDIENTE DE CREDENCIALES. Contratarlo implica un gasto; ver
  [BUSINESS-MODEL.md](BUSINESS-MODEL.md#4-estimación-de-costos-de-operación).

### Inteligencia artificial — motor de políticas IMPLEMENTADO Y PROBADO; funciones de IA PENDIENTES DE CREDENCIALES

No hay ningún modelo conectado: la pasarela se declara desactivada y se niega a ejecutar. La política
ya está probada:

- los borradores de texto se ejecutan solos;
- los cambios de precio, inventario, reembolsos y operaciones masivas requieren confirmación humana;
- sin el permiso del rol, la acción se deniega;
- hay presupuestos de uso por negocio.

## Riesgos residuales y trabajo pendiente

| Riesgo | Estado | Siguiente paso |
|---|---|---|
| CSP con `'unsafe-inline'` | Limitación documentada | CSP con *nonce* en Control (PLANIFICADO) |
| Límites de frecuencia en memoria | Limitación documentada | Almacén compartido (PENDIENTE DE CREDENCIALES) |
| Sin MFA ni restablecimiento de contraseña por correo | PLANIFICADO | TOTP/WebAuthn; enlace de un solo uso por correo (requiere Resend) |
| Imágenes guardadas en la base de datos | Funciona con límites (4 MB) | Almacenamiento de objetos S3/R2/Supabase Storage (PENDIENTE DE CREDENCIALES) |
| Contraseña de la demo pública | Intencional | Solo existe con la base de datos efímera o `SHINOVARE_DEMO=1`; en producción se define `DATABASE_URL` y se crean usuarios reales |
| Preview público con la demo sobre PostgreSQL ([DEPLOYMENT.md](DEPLOYMENT.md)) | Aceptado por el propietario | Cualquiera con el enlace puede entrar con la contraseña pública y cambiar los datos ficticios. No contiene datos reales ni claves de pago |
| Dependencias | `npm audit --omit=dev`: 0 vulnerabilidades conocidas (2026-12-13) | Repetir en cada versión (`npm run audit:deps`) |
| Auditoría externa | No realizada | Necesaria antes de cualquier declaración de cumplimiento |
| Skills de Claude Code de terceros ([SKILLS.md](SKILLS.md)) | Revisadas; copias sin modificar fijadas en un commit; telemetría y *hook* de Impeccable desactivados; excluidas las de despliegue y tokens | El motor de Impeccable es un binario descargado de GitHub, verificado con SHA-256 pero no auditado: revisar cada actualización con `npm run skills:verify` y el diff de origen |
| Skills personales ([claude-skills/README.md](../claude-skills/README.md)) | Revisadas; copias oficiales sin modificar fijadas en un commit; el instalador comprueba cada archivo con SHA-256 antes y después de copiar y no ejecuta ninguna Skill. Las de despliegue, tokens y métricas de Vercel, y el resto de las de los tres repositorios, se instalaron con autorización del propietario (2026-12-14) y con reglas de uso en `CLAUDE.md` y en `shinovare-design-engine` | `vercel-cli-with-tokens` trae pasos que imprimen el token y `deploy-to-vercel` un despliegue público sin cuenta: las reglas los prohíben, pero fuera de este repositorio dependen de que el director esté activo. Los scripts de `vercel-optimize` no se auditaron línea a línea. `web-artifacts-builder` y `slack-gif-creator` instalan paquetes al usarse y las evaluaciones de `mcp-builder` usan una clave de pago de la API de Anthropic: solo con autorización. `web-design-guidelines` y `writing-guidelines` descargan sus reglas sin fijarlas en un commit. Las propias no tienen licencia declarada y este repositorio es público |

## Hallazgos en otros repositorios (solo lectura, sin cambios)

La auditoría encontró riesgos en **GrandHustlesApp**. No se modificó, porque cambiarlo afecta a otro
proyecto y requiere autorización. El detalle está en [AUDIT.md](AUDIT.md). Resumen:

1. **Mensaje de pago falso.** La tienda muestra «¡Pago procesado con éxito en Stripe!» después de
   crear un método de pago. No se cobra nada ni se registra ningún pedido.
2. **Claves de administración escritas en el código.** Un `server.js` ya eliminado aceptaba tres
   claves fijas además de `ADMIN_API_KEY`. Siguen en el historial de Git.
   - Recomendación: rotar las claves y confirmar que ningún despliegue ejecuta ese servidor.
   - Reescribir el historial es irreversible y requiere autorización.
3. **Clave publicable de Stripe en modo producción** (`pk_live_…`) dentro del HTML. Una clave
   publicable puede ser pública por diseño. El riesgo real es el punto 1: la página aparenta cobrar.
4. **Controles solo en el navegador.** Un «código VIP» comparado en JavaScript, y un «panel admin»
   (Ctrl+Shift+A) que no verifica nada.

Los valores secretos no se reproducen en este documento.
