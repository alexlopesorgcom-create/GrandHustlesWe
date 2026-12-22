import type { Lang } from '@/lib/content/site';

/** Times of day for the Lab's demos: minutes from midnight, in the visitor's own time zone. */

const pad = (n: number) => String(n).padStart(2, '0');

/** "2026-12-22": a calendar day, for keys and seeds. */
export const dateKey = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

/** "09:30". */
export const clock = (minutes: number) => `${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}`;

/** The time as the page shows it: 24-hour in Spanish, 12-hour in English. */
export function timeLabel(minutes: number, lang: Lang): string {
  if (lang === 'es') return clock(minutes);
  return new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit' }).format(new Date(2000, 0, 1, Math.floor(minutes / 60), minutes % 60));
}

/** Minutes from midnight of a date. */
export const minutesOf = (d: Date) => d.getHours() * 60 + d.getMinutes();

/** FNV-1a: a stable number from a text, for demo codes and seeds. */
export function hash(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}
