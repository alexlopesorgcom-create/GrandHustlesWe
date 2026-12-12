# Modelo de negocio, simulador de rentabilidad y estimación de costos

Fecha: 2026-12-12.

Todo lo que sigue son **supuestos de trabajo**, no datos de clientes reales: SHINOVARE aún no
tiene clientes registrados en este sistema. Cada supuesto se puede editar en el simulador interno
(Control → Simulador, solo para el equipo SHINOVARE).

## 1. Planes

Precios orientativos de la directiva. Cada plan tiene límites explícitos: **ningún plan ofrece
servicios ilimitados**. Fuente: `packages/core/src/business/plans.ts`.

| Plan | Precio mensual | Soporte | Cambios | Productos | Sucursales | Almacenamiento | Integraciones |
|---|---|---|---|---|---|---|---|
| Starter | $25 | 1 h | 2 | 25 | 1 | 1 GB | 0 |
| Business | $59–99 | 3 h | 6 | 250 | 2 | 5 GB | 1 |
| Professional | $149–249 | 6 h | 12 | 2 000 | 5 | 20 GB | 3 |
| Intelligence | Cotización | por contrato | por contrato | por contrato | por contrato | por contrato | por contrato |

«Por contrato» no significa ilimitado: cada cotización de Intelligence fija sus límites y su costo.

### Starter con «desarrollo obsequiado»: criterios propuestos

Es una **propuesta** que el negocio debe validar. Se muestra como propuesta en el estimador, nunca
como compromiso público (`STARTER_ELIGIBILITY_PROPOSAL`):

- permanencia mínima de 12 meses;
- 1 página y hasta 25 productos;
- solo los módulos «sitio web» y «QR/NFC».

## 2. Servicios adicionales y estimador

El estimador público (sección BUSINESS del sitio) y el generador de propuestas (Control →
Prospectos) usan la misma función, `estimateProject`. Rangos de horas por módulo:

| Módulo | Horas |
|---|---|
| Sitio web corporativo | 20–40 |
| Tienda / pedidos en línea | 40–80 |
| Reservaciones y agenda | 40–70 |
| Panel administrativo (Control) | 30–60 |
| Configurador 3D de producto | 80–200 |
| App iOS + Android | 160–400 |
| Pagos en línea (Stripe / Square) | 14–30 |
| Sincronización con punto de venta | 24–60 |
| Asistente o automatización con IA | 40–120 |
| Identidad visual | 20–50 |
| QR / NFC | 6–16 |
| Migración | 12–40 |

Supuestos (`ESTIMATOR_ASSUMPTIONS`):

- tarifa de $45/h;
- capacidad de 30 h por semana;
- segundo idioma ×1.15;
- 8 h por sucursal adicional;
- 20 h para catálogos grandes;
- urgencia ×1.25.

El resultado es un **rango**, no un precio cerrado.

## 3. Simulador de rentabilidad

Es un modelo de valor esperado: admite clientes fraccionarios. Proyecta 24 meses y separa los
ingresos recurrentes, el costo por cliente, la adquisición y los costos fijos. Código:
`packages/core/src/business/simulator.ts`, con pruebas en
`packages/core/test/editor-and-business.test.ts`.

### Supuestos por defecto

Globales:

- retención: pérdida (*churn*) del 3 % mensual;
- comisión de cobro: 2.9 % + $0.30;
- soporte: $25/h;
- desarrollo: $30/h (costo interno);
- costos fijos: $450/mes. Es un supuesto conservador: además de la infraestructura, cubre
  herramientas, dominio y contabilidad. Ver la sección 4.

Por plan:

| Plan | Precio | Altas/mes | Instalación | Horas de alta | Alojamiento | Almacenamiento | APIs | Soporte | CAC |
|---|---|---|---|---|---|---|---|---|---|
| Starter | $25 | 3 | $0 | 10 | $1.50 | $0.10 | $0.20 | 0.4 h | $40 |
| Business | $79 | 2 | $600 | 24 | $3.00 | $0.30 | $1.50 | 1.2 h | $120 |
| Professional | $199 | 0.5 | $1 500 | 60 | $6.00 | $1.00 | $5.00 | 2.5 h | $250 |
| Intelligence | $450 | 0.1 | $6 000 | 180 | $20.00 | $3.00 | $40.00 | 5 h | $600 |

### Resultado con los supuestos por defecto

Calculado el 2026-12-12 ejecutando `simulate(DEFAULT_SIMULATOR_INPUT)`:

| Indicador | Valor |
|---|---|
| Equilibrio operativo (mes con resultado neto ≥ 0) | mes 14 |
| Equilibrio acumulado en 24 meses | **no se alcanza** |
| Peor saldo acumulado | −$12 430 (mes 13) |
| Mes 24 | neto +$1 298; acumulado −$4 262 |
| Clientes al mes 24 | 96.8 |
| MRR / ARR al mes 24 | $6 525 / $78 306 |
| Margen bruto al mes 24 | 54.0 % |

Economía por cliente:

| Plan | Contribución/mes | Margen | Adquisición* | Recuperación | LTV | LTV/CAC | Aviso |
|---|---|---|---|---|---|---|---|
| Starter | $12.17 | 48.7 % | $340 | 27.9 meses | $406 | 1.19 | Recuperar la adquisición tarda 27.9 meses (> 18) |
| Business | $41.61 | 52.7 % | $240 | 5.8 meses | $1 387 | 5.78 | — |
| Professional | $118.43 | 59.5 % | $550 | 4.6 meses | $3 948 | 7.18 | — |
| Intelligence | $248.65 | 55.3 % | $0 | inmediata | $8 288 | — | La instalación cubre la adquisición |

\* La adquisición es el CAC más las horas de alta que la cuota de instalación no cubre.

### Sensibilidad

Cada fila cambia un solo supuesto respecto de la base:

| Escenario | Equilibrio operativo | Equilibrio acumulado | Peor acumulado | Acumulado al mes 24 | MRR al mes 24 | Recuperación Starter |
|---|---|---|---|---|---|---|
| Base | mes 14 | — | −$12 430 | −$4 262 | $6 525 | 27.9 meses |
| Churn del 5 %/mes | mes 16 | — | −$13 798 | −$10 402 | $5 345 | 27.9 meses |
| Cobro con Stripe Billing (3.6 % + $0.30) | mes 14 | — | −$12 644 | −$4 899 | $6 525 | 28.3 meses |
| Starter acotado: 6 h de alta en lugar de 10 | mes 11 | mes 22 | −$8 391 | +$4 378 | $6 525 | 18.1 meses |
| Costos fijos de $150/mes | mes 11 | mes 23 | −$8 991 | +$2 938 | $6 525 | 27.9 meses |
| Captación a la mitad (Starter 1.5, Business 1) | mes 13 | — | −$7 619 | −$696 | $4 512 | 27.9 meses |

### Lectura

1. **Starter, con el desarrollo obsequiado, es el plan que consume caja.** Diez horas de alta sin
   cobrar, más $40 de CAC, tardan 28 meses en recuperarse con $12 de contribución mensual.
   - Acotar el alta a unas 6 horas (plantilla del sistema SIGNATURE, una página) la deja en unos
     18 meses, y el negocio alcanza el equilibrio acumulado en el mes 22.
   - La permanencia mínima de 12 meses de la propuesta es necesaria, pero no suficiente.
2. **Business y Professional sostienen el modelo**, con LTV/CAC de 5.8 y 7.2 y recuperación en
   menos de 6 meses.
3. Crecer más rápido en Starter empeora la caja a corto plazo: cada alta cuesta $340. Por eso el
   escenario de captación a la mitad termina el mes 24 con menos pérdida acumulada.
4. La retención es la variable más sensible: pasar del 3 % al 5 % de pérdida mensual añade unos
   $6 000 de pérdida acumulada en 24 meses.

Estas conclusiones dependen de supuestos que hay que sustituir por datos reales en cuanto existan
clientes.

## 4. Estimación de costos de operación

Precios públicos consultados el **2026-12-12**, en dólares estadounidenses y sin impuestos. Pueden
cambiar: hay que confirmarlos en la página oficial antes de contratar.

**Contratar cualquiera de estos servicios es un gasto que requiere autorización.** Ninguno se ha
contratado ni activado.

### Plataforma (costos de SHINOVARE)

| Servicio | Para qué | Precio público | Estimación al lanzar |
|---|---|---|---|
| Vercel Pro | Alojamiento de `apps/web` | $20 por usuario al mes, con $20 de crédito de uso | $20/mes (1 usuario) más el uso que supere el crédito |
| Supabase Pro | PostgreSQL gestionado (`DATABASE_URL`) | $25/mes con $10 de crédito de cómputo (una instancia Micro) | $25/mes |
| Resend | Avisos por correo | Gratis hasta 3 000 correos/mes (100 al día); Pro $20/mes con 50 000 | $0 al inicio; $20/mes al crecer |
| Upstash Redis | Límites de frecuencia compartidos | Pago por uso: $0.20 por 100 000 comandos; 500 000 comandos/mes gratis | $0–5/mes |
| Dominio | Nombre propio | Según el registrador | No verificado |

Infraestructura al lanzar: **unos $45–70 al mes** más el uso variable. Los $450/mes del simulador
incluyen además herramientas, contabilidad y margen de seguridad.

### Cobros

**Cada comerciante usa su propia cuenta y paga sus propias comisiones.** Sus ingresos quedan
separados de los de SHINOVARE.

| Proveedor | Tarifa pública en EE. UU. |
|---|---|
| Stripe (tarjetas en línea) | 2.9 % + $0.30 por cobro; las suscripciones con Stripe Billing añaden un porcentaje adicional |
| Square (pagos en línea y facturas) | 3.3 % + $0.30 en el plan gratuito; 2.9 % + $0.30 en Plus/Premium y por la API de pagos en línea |

### Aplicaciones móviles (fase 8; PLANIFICADO)

| Concepto | Precio público |
|---|---|
| Apple Developer Program | $99 al año |
| Google Play Console | $25 una sola vez |

### Fuentes (consultadas el 2026-12-12)

- [Vercel — Pro plan](https://vercel.com/docs/plans/pro-plan) y [precios](https://vercel.com/pricing)
- [Supabase — precios](https://supabase.com/pricing) y [preguntas de facturación](https://supabase.com/docs/guides/platform/billing-faq)
- [Resend — precios](https://resend.com/pricing)
- [Upstash Redis — precios](https://upstash.com/pricing/redis)
- [Stripe — precios en EE. UU.](https://stripe.com/us/pricing)
- [Square — comisiones (centro de ayuda)](https://squareup.com/help/us/en/article/5068-fees-and-pricing)
- [Apple — inscripción al programa de desarrolladores](https://developer.apple.com/support/enrollment/)
- Google Play: tarifa de registro de $25 según varias guías; hay que confirmarla en la consola de Google Play antes de pagar.
