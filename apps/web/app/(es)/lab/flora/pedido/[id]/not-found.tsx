/** Receipt link with a wrong key, an unknown order or a reset demo database. Served with HTTP 404. */
export default function ReceiptNotFound() {
  return (
    <main className="flora flora-receipt">
      <a href="/lab/flora" className="flora-logo">
        Atelier <em>Flora</em>
      </a>
      <section>
        <h1 className="flora-title">Comprobante no disponible</h1>
        <p className="flora-sub">El enlace no es válido o el pedido ya no existe (la base de datos de esta demostración es temporal y se reinicia).</p>
        <p>
          <a className="flora-cta" href="/lab/flora">
            Volver a la tienda
          </a>
        </p>
      </section>
    </main>
  );
}
