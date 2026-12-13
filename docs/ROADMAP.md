# Hoja de ruta — 10 fases

Cada fase debe producir resultados utilizables y verificables antes de avanzar (sección 19 de la
directiva). Los estados usan el vocabulario de [STATUS.md](STATUS.md).

| Fase | Contenido | Estado al 2026-12-12 |
|---|---|---|
| 1 · Auditoría | Código, despliegues, dependencias, referencias, funciones y límites | Hecha con lo accesible ([AUDIT.md](AUDIT.md)). **Bloqueos**: Vercel, código anterior, videos |
| 2 · Signature | Sistema de diseño y motor de movimiento | IMPLEMENTADO Y PROBADO |
| 3 · Genesis | Página principal cinematográfica (8 escenas, ES/EN) | IMPLEMENTADO Y PROBADO. El 3D en GPU reales está PENDIENTE DE PRUEBAS |
| 4 · Experiences | Atelier Flora como insignia; después Automotive, Luxury, Beverage | Atelier Flora IMPLEMENTADO Y PROBADO. El resto PLANIFICADO |
| 5 · Core | Base de datos, autenticación, autorización, separación entre negocios | IMPLEMENTADO Y PROBADO. Reservaciones y facturación PLANIFICADAS |
| 6 · Control | Administración conectada a almacenamiento, catálogo, inventario y operación | IMPLEMENTADO Y PROBADO. Categorías EN DESARROLLO; invitaciones y envíos PLANIFICADOS |
| 7 · Connect | Square *sandbox*, Stripe de prueba y otras integraciones | Adaptadores IMPLEMENTADOS Y PROBADOS; conexión real PENDIENTE DE CREDENCIALES |
| 8 · Mobile | Apps conectadas a los servicios centrales | PLANIFICADO ([MOBILE.md](MOBILE.md)) |
| 9 · Growth | Captación, propuestas, portafolio, seguimiento | CRM, propuestas, estimador, portafolio y video 9:16 IMPLEMENTADOS Y PROBADOS. Encuestas y referidos PLANIFICADOS |
| 10 · Production | Pruebas integrales, auditorías, costos, documentación, preparación | EN DESARROLLO: pruebas, documentación y costos hechos. Falta despliegue autorizado, base de datos persistente, almacén compartido y auditoría externa |

## Próximos pasos, en orden

Priorizados por valor y dependencias. Cada uno indica si requiere autorización.

1. ~~**Publicar la rama** en GitHub~~: hecho el 2026-12-13.
2. **GrandHustlesApp**: retirar la confirmación de pago falsa y rotar claves. *Requiere
   autorización.*
3. **Entorno de prueba desplegado**: el Preview en Vercel con Neon PostgreSQL ya existe
   ([DEPLOYMENT.md](DEPLOYMENT.md)). Falta `SHINOVARE_ENCRYPTION_KEY` (cuando se conecte OAuth) y
   un almacén compartido para los límites de frecuencia (Upstash). *Requiere autorización: gasto.*
4. **Claves de prueba de Stripe y Square**:
   - cobro de prueba de extremo a extremo con webhooks reales;
   - ruta de retorno de OAuth de Square;
   - prueba E2E contra el *sandbox*.
   *Requiere autorización: credenciales.*
5. **Control:**
   - categorías;
   - invitación de empleados por correo;
   - editar y archivar sucursales;
   - Control en inglés.
6. **Seguridad:**
   - CSP con *nonce* en Control;
   - MFA (TOTP o WebAuthn);
   - restablecimiento de contraseña.
7. **Medición en dispositivos reales:** iPhone y Android de gama media, Safari y Firefox; después,
   datos de campo una vez desplegado.
8. **Segunda experiencia: Luxury** (vista explosionada con el motor de geometría ya probado), con
   un flujo GLB, KTX2 y LOD.
9. **Móvil**: cliente HTTP tipado, autenticación por *tokens* y app de personal con Expo.
10. **Growth:** encuestas, referidos, SEO local por negocio y materiales para redes generados desde
    el producto.
