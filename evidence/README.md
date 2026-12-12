# Evidencia

Todo se generó con los scripts de `scripts/` contra la compilación de producción local, con la base
de datos de demostración, el **2026-12-12**. No hay montajes ni datos de clientes reales.

## Capturas (`screenshots/`)

- **Escritorio:** 1440×900 a 2×.
- **Teléfono:** Pixel 7 emulado.
- Se regeneran con `node scripts/capture-screenshots.mjs http://localhost:3000`.

| Archivo | Muestra |
|---|---|
| `01-inicio-hero` | IDENTITY: «BEYOND THE ORDINARY.» con el isotipo |
| `02-inicio-divisiones` | DIGITAL WORLD: once divisiones con demostración y estado real |
| `03-inicio-trabajo` | SHOWCASE con etiquetas Prototipo / Concepto |
| `04-inicio-lab` | EXPERIENCE LAB |
| `05-inicio-planes` | BUSINESS: planes con límites y estimador |
| `06-inicio-contacto` | CONNECTION: formulario |
| `07-lab` | Índice del Experience Lab |
| `08`–`11-signature-*` | Guía viva: portada, contraste calculado, movimiento, componentes |
| `12`–`14-flora-*` | Atelier Flora: portada, compositor, pedido |
| `20`–`25-control-*` | Control (propietaria de Flora): resumen, pedidos, productos, editor, integraciones, equipo |
| `26`–`27-control-*` | Control (equipo SHINOVARE): prospectos (vacío: la demo no inventa prospectos) y simulador |

En el teléfono se tomaron `01`, `02`, `07`, `12`, `13`, `14`, `21` y `27`.

## Rendimiento (`performance/`)

Mediciones de laboratorio con método y advertencias. Interpretación en
[docs/PERFORMANCE.md](../docs/PERFORMANCE.md).

## Video vertical (`videos/`, no versionado)

`npm run record:vertical` produce `shinovare-demo-9x16-AAAA-MM-DD.mp4`: 1080×1920, H.264, 30 fps.
Recorre la intro, las divisiones, el Lab, el compositor de Flora, un pedido de prueba y su
recepción en Control. Los videos no se guardan en Git por su tamaño.
