import type { Metadata, Viewport } from 'next';
import './flora.css';
import { fraunces } from './fonts';

export const metadata: Metadata = {
  title: 'Atelier Flora — ramos a medida (demostración)',
  description: 'Compón un ramo tallo a tallo: inventario real de prueba, envolturas, listones y pedidos. Tienda ficticia creada por SHINOVARE.',
  robots: { index: false },
};
export const viewport: Viewport = { themeColor: '#f5f1ea' };

export default function FloraLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className={fraunces.variable} data-theme="porcelain">
      {children}
    </div>
  );
}
