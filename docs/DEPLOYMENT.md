# Despliegue de Preview en Vercel

Fecha: 2026-12-13 · Rama: `claude/shinovare-project-genesis-ulsneq` · Código desplegado: `6828571`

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

## Producción: ningún despliegue

- Vercel obliga a que el primer despliegue de un proyecto nuevo sea de producción.
- El propietario autorizó, de forma expresa y excepcional, **uno solo**, con estas condiciones:
  `--prod --skip-domain`, sin dominios, sin datos ni credenciales de producción y con el despliegue
  protegido.
- Se hizo así, con la protección de Vercel activada. **Falló en la compilación**: Vercel instala
  solo el espacio de trabajo `apps/web`, y TypeScript estaba declarado únicamente en la raíz. Se
  corrigió en `6b57fe5`.
- Ese despliegue (`dpl_3jBXncMKH6uVa3WDwHNDVrxMHh66`) **se eliminó**. El proyecto no tiene ningún
  despliegue de producción.
- El dominio automático `shinovare-genesis.vercel.app` existe en el proyecto, pero no apunta a
  ningún despliegue.
- **No hay autorización para otros despliegues de producción.**

## Despliegues de Preview

| Despliegue | Código | Estado |
|---|---|---|
| `dpl_8iXu91LKTuV3B5NzRMGfkG8dMMAD` | `6828571` | **Actual**: el alias apunta aquí |
| `dpl_HX7fMqy3CuL2MaKKUXS2YAfwUJPi` | `e9bdf02` | Anterior. Sigue en su propia URL, con la misma base de datos |
| `dpl_7sDvcNgTLNkA6bSvA6LqFhChV4pn` | `6b57fe5` | Primer Preview. Sigue en su propia URL; carga la barra de Vercel que la CSP bloquea |

Los dos anteriores no se eliminaron: eliminarlos es irreversible y se deja a decisión del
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

## Verificación del Preview actual (2026-12-13)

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
