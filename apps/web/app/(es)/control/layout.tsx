import type { Metadata } from 'next';
import './control.css';

export const metadata: Metadata = {
  title: { default: 'SHINOVARE Control', template: '%s · SHINOVARE Control' },
  description: 'Administración de negocios en la plataforma SHINOVARE.',
  robots: { index: false, follow: false },
};

export default function ControlLayout({ children }: { children: React.ReactNode }) {
  return children;
}
