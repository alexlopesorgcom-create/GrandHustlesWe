# Fase 1 — Auditoría del proyecto existente

Fecha: 2026-12-12. Método: lectura del código y del historial de Git de los repositorios a los que
esta sesión tiene acceso, sin modificar ninguno salvo **GrandHustlesWe**, donde vive el nuevo
monorepo.

## 1. Qué se pidió inspeccionar y qué fue posible

| Objetivo | Resultado |
|---|---|
| Última versión desplegada | **Bloqueado.** El proxy de red de este entorno rechaza el dominio `vercel.app` (`403 connect_rejected`). No se vio la página ni se le atribuyen contenidos. |
| Proyecto de Vercel `shinovare-group` | **Bloqueado.** No hay credenciales de Vercel en el entorno, y no se buscaron por otra vía. |
| Código fuente de SHINOVARE | **No encontrado.** Ninguno de los tres repositorios accesibles contiene el sitio de SHINOVARE. Una búsqueda de código en GitHub, limitada a esos repositorios, no devolvió resultados. |
| Videos de referencia | **No adjuntos.** La directiva los menciona, pero no llegaron a la sesión. Ver [REFERENCES.md](REFERENCES.md). |
| SENTINEL AI, DRPHVN, Prietitas Wellness y otros proyectos de clientes | No están entre los repositorios accesibles. **No se tocó nada fuera de GrandHustlesWe.** |

Conclusión: no hubo acceso al código del sitio anterior. **No se inventaron archivos ni se afirma
haberlo modificado.** El sitio nuevo se construyó desde cero en un repositorio que solo contenía
un README, y en una rama propia.

## 2. Repositorios accesibles

Los tres son **públicos** en GitHub.

### GrandHustlesWe — destino del monorepo

- Estado inicial: un único commit (`0ca75b7`) con un `README.md` de una línea.
- Todo el trabajo nuevo está en la rama `claude/shinovare-project-genesis-ulsneq`. `main` sigue
  intacta y la versión anterior es recuperable con `git checkout main`.

### GrandHustlesWeb — sin cambios

- Un único commit (`eb0af22`) con un `README.md`: «Es para la web tienda».
- No hay código que auditar.

### GrandHustlesApp — sin cambios; hallazgos importantes

- 45 commits entre el 2026-07-28 y el 2026-07-30. HEAD `ecbe47f`.
- Archivos actuales: `index.html` (≈19 KB, tienda en una sola página) y `vercel.json`
  (`cleanUrls`, sin barra final).

**Hallazgos, ordenados por gravedad:**

1. **Confirmación de pago falsa.** Grave: afecta a clientes reales.
   - `processPayment` solo llama a `stripe.createPaymentMethod`, que tokeniza la tarjeta pero **no
     cobra**.
   - Acto seguido muestra «¡Pago procesado con éxito en Stripe!».
   - No hay servidor, ni `PaymentIntent`, ni registro del pedido.
   - Un cliente puede creer que pagó sin que exista cobro ni pedido.
2. **Claves de administración escritas en el código.** Grave: el repositorio es público.
   - El `server.js` eliminado en `f938c17` aceptaba como clave de administrador el valor de
     `ADMIN_API_KEY` y, en su defecto, valores fijos escritos en el código.
   - Esos valores siguen en el historial público.
   - Rotarlos solo sirve si algún servicio todavía los acepta; hay que confirmar que ningún
     despliegue ejecuta aquel servidor.
3. **Clave publicable de Stripe en modo producción** (`pk_live_…`).
   - Está en `index.html` y antes estuvo en `config.js` (commit `1a0c9e8`, «Add Stripe configuration
     keys»).
   - Una clave publicable puede ser pública por diseño. El riesgo es que la página opera contra una
     cuenta real mientras aparenta cobrar (punto 1).
   - El escaneo del historial no encontró claves secretas de Stripe (`sk_live_`/`sk_test_`).
4. **Controles que solo existen en el navegador:**
   - el «código de acceso VIP» se compara en JavaScript contra un valor fijo legible en el código;
   - el «panel admin» (Ctrl+Shift+A) no verifica nada: muestra «Modo Admin Activo».
5. **Dependencias externas sin verificación de integridad.**
   - three.js r128 se carga desde cdnjs sin atributo `integrity` (SRI).
   - Stripe.js se carga desde su dominio oficial, como exige Stripe.
6. **Contenido de prueba visible al público:**
   - el producto «TEST PRODUCT ($1)»;
   - imágenes de marcador de posición (`via.placeholder.com`).
7. **Historial poco fiable como registro de cambios.**
   - Varios mensajes hablan de cambios a `fmt.Println` (Go), pero el repositorio no contiene Go.
   - Hubo archivos de un proyecto C++ (`GrandHustlesApp.cpp`, `.vcxproj`, `.slnx`) que se
     eliminaron.
   - También se eliminaron `server.js`, `config.js`, `data.json` (que en realidad contenía código de
     Express, sin datos personales), `package.json`, `web_google_signin.html` y varios README.

Los valores secretos se omiten deliberadamente en este documento.

## 3. Recomendaciones que requieren autorización

Estas acciones afectan a otro proyecto o son irreversibles. **No se ejecutaron:**

| # | Acción | Motivo de la autorización |
|---|---|---|
| A1 | Retirar de GrandHustlesApp el mensaje «Pago procesado con éxito» o sustituir el flujo por Stripe Checkout | Cambio importante en otro proyecto |
| A2 | Rotar cualquier clave de administración o de Stripe que haya estado en el historial y confirmar qué despliegue sirve GrandHustlesApp | Uso de credenciales sensibles |
| A3 | Reescribir el historial de GrandHustlesApp para eliminar los valores expuestos | Eliminación irreversible; no sustituye a la rotación (A2), porque las copias existentes conservan el historial |
| A4 | Dar acceso de lectura al código y al proyecto de Vercel `shinovare-group` | Necesario para completar esta fase; implica credenciales |

## 4. Qué se hizo con lo que sí era accesible

- Se creó el monorepo en GrandHustlesWe, en una rama independiente. La estructura está en
  [ARCHITECTURE.md](ARCHITECTURE.md).
- Las ideas valiosas de GrandHustlesApp (tienda con catálogo, carrito y pago) se reconstruyeron con
  garantías reales en Atelier Flora y SHINOVARE Connect:
  - precios calculados en el servidor;
  - pedidos idempotentes;
  - pago alojado por el proveedor, solo en modo de prueba;
  - cada estado se muestra como es, sin éxitos fingidos.
