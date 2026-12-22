import { LabFrame } from '@/components/lab/LabFrame';
import { AutomotiveExperience } from '@/components/lab/automotive/AutomotiveExperience';
import { labMetadata, labViewport } from '@/lib/lab/meta';

export const metadata = labMetadata('automotive', 'es');
export const viewport = labViewport('automotive');

export default function Page() {
  return (
    <LabFrame id="automotive" lang="es">
      <AutomotiveExperience lang="es" />
    </LabFrame>
  );
}
