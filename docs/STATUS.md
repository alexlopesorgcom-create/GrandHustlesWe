# Estado del proyecto — funciones reales, pendientes y bloqueos

Fecha: 2026-12-23 · Rama: `claude/shinovare-project-genesis-ulsneq`

## Estados

Se usan solo los cinco de la directiva, sin mezclarlos:

| Estado | Significado en este documento |
|---|---|
| **IMPLEMENTADO Y PROBADO** | El código existe y una prueba automática (unitaria o E2E) verifica el comportamiento. En los scripts de evidencia: se ejecutaron de principio a fin y se revisó el resultado |
| **IMPLEMENTADO, PENDIENTE DE PRUEBAS** | El código existe y funciona en uso manual, pero ninguna prueba automática lo cubre o falta probarlo en dispositivos reales |
| **EN DESARROLLO** | Hay piezas hechas, pero la función no está completa de extremo a extremo |
| **PENDIENTE DE CREDENCIALES** | El código está listo y no puede funcionar de verdad sin claves o cuentas de terceros |
| **PLANIFICADO** | Diseñado o descrito; sin código funcional |

## 05 · Página corporativa (`/en`, `/es`; `/` lleva a `/en`)

| Función | Estado |
|---|---|
| GENESIS: intro con isotipo de partículas, que se salta (botón o Escape), no aparece con movimiento reducido y como máximo una vez al día | IMPLEMENTADO Y PROBADO |
| IDENTITY: «Beyond the *ordinary.*» / «INTELLIGENCE · INNOVATION · EVOLUTION» | IMPLEMENTADO Y PROBADO |
| DIGITAL WORLD: once divisiones, cada una con su demostración y su estado real, manejables con teclado | IMPLEMENTADO Y PROBADO |
| SHOWCASE: etiquetas Proyecto real, Prototipo y Concepto; **ningún cliente, testimonio ni cifra inventados** | IMPLEMENTADO Y PROBADO |
| EXPERIENCE LAB e índice `/lab` | IMPLEMENTADO Y PROBADO |
| Experiencias del Lab: Luxury, Automotive, Beverage, Food, Fashion y Beauty (`/lab/<industria>` y `/en/lab/<industria>`) | IMPLEMENTADO, PENDIENTE DE PRUEBAS: su lógica tiene pruebas unitarias, axe no encuentra fallos bloqueantes en sus páginas y el índice las enlaza (E2E); el recorrido completo de cada una se revisó con scripts en Chromium de escritorio y móvil emulado, sin E2E propios salvo el 3D de Brote (fila siguiente). Faltan Safari, Firefox y teléfonos reales |
| Brote (`/lab/beverage`) en 3D: vaso y botella con refracción, condensación, hielo, botánicos que caen al vaso, burbujas y etiqueta con el nombre escrito. Muestra el dibujo si no hay WebGL, si es por software o si se pierde | IMPLEMENTADO Y PROBADO en Chromium de escritorio con GPU por software (E2E: sustituye al dibujo, se mueve, sigue la receta y queda fijo con movimiento reducido). Rendimiento con GPU real, teléfonos reales, Safari y Firefox: PENDIENTE DE PRUEBAS ([PERFORMANCE.md](PERFORMANCE.md)) |
| Experiencia Architecture | PLANIFICADO |
| Luz del estudio giratoria en Luxury y Automotive: un deslizador gira la luz alrededor del producto y los reflejos se mueven con ella; «Pasar la luz» da una vuelta completa (no aparece con movimiento reducido). Solo con el 3D: las imágenes fijas conservan su luz | IMPLEMENTADO Y PROBADO en Chromium de escritorio con GPU por software para Automotive (E2E: el dibujo cambia, sin barrido y sin animación posterior con movimiento reducido); en Luxury, revisado con un script. GPU real, teléfonos reales, Safari y Firefox: PENDIENTE DE PRUEBAS |
| BUSINESS: planes con límites y estimador de proyecto | IMPLEMENTADO Y PROBADO |
| CONNECTION: formulario que guarda la solicitud y dice exactamente qué pasó (aviso por correo enviado, no configurado o fallido) | IMPLEMENTADO Y PROBADO |
| EVOLUTION | IMPLEMENTADO Y PROBADO |
| Menú con barra de progreso de lectura y la sección actual marcada (`aria-current`) | IMPLEMENTADO Y PROBADO |
| Saltos del menú que aterrizan en su sección, también mientras las secciones de abajo aún no se han maquetado | IMPLEMENTADO Y PROBADO |
| Muestra de material de cada división, con los parámetros reales del material 3D | IMPLEMENTADO Y PROBADO |
| Comparación «Genérico frente a SIGNATURE» con teclado y posición anunciada | IMPLEMENTADO Y PROBADO |
| Teatro de las divisiones: once escenas 3D, una por división, que la cámara recorre con el *scroll*; cada acto con su estado real y su demostración. Sin 3D, cuadrícula con imágenes fijas hechas con el mismo 3D | IMPLEMENTADO Y PROBADO en Chromium de escritorio con GPU por software (E2E: once actos con su estado y su demostración; imágenes fijas cargadas con movimiento reducido). GPU real, teléfonos reales, Safari y Firefox: PENDIENTE DE PRUEBAS |
| «Un pedido, de la mesa al panel»: un plano 3D continuo (tarjeta de mesa, carta, pedido, pago simulado, cocina, comanda y panel) con el aviso «Simulación · datos ficticios» siempre en pantalla y el estado real de cada paso (lectura NFC planificada, cobro pendiente de credenciales) | IMPLEMENTADO Y PROBADO en Chromium de escritorio con GPU por software (E2E: siete pasos con su estado, el paso centrado se marca y su texto aparece; imágenes fijas con movimiento reducido). GPU real, teléfonos reales, Safari y Firefox: PENDIENTE DE PRUEBAS. El pago, la lectura NFC y la impresora no son reales |
| Pósteres del Showcase: el ramo de Flora se dibuja al acercarse, lo que sale de pantalla deja de animarse y el texto del póster de Control mantiene el contraste en todo su ciclo | IMPLEMENTADO Y PROBADO |
| Movimiento reducido: nada se queda animándose en la portada y la marca se queda en su fotografía, cargada y visible | IMPLEMENTADO Y PROBADO |
| Rediseño «Estudio de materiales»: hero con la S sobre un suelo de espejo negro (pared, horizonte, reflejo y sombra), y fotografías renderizadas con el motor 3D en lugar de dibujos: la marca y sus dos piezas, las seis muestras de material (portada y `/signature`, junto a su placa CSS) y las ocho portadas del Lab (`scripts/render-stills.mjs`, `scripts/lab-posters.mjs covers`). Donde hay 3D, la S en vivo conserva la luz de su fotografía: el estudio gira con ella y compensa su sitio en el encuadre | IMPLEMENTADO Y PROBADO en Chromium: E2E comprueba que las fotografías del hero, de la muestra y de las ocho tarjetas cargan. El aspecto se revisó en capturas de escritorio y móvil, y el brillo de la S en 3D se midió a lo largo de su vaivén y con el puntero en diez posiciones. Faltan Safari, Firefox, teléfonos reales y GPU reales |
| Animaciones de la renovación: cortes de los títulos, barrido de la muestra, pósteres, acercamiento de las portadas del Lab, cifras del estimador y Evolución con el desplazamiento (las dos piezas fotografiadas se separan por la costura) | IMPLEMENTADO, PENDIENTE DE PRUEBAS: revisadas en capturas de Chromium; ninguna prueba automática compara su aspecto, y faltan Safari, Firefox y teléfonos reales |
| Marca 3D persistente: un lienzo para el hero y Evolución, que gira con un toque; en el hero, con su reflejo y su sombra en el suelo, igual que la fotografía a la que sustituye | IMPLEMENTADO, PENDIENTE DE PRUEBAS: las pruebas automáticas cubren la fotografía; el 3D solo se ha visto en Chromium con WebGL por software (`?quality=high`) |
| Versión en inglés completa | IMPLEMENTADO Y PROBADO |
| El inglés como versión principal: `/` lleva a `/en` (307, con la consulta intacta), la portada en español pasa a `/es`, `x-default` apunta a `/en`, los nombres accesibles del menú están traducidos y la página 404 está primero en inglés | IMPLEMENTADO Y PROBADO: E2E comprueba la redirección, el idioma de cada portada, los enlaces de idioma, los nombres del menú y la imagen para compartir, también contra el Preview |
| Acabado editorial: titulares en serif (Instrument Serif) con la frase final en cursiva en la portada, `/lab` y `/signature`; un único botón principal en la barra («Start a project» / «Crear un proyecto»); el nombre SHINOVARE a todo lo ancho al final del pie | IMPLEMENTADO Y PROBADO en Chromium: E2E comprueba los textos del hero y `audit-ui` no encuentra problemas. El aspecto se revisó en capturas de escritorio y de teléfono. Faltan Safari, Firefox y teléfonos reales |
| Portada nocturna: la S, pequeña, en el centro y dentro de la luz de una farola, en el aire de una calle de noche con niebla y nieve; el titular en una línea debajo y las cuatro acciones en una fila, la primera en una placa clara con chaflanes. En teléfono, el titular en dos líneas y las acciones en lista | IMPLEMENTADO Y PROBADO en Chromium: E2E comprueba los textos, las acciones y la fotografía de la marca del hero, también con movimiento reducido, y `audit-ui` no encuentra problemas. El aspecto se revisó en capturas a 1280 × 720, 1440 × 900, 2560 × 1440, 768 × 1024 y en un iPhone 13 emulado. Faltan Safari, Firefox y teléfonos reales |
| Calle nocturna (WebGL 2, sin dependencias) en el hero: una farola de dos cabezas LED junto a la marca, que queda dentro de su luz, y otra más lejos, a la altura del rótulo bajo la marca (no en teléfonos), en niebla iluminada donde se ve el cono de luz, con nieve que cae con desenfoque de movimiento y de foco; la farola se enciende con un parpadeo al acabar la intro. Donde no deben o no pueden correr escenas WebGL (nivel `low`, movimiento reducido, sin WebGL 2), una fotografía de la misma escena renderizada con su propio código (`scripts/render-night.mjs`), solo con la farola cercana | IMPLEMENTADO, PENDIENTE DE PRUEBAS: pruebas unitarias de la geometría, la luz, la nieve, el encendido, la colocación de las farolas y de la fotografía en ocho tamaños medidos en el navegador y la existencia de sus archivos. A mano en Chromium con GPU por software: la escena WebGL con `?quality=high` en 1280 × 720, 1440 × 900, 768 × 1024 y en un iPhone 13 emulado (sin errores en consola; la farola lejana junto al rótulo y ninguna en el teléfono; la resolución baja sola de 1440 a 922 px de ancho y los FPS suben de 7 a 15, medido con la versión anterior de la portada); la fotografía en 1440 × 900, 2560 × 1440, 768 × 1024 y en un iPhone 13 emulado, en el mismo sitio que la escena viva, sin farolas detrás de los textos y sin desbordamiento horizontal. Faltan GPU reales, Safari, Firefox y teléfonos reales |
| Focos de Evolución (Canvas 2D): dos focos sobre la marca, lluvia que brilla al cruzar la luz y motas que el puntero remueve | IMPLEMENTADO, PENDIENTE DE PRUEBAS: pruebas unitarias de los haces y de dónde se apaga su luz. A mano en Chromium: la capa solo se mueve con su escena en pantalla; con movimiento reducido queda un fotograma fijo. Faltan GPU reales, Safari y teléfonos reales |
| Luz sobre las portadas del Lab: un halo suave encima de cada objeto que sube al pasar el puntero o al enfocar la tarjeta | IMPLEMENTADO, PENDIENTE DE PRUEBAS: revisado en capturas de Chromium; ninguna prueba automática compara su aspecto |
| Evolución: la frase se enciende palabra a palabra con el desplazamiento, y el nombre del pie sube al entrar | IMPLEMENTADO, PENDIENTE DE PRUEBAS: revisado en capturas en Chromium; con movimiento reducido las palabras se quedan encendidas. Donde el navegador no tiene `animation-timeline`, la frase se ve entera y sin animación |
| Imagen para compartir el enlace (1200 × 630, `scripts/capture-og.mjs`): la calle de noche con la farola, la S y el titular, con la dirección pública del propio despliegue | IMPLEMENTADO Y PROBADO: E2E comprueba que la etiqueta existe y que la imagen responde 200 |
| Barra superior con cristal esmerilado al desplazarse. Antes de `48e475c` la compilación dejaba solo `-webkit-backdrop-filter`, que Chrome ignora, y los titulares se veían a través de la barra | IMPLEMENTADO Y PROBADO: una prueba unitaria impide volver a escribir la propiedad prefijada después de la estándar. Comprobado en la hoja servida por el Preview y en capturas |
| Escena 3D en GPU reales | IMPLEMENTADO, PENDIENTE DE PRUEBAS (ver [PERFORMANCE.md](PERFORMANCE.md)) |

Estados de las divisiones, tal como los muestra el sitio:

| División | Estado | Por qué |
|---|---|---|
| Studio (SIGNATURE) | IMPLEMENTADO Y PROBADO | Tokens, contraste y geometría con pruebas |
| Control | IMPLEMENTADO Y PROBADO | Panel funcional con E2E |
| Connect | PENDIENTE DE CREDENCIALES | Adaptadores probados; sin claves de prueba |
| Tap | IMPLEMENTADO, PENDIENTE DE PRUEBAS | Generador de QR funcional; la escritura NFC está planificada |
| Local | EN DESARROLLO | Generador de datos estructurados (JSON-LD) en curso |
| Dashboard | IMPLEMENTADO Y PROBADO | Reportes y exportación |
| Intelligence | PENDIENTE DE CREDENCIALES | Guardas probadas; ningún modelo conectado |
| Digital Experiences | IMPLEMENTADO Y PROBADO | Atelier Flora; las demás verticales, planificadas |
| Commerce | IMPLEMENTADO Y PROBADO | Pedidos idempotentes y máquina de estados; sin cobros reales |
| Infrastructure | IMPLEMENTADO Y PROBADO | Aislamiento verificado con pruebas y con una sonda en vivo |
| Security | IMPLEMENTADO Y PROBADO | Controles probados, sin certificaciones declaradas |

## 04 y 06 · SIGNATURE y MOTION ENGINE

| Función | Estado |
|---|---|
| Tokens (fuente única, de la que se genera el CSS), dos temas y roles semánticos | IMPLEMENTADO Y PROBADO |
| Contraste AA calculado para cada combinación de texto y fondo | IMPLEMENTADO Y PROBADO |
| Componentes React accesibles y guía viva `/signature` | IMPLEMENTADO Y PROBADO |
| Materiales: titanio, cerámica, cristal óptico, carbono, cepillado, mate (CSS, 3D y fotografías renderizadas con el 3D) | IMPLEMENTADO, PENDIENTE DE PRUEBAS (la apariencia 3D en GPU reales) |
| Nombres y acabados de los materiales (`MATERIALS`), iguales a los parámetros del material 3D | IMPLEMENTADO Y PROBADO |
| Motor de movimiento: curvas, resortes, ticker, scroll, niveles de calidad y la preferencia de movimiento de la página, seguida en vivo | IMPLEMENTADO Y PROBADO |
| Detección de WebGL por software y versión estática | IMPLEMENTADO Y PROBADO |
| Variantes por industria (Automotive, Horology, Beverage, Food, Fashion, Beauty, Architecture) | PLANIFICADO (solo existen sus tokens) |

## 07 · Digital Experiences

| Función | Estado |
|---|---|
| **Atelier Flora**: compositor tallo a tallo con dibujo y precio en vivo, giro, envoltura, listón, tarjeta | IMPLEMENTADO Y PROBADO |
| Flora: guardar y compartir un diseño por enlace (en la base de datos, no en `localStorage`) | IMPLEMENTADO Y PROBADO |
| Flora: pedido con recogida o entrega por zonas, horario de la tienda, inventario y comprobante protegido | IMPLEMENTADO Y PROBADO |
| Flora: flujo completo en el teléfono | IMPLEMENTADO Y PROBADO (Pixel 7 emulado) |
| Flora: pago en línea | PENDIENTE DE CREDENCIALES (no se cobra ni se finge cobrar) |
| Automotive, Luxury (vista explosionada), Beverage, Food | PLANIFICADO |

## 08 · Móvil

| Función | Estado |
|---|---|
| Web adaptada a teléfonos, sin desplazamiento lateral | IMPLEMENTADO Y PROBADO |
| Apps iOS y Android con Expo ([MOBILE.md](MOBILE.md)) | PLANIFICADO. **Ninguna app publicada** |

## 09 · SHINOVARE CORE

| Entidad o capacidad | Estado |
|---|---|
| Empresas (multi-tenant con RLS forzada) y pruebas de aislamiento (leer, modificar, borrar) | IMPLEMENTADO Y PROBADO |
| Usuarios, membresías, roles y permisos en el servidor | IMPLEMENTADO Y PROBADO |
| Sucursales (crear y listar) | IMPLEMENTADO Y PROBADO |
| Productos, fotografías e inventario con movimientos | IMPLEMENTADO Y PROBADO |
| Categorías | EN DESARROLLO (el servicio existe; falta la interfaz en Control) |
| Pedidos e idempotencia | IMPLEMENTADO Y PROBADO |
| Pagos: máquina de estados, conciliación, webhooks únicos | IMPLEMENTADO Y PROBADO; cobro real PENDIENTE DE CREDENCIALES |
| Configuraciones de la tienda | IMPLEMENTADO Y PROBADO |
| Registro de auditoría de solo inserción | IMPLEMENTADO Y PROBADO |
| Notificaciones por correo (nuevas solicitudes) | PENDIENTE DE CREDENCIALES |
| Notificaciones de pedidos | PLANIFICADO |
| Reservaciones | PLANIFICADO |
| Facturación | PLANIFICADO |

## 10 · SHINOVARE CONTROL

| Función | Estado |
|---|---|
| Agregar productos (aparecen en la tienda) | IMPLEMENTADO Y PROBADO |
| Importar imágenes (validadas por contenido) | IMPLEMENTADO Y PROBADO |
| Tomar fotografías con el teléfono (el selector del sistema ofrece la cámara) | IMPLEMENTADO, PENDIENTE DE PRUEBAS en dispositivo real |
| Cambiar precios; actualizar inventario | IMPLEMENTADO Y PROBADO |
| Marcar productos agotados | IMPLEMENTADO Y PROBADO |
| Crear categorías | EN DESARROLLO |
| Editar textos, cambiar colores (con aviso de contraste) y personalizar la página de la tienda | IMPLEMENTADO Y PROBADO |
| Administrar pedidos (tablero por estado y detalle) | IMPLEMENTADO Y PROBADO |
| Gestionar empleados: ver el equipo y cambiar roles | IMPLEMENTADO Y PROBADO |
| Invitar empleados nuevos | PLANIFICADO (requiere correo) |
| Recogida y entrega local por zonas en el pedido (tarifa, dirección y horario validados en el servidor) | IMPLEMENTADO Y PROBADO |
| Editar zonas, horario de recogida y tarifas desde Ajustes | IMPLEMENTADO, PENDIENTE DE PRUEBAS (sin E2E propia) |
| Envíos con paquetería | PLANIFICADO |
| Activar o desactivar: aceptar pedidos (bloquea la tienda y el servidor) | IMPLEMENTADO Y PROBADO |
| Activar o desactivar: recogida, entrega, mostrar existencias | IMPLEMENTADO, PENDIENTE DE PRUEBAS |
| Reportes y exportación CSV (auditada) | IMPLEMENTADO Y PROBADO |
| Sucursales: crear | IMPLEMENTADO Y PROBADO |
| Sucursales: editar o archivar | PLANIFICADO |
| Permisos: matriz por rol | IMPLEMENTADO Y PROBADO |
| Permisos personalizados por persona | PLANIFICADO |
| **Editor visual**: vista previa instantánea, autoguardado, borradores, publicación controlada, historial y restauración | IMPLEMENTADO Y PROBADO |
| Editor en el teléfono | IMPLEMENTADO Y PROBADO (sin desplazamiento lateral; menú) |
| Conflictos entre dispositivos (concurrencia optimista) | IMPLEMENTADO Y PROBADO |
| Sincronización en vivo entre dispositivos | PLANIFICADO |
| Control en inglés | PLANIFICADO |

## 11 · SHINOVARE CONNECT

Detalle en [INTEGRATIONS.md](INTEGRATIONS.md).

| Integración | Estado |
|---|---|
| Stripe Checkout, webhooks firmados, idempotencia, conciliación y reembolsos (adaptador) | IMPLEMENTADO Y PROBADO |
| Stripe con claves de prueba reales | PENDIENTE DE CREDENCIALES |
| Stripe Connect, suscripciones y facturación | PLANIFICADO |
| Square: OAuth (URL e intercambio), Payment Links, webhooks firmados (adaptador) | IMPLEMENTADO Y PROBADO |
| Square: conectar un comercio desde Control | EN DESARROLLO (falta la ruta de retorno de OAuth) |
| Square con sandbox real | PENDIENTE DE CREDENCIALES |
| Square: Orders, Catalog, Inventory, Locations, Bookings y punto de venta | PLANIFICADO |
| Resend | PENDIENTE DE CREDENCIALES |
| Shopify, Google Business Profile, WhatsApp | En evaluación (PLANIFICADO) |
| Google Maps, Analytics | PLANIFICADO |

## 12 · SHINOVARE INTELLIGENCE

| Función | Estado |
|---|---|
| Política de acciones (automática, con confirmación o denegada) y presupuestos por negocio | IMPLEMENTADO Y PROBADO |
| Funciones de IA | PENDIENTE DE CREDENCIALES; **desactivadas**, no se simulan |

## 13 · SHINOVARE SECURITY

Detalle en [SECURITY.md](SECURITY.md).

| Función | Estado |
|---|---|
| Contraseñas con scrypt, sesiones opacas, CSRF, bloqueo, cabeceras y CSP, validación, archivos, cifrado en reposo, webhooks | IMPLEMENTADO Y PROBADO |
| Límites de frecuencia compartidos entre instancias | PENDIENTE DE CREDENCIALES (almacén compartido) |
| `X-Robots-Tag: noindex` en los entornos de Vercel que no son de producción | IMPLEMENTADO, PENDIENTE DE PRUEBAS (verificado a mano en el Preview) |
| CSP sin `'unsafe-inline'` | PLANIFICADO |
| MFA y restablecimiento de contraseña | PLANIFICADO |
| Certificaciones (PCI DSS, SOC 2, ADA) | **No se declaran**; requieren auditoría externa |

## 14 · Modelo de negocio

| Función | Estado |
|---|---|
| Planes con límites explícitos (nada ilimitado) | IMPLEMENTADO Y PROBADO |
| Simulador de rentabilidad (todos los factores de la directiva) | IMPLEMENTADO Y PROBADO |
| Estimador de proyectos | IMPLEMENTADO Y PROBADO |
| Estimación de costos de operación | Documentada en [BUSINESS-MODEL.md](BUSINESS-MODEL.md) |

## 15 · SHINOVARE GROWTH

| Función | Estado |
|---|---|
| Portafolio interactivo (Showcase y Lab) | IMPLEMENTADO Y PROBADO |
| Configurador de proyectos (estimador público) | IMPLEMENTADO Y PROBADO |
| Demostraciones por industria | Atelier Flora IMPLEMENTADO Y PROBADO; el resto PLANIFICADO |
| Generador de propuestas (bilingüe, copiar o imprimir en PDF) | IMPLEMENTADO Y PROBADO |
| CRM de prospectos, seguimiento de solicitudes y etapas de oportunidad | IMPLEMENTADO Y PROBADO |
| Presentación bilingüe | IMPLEMENTADO Y PROBADO |
| Grabación de demostraciones verticales 9:16 (`npm run record:vertical`) | IMPLEMENTADO Y PROBADO: se ejecutó y produjo un MP4 de 1080×1920 |
| SEO local (datos estructurados por negocio) | EN DESARROLLO |
| Encuestas de satisfacción, sistema de referidos, materiales para redes | PLANIFICADO |

## 16–18 · Tecnología, rendimiento y organización

| Función | Estado |
|---|---|
| Decisiones documentadas ([DECISIONS.md](DECISIONS.md)) | Hecho |
| LCP, INP y CLS dentro del objetivo en el laboratorio ([PERFORMANCE.md](PERFORMANCE.md)) | Medido en laboratorio; datos de campo y GPU reales PENDIENTES DE PRUEBAS |
| Monorepo con apps y paquetes | IMPLEMENTADO Y PROBADO |
| Skills de Claude Code para diseño, movimiento, móvil y rendimiento ([SKILLS.md](SKILLS.md)) | IMPLEMENTADO, PENDIENTE DE PRUEBAS. La instalación está verificada; falta usarlas en una tarea real y ejecutar el motor de Impeccable |
| Skills personales para todos los proyectos: 30 oficiales, 6 gráficas propias y `shinovare-design-engine` ([claude-skills/README.md](../claude-skills/README.md)) | IMPLEMENTADO, PENDIENTE DE PRUEBAS. Instalación verificada y plantillas probadas en Chromium sin interfaz; falta usarlas en un proyecto real y probar en Safari, Firefox y dispositivos reales. Que se instalen solas en cada sesión en la nube depende del script de configuración del entorno |

## 22 · Entregables

| Entregable | Dónde | Estado |
|---|---|---|
| Código funcional | Este repositorio | Ver arriba |
| Rama de desarrollo | `claude/shinovare-project-genesis-ulsneq` | En GitHub desde el 2026-12-13. `main` no se ha tocado |
| Enlace de demostración | <https://shinovare-genesis-preview-grand-hustles.vercel.app> ([DEPLOYMENT.md](DEPLOYMENT.md)) | Preview de Vercel con PostgreSQL (Neon). 77 de 77 E2E contra el enlace. **No es producción** |
| Producción | <https://shinovare-genesis.vercel.app> ([DEPLOYMENT.md](DEPLOYMENT.md#producción)) | Publicada el 2026-12-23 con autorización expresa del propietario: código `4209ce8` (inglés principal, acabado editorial y portada nocturna). Sin variables: base de demostración en memoria (PGlite). No se abrió desde este entorno |
| Sistema de diseño | `packages/design-system`, `/signature`, [DESIGN-SYSTEM.md](DESIGN-SYSTEM.md) | IMPLEMENTADO Y PROBADO |
| Biblioteca de animaciones | `packages/motion-engine`, `packages/three-engine` | IMPLEMENTADO Y PROBADO |
| Página corporativa renovada | `/`, `/en` | IMPLEMENTADO Y PROBADO |
| Aplicación insignia | `/lab/flora` | IMPLEMENTADO Y PROBADO |
| Infraestructura empresarial por fases | `packages/core`, `packages/database`, `/control` | IMPLEMENTADO Y PROBADO |
| Integraciones verificadas | Adaptadores verificados con pruebas | Conexión real PENDIENTE DE CREDENCIALES |
| Pruebas automatizadas | [TESTING.md](TESTING.md) | 184 unitarias, 4 más contra PostgreSQL real (opcionales) y 92 E2E |
| Capturas | `evidence/screenshots/` (22 de escritorio y 8 de teléfono, tomadas del Preview) | Hecho |
| Video vertical 9:16 | `evidence/videos/` (se genera con `npm run record:vertical`) | Hecho localmente; no se versiona en Git |
| Documentación técnica | `docs/` | Hecho |
| Registro de cambios | [CHANGELOG.md](../CHANGELOG.md) | Hecho |
| Estimación de costos | [BUSINESS-MODEL.md §4](BUSINESS-MODEL.md#4-estimación-de-costos-de-operación) | Hecho |

## Bloqueos

| # | Bloqueo | Efecto | Cómo se resuelve |
|---|---|---|---|
| B1 | ~~Envío a GitHub rechazado (403)~~ | Resuelto el 2026-12-13: la rama está en GitHub | — |
| B2 | URL de Vercel bloqueada por el proxy; sin acceso al proyecto `shinovare-group` | No se pudo auditar la versión anterior | Dar acceso al código fuente o al proyecto de Vercel |
| B3 | Videos de referencia no adjuntos | No se analizaron | Adjuntarlos ([REFERENCES.md](REFERENCES.md)) |
| B4 | Sin credenciales de prueba de Stripe, Square o Resend | Sin cobro de prueba ni correos | [INTEGRATIONS.md](INTEGRATIONS.md) |
| B5 | ~~Sin base de datos persistente~~ | Resuelto para el Preview: Neon PostgreSQL gratuito, solo en Preview | Para producción: `DATABASE_URL` de un PostgreSQL ≥ 15 contratado |

## Autorizaciones

Sección 21 de la directiva.

### Concedidas y usadas

| Autorización | Qué se hizo |
|---|---|
| Base de datos Neon gratuita, solo para Preview | Instalada desde el Marketplace de Vercel en el equipo Grand Hustles; conectada solo al Preview de `shinovare-genesis`. Costo: $0 |
| Preview público con el enlace | Publicado ([DEPLOYMENT.md](DEPLOYMENT.md)) |
| Un único despliegue inicial de producción, con `--prod --skip-domain`, sin dominios ni datos de producción y protegido | Hecho una vez porque Vercel lo exige en un proyecto nuevo. Falló en la compilación y se eliminó |
| Publicar en producción el código `a11a933`, después el `258dcbe` y después el `4209ce8` | Hecho el 2026-12-22 y el 2026-12-23, cada uno con su autorización expresa ([DEPLOYMENT.md](DEPLOYMENT.md#producción)). La producción sirve `4209ce8`. **Cada despliegue de producción nuevo necesita otra autorización** |

### Pendientes

**Nada de esto se ha hecho.**

1. **GrandHustlesApp** (otro proyecto): retirar el mensaje «¡Pago procesado con éxito en Stripe!»,
   que aparece sin que exista cobro, o sustituir el flujo por pago alojado. Ver [AUDIT.md](AUDIT.md).
2. **Credenciales sensibles**: rotar las claves de administración y de Stripe expuestas en el
   historial público de GrandHustlesApp, y confirmar qué despliegue lo sirve.
3. **Eliminación irreversible**: reescribir el historial de GrandHustlesApp. Es opcional, y no
   sustituye a la rotación.
4. **Contratación y gastos para producción**: alojamiento (Vercel Pro), base de datos (Supabase u
   otro PostgreSQL), almacén de límites de frecuencia (Upstash) y correo (Resend). Estimación al
   lanzar: unos $45–70 al mes más el uso ([BUSINESS-MODEL.md](BUSINESS-MODEL.md)).
5. **Credenciales de prueba**: claves de Stripe (modo de prueba) y de Square (*sandbox*).
6. **Base de demostración limpia**: desconectar del proyecto la base actual, que guarda los
   registros de las pruebas, sin borrarla, y conectar otra Neon gratuita. La CLI de Vercel exige que
   una persona apruebe la desconexión.
7. **Eliminar los dos Preview anteriores** de `shinovare-genesis` ([DEPLOYMENT.md](DEPLOYMENT.md#despliegues-de-preview)).
   Es irreversible.
8. **Publicación comercial en producción** y **pagos reales**: no se solicitan ahora. Requieren
   aprobación explícita; los pagos, además, cambios de código.
