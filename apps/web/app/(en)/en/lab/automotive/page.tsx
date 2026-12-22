import { LabFrame } from '@/components/lab/LabFrame';
import { AutomotiveExperience } from '@/components/lab/automotive/AutomotiveExperience';
import { labMetadata, labViewport } from '@/lib/lab/meta';

export const metadata = labMetadata('automotive', 'en');
export const viewport = labViewport('automotive');

export default function Page() {
  return (
    <LabFrame id="automotive" lang="en">
      <AutomotiveExperience lang="en" />
    </LabFrame>
  );
}
