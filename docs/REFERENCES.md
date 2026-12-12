# Referencias visuales y originalidad

## Qué se pudo estudiar

La directiva (sección 03) pide estudiar **videos de referencia adjuntos**: Gestelt,
Mahmadzoda.dev, Matcha Ritual, Pésimo Barista, DailyFlutterUI, configuradores 3D y apps con
animaciones avanzadas. También pide extraer principios de Apple, Porsche, Ferrari, Bang & Olufsen,
Stripe, Linear, Aesop, Cartier, Nothing, Awwwards y estudios internacionales.

- **Los videos no llegaron a esta sesión.** No se adjuntó ningún archivo y no se afirma haberlos
  visto. Estado: **bloqueo**. Para revisarlos hay que adjuntarlos o compartir enlaces accesibles.
- **Los sitios de referencia no se visitaron.** La red de este entorno solo permite una lista
  cerrada de dominios.
- Los principios de abajo vienen del conocimiento general de diseño sobre esas marcas. **No se
  copió ningún diseño, código, imagen, tipografía propietaria ni recurso protegido**, y ninguna de
  esas marcas aparece en el producto.

## Principios extraídos y cómo los interpreta SHINOVARE

| Principio | Interpretación propia de SHINOVARE |
|---|---|
| **Composición:** retícula editorial, espacio negativo amplio, una sola idea por pantalla | Escenas numeradas del 01 al 08 (`03 — DIGITAL WORLD`, `08 — EVOLUTION`…), paneles con chaflanes |
| **Iluminación de producto:** estudio, reflejos controlados, sombras de contacto | Entorno de estudio procedimental, seis materiales PBR propios, sombra de contacto sin mapas de sombras |
| **Tipografía:** contraste entre una sans geométrica y una serif editorial; datos en monoespaciada | Archivo + Instrument Serif + IBM Plex Mono, todas con licencia OFL; en Atelier Flora, Fraunces |
| **Movimiento con física y propósito:** nada se mueve sin explicar algo | Resortes y curvas propias, mismas en CSS y JS; formación del isotipo con partículas; respeto estricto del movimiento reducido |
| **Narrativa por desplazamiento:** la página cuenta una historia | Las ocho escenas de la directiva, cada una con contenido verificable, no decorativo |
| **Presentación de producto interactiva:** el cliente manipula el producto | El compositor de ramos de Atelier Flora: cada flor cambia el dibujo y el precio en vivo, con la disponibilidad real del inventario |
| **Claridad de interfaz y estado honesto:** el usuario siempre sabe qué pasó | Vocabulario único de estados (`DELIVERY_STATUS`); mensajes que dicen exactamente qué se guardó, qué no se envió y por qué |
| **Detalle de lujo:** el acabado está en lo pequeño | Foco visible propio, chaflanes en cada componente, la «costura» a 33.69° como firma |

## Señales de identidad propias

- **Isotipo:** dos facetas separadas por una diagonal (atan(12/18) = 33.69°), con simetría
  rotacional de 180°. La geometría vive en los tokens (`ISOTIPO_UPPER`/`ISOTIPO_LOWER`) y una prueba
  comprueba que está cerrada y es simétrica.
- **Paleta con nombres propios:** Obsidian, Graphite, Titanium, Platinum, Porcelain, Electric.
- **Chaflanes en lugar de radios**, derivados del corte del isotipo.
- **La costura** como regla visual, transición entre escenas y detalle de componentes.

## Para continuar

**Adjuntar los videos**, o compartir enlaces a los que este entorno tenga acceso, permitiría:

1. un análisis fotograma a fotograma de ritmo, encuadre y transiciones;
2. ajustar las duraciones y curvas de `tokens.ts` si conviene;
3. documentar aquí qué principio viene de qué referencia, sin trasladar ningún recurso.
