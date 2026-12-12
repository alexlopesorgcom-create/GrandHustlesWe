import type { Metadata } from 'next';
import { LabIndex } from '@/components/site/LabIndex';

export const metadata: Metadata = {
  title: 'Experience Lab',
  description: 'Try Atelier Flora, SHINOVARE Control and the SIGNATURE guide with fictional data, and see what is planned.',
  alternates: { canonical: '/en/lab', languages: { es: '/lab', en: '/en/lab' } },
};

export default function Page() {
  return <LabIndex lang="en" />;
}
