import type { Metadata } from 'next';
import '@shinovare/design-system/css/signature.css';
import './site.css';
import { fontClasses } from './fonts';

export const metadata: Metadata = { title: '404 — SHINOVARE', description: 'Page not found. Página no encontrada.' };

export default function GlobalNotFound() {
  return (
    <html lang="en" data-theme="obsidian" className={fontClasses}>
      <body>
        <main className="site-404">
          <p className="shv-eyebrow">404 — OFF THE MAP</p>
          <h1 className="shv-display-m">This page does not exist.</h1>
          <p className="shv-body-l" style={{ color: 'var(--ink-muted)' }}>
            The link may have changed. / <span lang="es">Esta página no existe: puede que el enlace haya cambiado.</span>
          </p>
          <p style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
            <a className="shv-btn" data-variant="primary" data-size="m" href="/en">
              <span className="shv-btn__face">Back to home</span>
            </a>
            <a className="shv-btn" data-variant="secondary" data-size="m" href="/es" hrefLang="es" lang="es">
              <span className="shv-btn__face">Volver al inicio</span>
            </a>
          </p>
        </main>
      </body>
    </html>
  );
}
