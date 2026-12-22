import { LabFrame } from '@/components/lab/LabFrame';
import { BeautyExperience } from '@/components/lab/beauty/BeautyExperience';
import { labMetadata, labViewport } from '@/lib/lab/meta';

export const metadata = labMetadata('beauty', 'en');
export const viewport = labViewport('beauty');

export default function Page() {
  return (
    <LabFrame id="beauty" lang="en">
      <BeautyExperience lang="en" />
    </LabFrame>
  );
}
