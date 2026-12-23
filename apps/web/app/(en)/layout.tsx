import type { Metadata, Viewport } from 'next';
import '@shinovare/design-system/css/signature.css';
import '../site.css';
import { fontClasses } from '../fonts';
import { PREPAINT_SCRIPT } from '../prepaint';
import { OG_IMAGE, SITE_URL } from '@/lib/site-url';

export const metadata: Metadata = {
  metadataBase: SITE_URL,
  title: { default: 'SHINOVARE GROUP — Beyond the ordinary', template: '%s · SHINOVARE' },
  description: 'Technology studio: digital experiences, multi-tenant platform, payments, administration and design with its own art direction.',
  applicationName: 'SHINOVARE',
  alternates: { canonical: '/en', languages: { es: '/es', en: '/en', 'x-default': '/en' } },
  openGraph: { type: 'website', siteName: 'SHINOVARE GROUP', locale: 'en_US', images: [OG_IMAGE] },
  twitter: { card: 'summary_large_image', images: [OG_IMAGE.url] },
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
