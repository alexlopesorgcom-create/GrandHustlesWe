import { headers } from 'next/headers';
import { Shell } from '@/components/control/Shell';
import { requireControl, shellData } from '@/lib/server/control';

export const dynamic = 'force-dynamic';

export default async function ControlAppLayout({ children }: { children: React.ReactNode }) {
  // The layout and the page check the session in parallel; whichever redirects first must keep the
  // destination, so the layout uses the real path (set by proxy.ts; validated again on the login page).
  const path = (await headers()).get('x-shv-path') ?? '/control';
  const page = await requireControl(/^\/control(\/[a-z0-9/-]*)?$/.test(path) ? path : '/control');
  return <Shell data={await shellData(page)}>{children}</Shell>;
}
