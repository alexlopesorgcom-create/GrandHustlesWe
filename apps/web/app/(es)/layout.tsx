import type { Metadata, Viewport } from 'next';
import '@shinovare/design-system/css/signature.css';
import '../site.css';
import { fontClasses } from '../fonts';
import { PREPAINT_SCRIPT } from '../prepaint';

export const metadata: Metadata = {
  metadataBase: new URL(process.env.SHINOVARE_SITE_URL ?? 'http://localhost:3000'),
  title: { default: 'SHINOVARE GROUP — Beyond the ordinary', template: '%s · SHINOVARE' },
  description: 'Estudio de tecnología: experiencias digitales, plataforma multiempresa, pagos, administración y diseño con dirección de arte propia.',
  applicationName: 'SHINOVARE',
  alternates: { canonical: '/', languages: { es: '/', en: '/en' } },
  openGraph: { type: 'website', siteName: 'SHINOVARE GROUP', locale: 'es_US' },
};

export const viewport: Viewport = { themeColor: '#060709', colorScheme: 'dark light', width: 'device-width', initialScale: 1 };

export default function RootLayoutEs({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es" data-theme="obsidian" className={fontClasses} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: PREPAINT_SCRIPT }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
