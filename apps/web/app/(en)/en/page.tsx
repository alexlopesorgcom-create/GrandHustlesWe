import type { Metadata } from 'next';
import { HomePage } from '@/components/site/HomePage';

export const metadata: Metadata = { title: { absolute: 'SHINOVARE GROUP — Beyond the ordinary' } };

export default function Page() {
  return <HomePage lang="en" />;
}
