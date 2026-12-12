# Arquitectura

## Visión general

Es un monorepo con *npm workspaces*: una aplicación web y siete paquetes con responsabilidades
separadas. Los paquetes publican código TypeScript fuente, que Next.js transpila
(`transpilePackages`), de modo que no hay pasos de compilación intermedios.

```mermaid
flowchart LR
  subgraph apps
    web["apps/web<br/>Next.js 16 · React 19"]
  end
  subgraph packages
    ds["design-system<br/>tokens · CSS · React"]
    me["motion-engine<br/>curvas · resortes · tiers"]
    te["three-engine<br/>escena WebGL"]
    core["core<br/>servicios · permisos · negocio"]
    db["database<br/>migraciones · RLS · PGlite/pg"]
    sec["security<br/>contraseñas · cifrado · CSP"]
    int["integrations<br/>Stripe · Square · Resend"]
  end
  web --> ds & me & te & core & int & sec
  te --> me & ds
  core --> db & sec
  int --> sec
```

| Paquete | Responsabilidad | Dependencias externas |
|---|---|---|
| `apps/web` | Sitio corporativo (ES/EN), Experience Lab, Atelier Flora, guía SIGNATURE, SHINOVARE Control y API HTTP | next 16.5.1, react 19.3.1, three 0.187, zod 4, uqr |
| `packages/design-system` | SHINOVARE SIGNATURE: tokens (fuente única, de la que se genera el CSS), temas, materiales, componentes React accesibles, isotipo | react (*peer*) |
| `packages/motion-engine` | Curvas, resortes con paso fijo, *ticker* único, progreso de *scroll*, decisión de calidad por dispositivo, geometría para *morphing* y vistas explosionadas | react (*peer*) |
| `packages/three-engine` | Escenario WebGL con niveles de calidad, entorno de estudio procedimental, materiales PBR, isotipo extruido, partículas | three |
| `packages/core` | Servicios de dominio: autenticación, catálogo, pedidos, pagos, páginas, medios, reportes, auditoría, prospectos, planes, simulador, estimador, guardas de IA | zod |
| `packages/database` | Migraciones solo de adición, RLS, `withTenant`, adaptadores PGlite (demo) y `pg` (producción) | @electric-sql/pglite, pg |
| `packages/security` | scrypt, AES-256-GCM, tokens, límites de frecuencia, validación de archivos, codificación de salida, CSP | ninguna (solo `node:crypto`) |
| `packages/integrations` | Adaptadores de Stripe y Square (solo prueba), correo con Resend, registro de proveedores con su estado real | ninguna (usa `fetch`) |

La directiva sugería separar `apps/control` y `apps/experience-lab`. Por ahora son rutas de
`apps/web`: comparten sesión, cabeceras y despliegue, y separarlas no aportaría nada hasta que
tengan ciclos de publicación distintos (ver [DECISIONS.md](DECISIONS.md#d-03)). `apps/mobile` está
PLANIFICADO ([MOBILE.md](MOBILE.md)).

## Modos de ejecución

`apps/web/lib/server/runtime.ts` crea un único *runtime* por proceso:

| Condición | Base de datos | Datos | Contraseña |
|---|---|---|---|
| Sin `DATABASE_URL` | PGlite en memoria, o en disco con `PGLITE_DATA_DIR` | Se siembra la demo: Atelier Flora, Bodega Norte y el espacio SHINOVARE | Pública, `demo-shinovare-2026`, visible en el acceso a Control |
| Con `DATABASE_URL` | PostgreSQL ≥ 15 (`pg`) | Ninguno de ejemplo; se exige el espacio de plataforma | La definen los usuarios reales |
| Con `DATABASE_URL` y `SHINOVARE_DEMO=1` | PostgreSQL | Demo sembrada | `SHINOVARE_DEMO_PASSWORD` o la pública |

La base de datos en memoria **se reinicia con cada proceso**. Sirve para demostraciones; no es un
almacenamiento empresarial. Nada de lo que debe persistir usa `localStorage`. El navegador solo
guarda preferencias de interfaz, como el movimiento reducido.

## Flujo de una petición

```
navegador
  → proxy.ts       cabeceras de seguridad (CSP, HSTS…), x-shv-path
  → ruta / API     apps/web/app/**
      · route()        mismo origen, JSON acotado, errores tipados → HTTP
      · control()      API de Control: sesión, CSRF y permiso
      · requireControl()  páginas de Control: sesión y permiso
      · limit()        límite de frecuencia
  → servicio       packages/core/src/services/*  (zod, requirePermission, auditoría)
  → withTenant()   transacción · SET LOCAL ROLE shinovare_app · app.tenant_id
  → PostgreSQL     RLS FORCE: solo filas del negocio actual
```

## Modelo de datos

**Tablas globales**: `tenants`, `users`, `memberships`, `sessions` y `webhook_events`. Solo las
usan los módulos de autenticación y sistema.

**Tablas por negocio** (15, todas con `tenant_id`, RLS forzada y política `tenant_isolation`):

| Área | Tablas |
|---|---|
| Configuración | `tenant_settings`, `branches`, `tenant_counters` |
| Catálogo | `categories`, `products`, `inventory_movements`, `media` |
| Ventas | `orders`, `order_items`, `saved_configurations` |
| Contenido | `pages`, `page_versions` |
| Operación | `integrations`, `audit_log`, `leads` |

Reglas:

- Las referencias internas usan claves compuestas `(tenant_id, id)`.
- Las migraciones (`packages/database/src/migrations.ts`) solo se añaden; nunca se editan.
- `audit_log` es de solo inserción para el rol de la aplicación.

## Rutas

| Ruta | Contenido |
|---|---|
| `/`, `/en` | Sitio corporativo: GENESIS (intro), IDENTITY, DIGITAL WORLD, SHOWCASE, EXPERIENCE LAB, BUSINESS, CONNECTION, EVOLUTION |
| `/lab`, `/en/lab` | Experience Lab: Atelier Flora disponible; el resto, con su estado |
| `/lab/flora`, `/lab/flora/pedido/[id]` | Tienda insignia y comprobante protegido por clave |
| `/signature`, `/en/signature` | Guía viva del sistema de diseño |
| `/control/login` | Acceso |
| `/control` | Resumen |
| `/control/pedidos`, `/productos`, `/editor`, `/reportes`, `/integraciones`, `/equipo`, `/ajustes`, `/auditoria` | Operación del negocio |
| `/control/prospectos`, `/control/simulador` | Solo el equipo SHINOVARE |

API (`apps/web/app/api`):

| Grupo | Rutas |
|---|---|
| Sesión | `auth/login`, `auth/logout`, `auth/switch` |
| Control | `products` (precio, existencias, agotado), `orders` (estado), `pages` (borrador, publicar, versiones, restaurar), `media`, `settings`, `branches`, `team`, `leads`, `export/[entity]` |
| Tienda pública | `storefront/[tenant]/orders`, `storefront/[tenant]/configurations`, `media/[tenant]/[id]` |
| Contacto | `leads` |
| Webhooks | `webhooks/stripe`, `webhooks/square` |
| Sistema | `health`, `demo/isolation` (sonda de aislamiento en vivo) |

## Despliegue

**Estado: PLANIFICADO. Requiere autorización.**

- **Aplicación web:** cualquier alojamiento de Node 22 (Vercel recomendado) y `DATABASE_URL`
  apuntando a PostgreSQL.
- **Hace falta además:**
  - `SHINOVARE_ENCRYPTION_KEY` para los tokens OAuth;
  - un almacén compartido para los límites de frecuencia ([SECURITY.md](SECURITY.md));
  - credenciales de prueba de Stripe, Square o Resend, si se quieren esas integraciones
    ([INTEGRATIONS.md](INTEGRATIONS.md)).
- **Costos estimados:** [BUSINESS-MODEL.md](BUSINESS-MODEL.md#4-estimación-de-costos-de-operación).
