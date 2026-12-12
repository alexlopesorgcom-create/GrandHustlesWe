import type { Metadata, Viewport } from 'next';
import '@shinovare/design-system/css/signature.css';
import '../site.css';
import { fontClasses } from '../fonts';
import { PREPAINT_SCRIPT } from '../prepaint';

export const metadata: Metadata = {
  metadataBase: new URL(process.env.SHINOVARE_SITE_URL ?? 'http://localhost:3000'),
  title: { default: 'SHINOVARE GROUP — Beyond the ordinary', template: '%s · SHINOVARE' },
  description: 'Technology studio: digital experiences, multi-tenant platform, payments, administration and design with its own art direction.',
  applicationName: 'SHINOVARE',
  alternates: { canonical: '/en', languages: { es: '/', en: '/en' } },
  openGraph: { type: 'website', siteName: 'SHINOVARE GROUP', locale: 'en_US' },
};

export const viewport: Viewport = { themeColor: '#060709', colorScheme: 'dark light', width: 'device-width', initialScale: 1 };

export default function RootLayoutEn({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" data-theme="obsidian" className={fontClasses} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: PREPAINT_SCRIPT }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
