import type { Metadata } from 'next';
import { SignatureGuide } from '@/components/signature/SignatureGuide';
import { GUIDE } from '@/components/signature/copy';

export const metadata: Metadata = {
  title: { absolute: GUIDE.es.metaTitle },
  description: GUIDE.es.metaDescription,
  alternates: { canonical: '/signature', languages: { es: '/signature', en: '/en/signature' } },
};

export default function Page() {
  return <SignatureGuide lang="es" />;
}
