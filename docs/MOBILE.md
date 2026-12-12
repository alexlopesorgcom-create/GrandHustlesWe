# Aplicaciones móviles — arquitectura

**Estado: PLANIFICADO.** No existe ninguna aplicación publicada en App Store ni en Google Play, y
este documento no afirma lo contrario. Lo que hay hoy es:

- la web adaptada y probada en un teléfono emulado (Pixel 7);
- servicios de negocio en el servidor que una app podrá consumir;
- esta arquitectura.

## Decisión: React Native con Expo

Ver [DECISIONS.md](DECISIONS.md#d-22). Motivos:

- **Mismo lenguaje y mismos contratos.** TypeScript, los esquemas zod y los tipos de
  `@shinovare/core/client` se comparten sin duplicarse.
- **Misma identidad.** Los tokens de SIGNATURE (`tokens.ts`) se convierten en un tema de React
  Native; las curvas y los resortes del motor de movimiento son matemáticas puras y reutilizables.
- **Capacidades del sistema con módulos mantenidos:**

  | Necesidad | Módulo |
  |---|---|
  | Cámara y galería | `expo-camera`, `expo-image-picker` |
  | Biometría | `expo-local-authentication` |
  | Almacenamiento seguro de la sesión | `expo-secure-store` |
  | Notificaciones | `expo-notifications` |
  | Lectura de QR | escáner de `expo-camera` |
  | NFC | `react-native-nfc-manager`; requiere *development build*, y en iOS las capacidades son más limitadas que en Android |

**Flutter** se reconsideraría solo si un producto necesita un rendimiento gráfico que React Native
no alcance. Ese costo de un segundo lenguaje no se justifica hoy.

## Estructura propuesta

```
apps/mobile/              Expo Router
  app/(customer)/         catálogo, pedido, seguimiento
  app/(staff)/            pedidos del día, inventario, fotos de producto
  app/(admin)/            ajustes, equipo y reportes, en modo lectura
packages/core/client      tipos y esquemas compartidos (ya existe)
packages/api-client       cliente HTTP tipado (nuevo)
```

Un solo binario con tres perfiles, elegidos por el rol del usuario. Así se evita mantener tres
aplicaciones antes de que el uso lo justifique.

## Seguridad y sincronización

- **Autenticación:** la app no reutiliza cookies.
  - Hace falta un intercambio de *tokens* de acceso cortos con *refresh* rotativo, guardados en
    `expo-secure-store`.
  - La autorización sigue siendo la del servidor (permisos y RLS); la app no decide nada por sí
    misma.
- **Modo sin conexión parcial:**
  - cola local de operaciones idempotentes: los pedidos ya usan claves de idempotencia, y los
    ajustes de inventario las usarán;
  - al reconectar, se reenvía la cola;
  - los conflictos de contenido usan la misma concurrencia optimista que el editor web.
- **Recuperación de estado:** borradores locales cifrados, nunca la fuente de verdad. La fuente de
  verdad es PostgreSQL.

## Fases

1. Cliente HTTP tipado y autenticación por *tokens* (servidor).
2. App de personal: pedidos del día, cambio de estado, foto de producto con la cámara.
3. Notificaciones de pedido nuevo.
4. App de clientes por negocio: catálogo y pedido.
5. Publicación en las tiendas.

## Costos y autorizaciones

**Requieren autorización** (gasto y publicación comercial):

- Apple Developer Program: $99 al año.
- Google Play Console: $25, pago único.
- Expo EAS (compilación y envío a las tiendas): tiene un nivel gratuito con límites. Su precio no
  se verificó en esta revisión.

Fuentes y fecha de consulta: [BUSINESS-MODEL.md](BUSINESS-MODEL.md#aplicaciones-móviles-fase-8-planificado).
