import { LabFrame } from '@/components/lab/LabFrame';
import { FashionExperience } from '@/components/lab/fashion/FashionExperience';
import { labMetadata, labViewport } from '@/lib/lab/meta';

export const metadata = labMetadata('fashion', 'es');
export const viewport = labViewport('fashion');

export default function Page() {
  return (
    <LabFrame id="fashion" lang="es">
      <FashionExperience lang="es" />
    </LabFrame>
  );
}
