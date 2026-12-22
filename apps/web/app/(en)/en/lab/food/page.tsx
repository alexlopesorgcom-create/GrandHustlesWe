import { LabFrame } from '@/components/lab/LabFrame';
import { FoodExperience } from '@/components/lab/food/FoodExperience';
import { labMetadata, labViewport } from '@/lib/lab/meta';

export const metadata = labMetadata('food', 'en');
export const viewport = labViewport('food');

export default function Page() {
  return (
    <LabFrame id="food" lang="en">
      <FoodExperience lang="en" />
    </LabFrame>
  );
}
