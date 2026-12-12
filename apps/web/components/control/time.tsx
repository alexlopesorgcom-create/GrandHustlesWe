'use client';

import { createContext, useContext, useMemo, type ReactNode } from 'react';
import { formatInZone, zoneAbbreviation } from '@shinovare/core/client';

const StoreTimeContext = createContext('UTC');

export function StoreTimeProvider({ timeZone, children }: { timeZone: string; children: ReactNode }) {
  return <StoreTimeContext.Provider value={timeZone}>{children}</StoreTimeContext.Provider>;
}

/**
 * Formatters bound to the business's time zone. The server and the browser produce the same text
 * (no hydration mismatch), and everyone in the business reads the shop's clock.
 */
export function useStoreTime() {
  const tz = useContext(StoreTimeContext);
  return useMemo(
    () => ({
      tz,
      zone: zoneAbbreviation(tz),
      dateTime: (d: Date | string) => formatInZone(d, tz, { dateStyle: 'medium', timeStyle: 'short' }),
      date: (d: Date | string) => formatInZone(d, tz, { dateStyle: 'medium' }),
      time: (d: Date | string, seconds = false) => formatInZone(d, tz, { hour: 'numeric', minute: '2-digit', ...(seconds ? { second: '2-digit' } : {}) }),
      format: (d: Date | string, opts: Intl.DateTimeFormatOptions, locale?: string) => formatInZone(d, tz, opts, locale),
    }),
    [tz],
  );
}
