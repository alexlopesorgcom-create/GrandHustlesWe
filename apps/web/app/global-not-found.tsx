import type { Metadata } from 'next';
import '@shinovare/design-system/css/signature.css';
import './site.css';
import { fontClasses } from './fonts';

export const metadata: Metadata = { title: '404 — SHINOVARE', description: 'Página no encontrada.' };

export default function GlobalNotFound() {
  return (
    <html lang="es" data-theme="obsidian" className={fontClasses}>
      <body>
        <main className="site-404">
          <p className="shv-eyebrow">404 — FUERA DEL MAPA</p>
          <h1 className="shv-display-m">Esta página no existe.</h1>
          <p className="shv-body-l" style={{ color: 'var(--ink-muted)' }}>
            Puede que el enlace haya cambiado. / This page does not exist.
          </p>
          <p style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
            <a className="shv-btn" data-variant="primary" data-size="m" href="/">
              <span className="shv-btn__face">Volver al inicio</span>
            </a>
            <a className="shv-btn" data-variant="secondary" data-size="m" href="/en">
              <span className="shv-btn__face">English home</span>
            </a>
          </p>
        </main>
      </body>
    </html>
  );
}
