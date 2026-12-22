import { LabFrame } from '@/components/lab/LabFrame';
import { BeverageExperience } from '@/components/lab/beverage/BeverageExperience';
import { labMetadata, labViewport } from '@/lib/lab/meta';

export const metadata = labMetadata('beverage', 'en');
export const viewport = labViewport('beverage');

export default function Page() {
  return (
    <LabFrame id="beverage" lang="en">
      <BeverageExperience lang="en" />
    </LabFrame>
  );
}
