# SHINOVARE GROUP — Project Genesis

Monorepo de SHINOVARE: sitio corporativo bilingüe, sistema de diseño **SIGNATURE**, motor de
movimiento y 3D, la tienda insignia **Atelier Flora** y el centro de administración
multi-negocio **SHINOVARE Control**.

> **Estado:** prototipo funcional con pruebas automáticas (120 unitarias, 4 más contra PostgreSQL
> real y 77 de extremo a extremo). Los pagos y los correos están **pendientes de credenciales**: no
> se cobra nada ni se finge cobrar. Detalle función por función en [docs/STATUS.md](docs/STATUS.md).
>
> **Demo en línea (Preview de Vercel, no producción):**
> <https://shinovare-genesis-preview-grand-hustles.vercel.app> · ver [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md).

## Arranque rápido

Requisitos: Node.js ≥ 22.12 y npm.

```bash
npm install
npm run build
npm start                 # http://localhost:3000
```

Para desarrollo con recarga en caliente: `npm run dev`.

**Sin `DATABASE_URL`, la aplicación usa PostgreSQL en memoria (PGlite)** con datos de demostración.
Todo se reinicia al detener el proceso. Para datos persistentes, define `DATABASE_URL` con un
PostgreSQL ≥ 15 ([docs/ARCHITECTURE.md](docs/ARCHITECTURE.md#modos-de-ejecución)).

## Qué ver

| Ruta | Contenido |
|---|---|
| `/` · `/en` | Sitio corporativo: ocho escenas. `?intro=1` fuerza la intro y `?quality=high` el 3D |
| `/lab/flora` | Atelier Flora: compón un ramo, guárdalo, haz un pedido de prueba |
| `/signature` | Guía viva del sistema de diseño |
| `/lab` | Experience Lab, con el estado real de cada experiencia |
| `/control` | SHINOVARE Control (cuentas de demostración abajo) |

### Cuentas de demostración

Solo existen en la base de datos de demostración. La contraseña es pública y se muestra en la
pantalla de acceso: `demo-shinovare-2026`.

| Correo | Rol |
|---|---|
| `propietaria@flora.demo.test` | Propietaria de Atelier Flora: acceso completo al negocio |
| `personal@flora.demo.test` | Personal de Atelier Flora: pedidos e inventario, sin precios, editor ni ajustes |
| `equipo@shinovare.demo.test` | Equipo SHINOVARE: prospectos y simulador; administra Atelier Flora desde el selector «Negocio» |
| `propietario@bodega.demo.test` | Propietario de Bodega Norte: otro negocio, para comprobar el aislamiento |

## Scripts

| Comando | Qué hace |
|---|---|
| `npm run dev` | Servidor de desarrollo |
| `npm run build` · `npm start` | Compilación y servidor de producción |
| `npm run typecheck` | TypeScript estricto en todo el monorepo |
| `npm test` | Pruebas unitarias y de integración (Vitest) |
| `npm run test:e2e` | Pruebas de extremo a extremo (Playwright), en escritorio y teléfono |
| `npm run tokens` | Regenera `tokens.css` a partir de `tokens.ts` |
| `npm run record:vertical` | Graba la demostración vertical 9:16 (1080×1920) en `evidence/videos/` |
| `node scripts/capture-screenshots.mjs` | Capturas de escritorio y de teléfono en `evidence/screenshots/` |
| `node scripts/measure-performance.mjs` | Mide LCP, CLS, INP, TBT y FPS en `evidence/performance/` |
| `node scripts/audit-ui.mjs [url]` | Revisa cada página en escritorio y teléfono: palabras pegadas, imágenes rotas, textos recortados y errores de consola |
| `npm run audit:deps` | `npm audit` de las dependencias de producción |
| `npm run skills:verify` | Comprueba las Skills de `.claude/skills/` y las personales de `claude-skills/skills/` frente a sus locks ([SKILLS.md](docs/SKILLS.md)) |
| `bash claude-skills/install.sh` | Instala las Skills personales en `~/.claude/skills/` para todos los proyectos ([README](claude-skills/README.md)) |

## Variables de entorno

Ninguna es obligatoria para la demostración. **Nunca** se guardan en el repositorio ni se exponen
como `NEXT_PUBLIC_*`.

| Variable | Uso |
|---|---|
| `DATABASE_URL` | PostgreSQL persistente. Sin ella, PGlite en memoria con datos de demostración |
| `PGLITE_DATA_DIR` | Guarda PGlite en disco (solo desarrollo) |
| `SHINOVARE_DEMO` · `SHINOVARE_DEMO_PASSWORD` | Siembra la demo también sobre PostgreSQL y fija su contraseña |
| `SHINOVARE_SITE_URL` | URL pública, para los metadatos |
| `SHINOVARE_ALLOWED_ORIGINS` | Orígenes adicionales aceptados por la comprobación de mismo origen |
| `SHINOVARE_ENCRYPTION_KEY` | 32 bytes en base64 para cifrar los tokens OAuth de comerciantes (cuando se conecte OAuth) |
| `STRIPE_SECRET_KEY` · `STRIPE_WEBHOOK_SECRET` | Stripe en **modo de prueba**. Las claves `live` se rechazan |
| `SQUARE_APPLICATION_ID` · `SQUARE_APPLICATION_SECRET` · `SQUARE_WEBHOOK_SIGNATURE_KEY` · `SQUARE_WEBHOOK_URL` · `SQUARE_API_VERSION` | Square, solo *sandbox* |
| `RESEND_API_KEY` · `SHINOVARE_LEADS_EMAIL` · `SHINOVARE_EMAIL_FROM` | Aviso por correo de nuevas solicitudes |
| `SHINOVARE_INSECURE_COOKIES=1` | Solo para pruebas locales por HTTP. Nunca en un despliegue |
| `E2E_BASE_URL` · `E2E_VERCEL_BYPASS` | Ejecuta las pruebas E2E contra otro servidor; el segundo, para un Preview protegido |
| `SHINOVARE_TEST_PG_ADMIN_URL` | Activa las pruebas contra PostgreSQL real ([TESTING.md](docs/TESTING.md)) |

## Estructura

```
apps/web                 Next.js 16: sitio, Lab, Flora, guía, Control y API
packages/design-system   SHINOVARE SIGNATURE: tokens, CSS, componentes React
packages/motion-engine   curvas, resortes, scroll, niveles de calidad
packages/three-engine    escena WebGL: estudio, materiales, isotipo, partículas
packages/core            servicios de negocio, permisos, planes, simulador
packages/database        migraciones, RLS, PGlite y PostgreSQL
packages/security        contraseñas, cifrado, límites, CSP, archivos
packages/integrations    Stripe, Square, Resend, registro de estado
tests/e2e                Playwright (escritorio, Pixel 7, axe-core)
scripts                  tokens, capturas, video 9:16, rendimiento
evidence                 capturas y mediciones generadas por los scripts
docs                     documentación técnica
```

## Documentación

| Documento | Contenido |
|---|---|
| [STATUS.md](docs/STATUS.md) | Funciones reales, pendientes, bloqueos y autorizaciones solicitadas |
| [AUDIT.md](docs/AUDIT.md) | Auditoría del proyecto existente (fase 1) |
| [ARCHITECTURE.md](docs/ARCHITECTURE.md) | Paquetes, flujo de una petición, modelo de datos, rutas |
| [DECISIONS.md](docs/DECISIONS.md) | Decisiones técnicas y alternativas descartadas |
| [DESIGN-SYSTEM.md](docs/DESIGN-SYSTEM.md) | SHINOVARE SIGNATURE |
| [MOTION-ENGINE.md](docs/MOTION-ENGINE.md) | Movimiento, niveles de calidad y 3D |
| [SECURITY.md](docs/SECURITY.md) | Controles, límites conocidos y hallazgos |
| [INTEGRATIONS.md](docs/INTEGRATIONS.md) | Stripe, Square, Resend y estado real |
| [BUSINESS-MODEL.md](docs/BUSINESS-MODEL.md) | Planes, simulador de rentabilidad, estimación de costos |
| [PERFORMANCE.md](docs/PERFORMANCE.md) | Objetivos frente a mediciones |
| [TESTING.md](docs/TESTING.md) | Suites, cobertura y última ejecución |
| [DEPLOYMENT.md](docs/DEPLOYMENT.md) | Preview en Vercel: qué se creó, verificación y límites |
| [SKILLS.md](docs/SKILLS.md) | Skills de Claude Code: origen, licencias, revisión de seguridad y cómo activarlas |
| [claude-skills/README.md](claude-skills/README.md) | Skills personales para todos los proyectos: instalación, nube, licencias y pruebas |
| [MOBILE.md](docs/MOBILE.md) | Arquitectura móvil (planificada) |
| [REFERENCES.md](docs/REFERENCES.md) | Referencias visuales y originalidad |
| [ROADMAP.md](docs/ROADMAP.md) | Las 10 fases y los próximos pasos |
| [CHANGELOG.md](CHANGELOG.md) | Registro de cambios |

## Licencia

Pendiente de definir por SHINOVARE GROUP. Hasta entonces, consulta al propietario antes de
reutilizar el código o los recursos.
