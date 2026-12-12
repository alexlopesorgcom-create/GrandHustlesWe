import type { Metadata } from 'next';
import { SignatureGuide } from '@/components/signature/SignatureGuide';
import { GUIDE } from '@/components/signature/copy';

export const metadata: Metadata = {
  title: { absolute: GUIDE.en.metaTitle },
  description: GUIDE.en.metaDescription,
  alternates: { canonical: '/en/signature', languages: { es: '/signature', en: '/en/signature' } },
};

export default function Page() {
  return <SignatureGuide lang="en" />;
}
