import type { Metadata } from 'next';
import { LabIndex } from '@/components/site/LabIndex';

export const metadata: Metadata = {
  title: 'Experience Lab',
  description: 'Prueba Atelier Flora, SHINOVARE Control y la guía SIGNATURE con datos ficticios, y consulta qué está planificado.',
  alternates: { canonical: '/lab', languages: { es: '/lab', en: '/en/lab' } },
};

export default function Page() {
  return <LabIndex lang="es" />;
}
