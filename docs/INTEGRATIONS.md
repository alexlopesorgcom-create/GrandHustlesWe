# SHINOVARE CONNECT — integraciones

**Regla:** cada integración muestra su estado real. Un servicio **solo** aparece como «Conectado y
verificado» cuando un comerciante completó la autorización y la conexión se comprobó. Tener
variables de entorno definidas nunca cuenta como «conectado». Todo funciona **exclusivamente en
entornos de prueba**.

Estado visible en Control → Integraciones, que usa el registro
`packages/integrations/src/registry.ts`.

## Estado actual

| Integración | Código y pruebas | Conexión real | Variables |
|---|---|---|---|
| **Stripe** (Checkout, webhooks, reembolsos, conciliación) | IMPLEMENTADO Y PROBADO | **PENDIENTE DE CREDENCIALES** (claves de prueba) | `STRIPE_SECRET_KEY` (`sk_test_…`), `STRIPE_WEBHOOK_SECRET` |
| **Square** (OAuth por comerciante, Payment Links, webhooks) | IMPLEMENTADO Y PROBADO (adaptador) | **PENDIENTE DE CREDENCIALES** (aplicación *sandbox*). El flujo de conexión desde Control está EN DESARROLLO: falta la ruta de retorno de OAuth | `SQUARE_APPLICATION_ID`, `SQUARE_APPLICATION_SECRET`, `SQUARE_WEBHOOK_SIGNATURE_KEY`, `SQUARE_WEBHOOK_URL` |
| **Resend** (aviso de nuevas solicitudes) | IMPLEMENTADO Y PROBADO | **PENDIENTE DE CREDENCIALES** | `RESEND_API_KEY`, `SHINOVARE_LEADS_EMAIL`, `SHINOVARE_EMAIL_FROM` (opcional) |
| **PostgreSQL / Supabase** | IMPLEMENTADO Y PROBADO (con PGlite) | PENDIENTE DE CREDENCIALES | `DATABASE_URL` |
| **Almacenamiento de objetos** (S3/R2/Supabase Storage) | PLANIFICADO; hoy las imágenes van a la base de datos | PENDIENTE DE CREDENCIALES | — |
| **Proveedor de IA** | Guardas IMPLEMENTADAS Y PROBADAS; pasarela desactivada | PENDIENTE DE CREDENCIALES | — |
| Google Business Profile, Shopify, WhatsApp Business | En evaluación | — | — |
| Google Maps, Google Analytics | PLANIFICADO | — | — |
| Instagram, Firebase, logística, impuestos | Evaluadas en la directiva; sin trabajo iniciado | — | — |

## Qué ocurre hoy sin credenciales

Esto es lo que ve el cliente:

- **Tienda (Atelier Flora):**
  - el pedido se registra, con precios calculados en el servidor, inventario reservado y
    comprobante;
  - la respuesta dice exactamente: «El pago en línea no está activado: Stripe y Square están
    pendientes de credenciales de prueba»;
  - **no se cobra nada y no se finge un cobro.**
- **Formulario de contacto:**
  - la solicitud se guarda y aparece en Control → Prospectos;
  - el mensaje distingue tres casos: aviso por correo enviado, no configurado, o fallido.
- **Webhooks:** sin secreto configurado responden `403`, y no procesan nada.

## Stripe (modo de prueba)

**Claves:** `assertStripeTestKey` acepta solo `sk_test_` o `rk_test_`. Una clave `live` lanza
`LiveKeyRefusedError`, y el registro la muestra como «Bloqueado: clave de producción detectada».

**Checkout:**

- `createCheckoutSession` crea una sesión alojada por Stripe con el total que calculó el servidor.
- Lleva `metadata` (pedido y negocio) también en el `PaymentIntent`, y una `Idempotency-Key` por
  pedido.
- Admite la cabecera `Stripe-Account` para Connect.

**Webhook** (`/api/webhooks/stripe`):

1. Verifica la firma sobre el cuerpo crudo: tolerancia de 300 s, varias firmas `v1` para la
   rotación, comparación en tiempo constante.
2. Registra el evento una sola vez (`webhook_events`). Los duplicados se reconocen sin volver a
   procesarse.
3. Aplica la máquina de estados monótona:
   - un pedido pagado nunca retrocede;
   - si el monto o la moneda no coinciden, el pedido queda en `amount_mismatch`;
   - los reembolsos tardíos se respetan.
4. Si algo falla, el evento queda como `failed` y se puede reintentar.

**Eventos que entiende:**

- `checkout.session.completed` y `async_payment_succeeded`;
- `async_payment_failed` y `expired`;
- `charge.refunded`.

**Planificado:** Connect (cuentas propias de cada comerciante), suscripciones y facturación.
Requiere autorización.

## Square (*sandbox*)

- `squareBaseUrl` solo devuelve `connect.squareupsandbox.com`. Con `production` lanza
  `LiveKeyRefusedError`.
- **OAuth por comerciante.** Existen y están probadas:
  - la URL de autorización, con `state` y una lista explícita de alcances (`SQUARE_SCOPES`);
  - el intercambio del código.
  - Los tokens se cifrarán con AES-256-GCM ligado al negocio (`SHINOVARE_ENCRYPTION_KEY`).
- **Payment Links** con `idempotency_key` por pedido.
- **Webhook** (`/api/webhooks/square`):
  - HMAC-SHA256 sobre la URL de notificación más el cuerpo;
  - registro único del evento;
  - asocia un comerciante de Square a un negocio de SHINOVARE solo con su conexión OAuth. Hasta
    entonces, los eventos verificados se guardan y se reconocen.
- **Planificado:** Orders, Catalog, Inventory, Locations y Bookings, y la sincronización con el
  punto de venta.

## Cómo activar el modo de prueba

**Requiere autorización:** uso de credenciales, aunque sean de prueba.

1. **Stripe:**
   - crear una cuenta (o usar una existente) en **modo de prueba**;
   - copiar la clave secreta `sk_test_…`;
   - crear un *endpoint* de webhook hacia `https://<dominio>/api/webhooks/stripe`;
   - copiar su `whsec_…`.
2. **Square:**
   - crear una aplicación en el panel de desarrolladores;
   - usar las credenciales de *sandbox*;
   - registrar el webhook con la URL exacta que se pondrá en `SQUARE_WEBHOOK_URL`.
3. **Resend:**
   - crear una clave de API;
   - verificar el dominio del remitente (`SHINOVARE_EMAIL_FROM`);
   - definir `SHINOVARE_LEADS_EMAIL`.
4. Definir las variables en el entorno del servidor, **nunca** en el código ni en variables
   `NEXT_PUBLIC_*`.

Comprobar el resultado en Control → Integraciones:

- el estado pasa a «Credenciales de prueba configuradas (sin verificar)»;
- «Conectado y verificado» solo aparece tras una conexión real comprobada.

**Activar pagos reales** requiere cambiar el código (`assertStripeTestKey`, `squareBaseUrl`) **y**
una autorización explícita (sección 21 de la directiva). No forma parte de este trabajo.

## Separación de ingresos

Cada comerciante cobra en **su propia cuenta**: Stripe Connect o el OAuth de Square. Los ingresos
de los comercios nunca pasan por la cuenta de SHINOVARE. Las comisiones de cada proveedor están en
[BUSINESS-MODEL.md](BUSINESS-MODEL.md#cobros).
