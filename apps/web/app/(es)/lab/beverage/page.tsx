import { LabFrame } from '@/components/lab/LabFrame';
import { BeverageExperience } from '@/components/lab/beverage/BeverageExperience';
import { labMetadata, labViewport } from '@/lib/lab/meta';

export const metadata = labMetadata('beverage', 'es');
export const viewport = labViewport('beverage');

export default function Page() {
  return (
    <LabFrame id="beverage" lang="es">
      <BeverageExperience lang="es" />
    </LabFrame>
  );
}
