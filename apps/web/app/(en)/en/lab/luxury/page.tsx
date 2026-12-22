import { LabFrame } from '@/components/lab/LabFrame';
import { LuxuryExperience } from '@/components/lab/luxury/LuxuryExperience';
import { labMetadata, labViewport } from '@/lib/lab/meta';

export const metadata = labMetadata('luxury', 'en');
export const viewport = labViewport('luxury');

export default function Page() {
  return (
    <LabFrame id="luxury" lang="en">
      <LuxuryExperience lang="en" />
    </LabFrame>
  );
}
