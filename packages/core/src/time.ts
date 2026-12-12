/**
 * Store time. Every business has an IANA time zone; times are shown and validated in that zone,
 * never in the server's (UTC) or the visitor's. That keeps server- and browser-rendered text
 * identical (no hydration mismatch) and makes "pickup at 10:00" mean 10:00 at the shop.
 */
export const STORE_TIME_ZONES: ReadonlyArray<{ id: string; label: string }> = [
  { id: 'America/New_York', label: 'Este de EE. UU. (Nueva York, Miami)' },
  { id: 'America/Chicago', label: 'Centro de EE. UU. (Chicago, Houston, Dallas)' },
  { id: 'America/Denver', label: 'Montaña de EE. UU. (Denver)' },
  { id: 'America/Phoenix', label: 'Arizona (Phoenix)' },
  { id: 'America/Los_Angeles', label: 'Pacífico de EE. UU. (Los Ángeles)' },
  { id: 'America/Anchorage', label: 'Alaska' },
  { id: 'Pacific/Honolulu', label: 'Hawái' },
  { id: 'America/Puerto_Rico', label: 'Puerto Rico' },
  { id: 'America/Santo_Domingo', label: 'República Dominicana' },
  { id: 'America/Mexico_City', label: 'México (Ciudad de México)' },
  { id: 'America/Tijuana', label: 'México (Tijuana)' },
  { id: 'America/Guatemala', label: 'Guatemala, El Salvador, Honduras' },
  { id: 'America/Costa_Rica', label: 'Costa Rica' },
  { id: 'America/Panama', label: 'Panamá' },
  { id: 'America/Bogota', label: 'Colombia' },
  { id: 'America/Lima', label: 'Perú' },
  { id: 'America/Caracas', label: 'Venezuela' },
  { id: 'America/Santiago', label: 'Chile' },
  { id: 'America/Argentina/Buenos_Aires', label: 'Argentina' },
  { id: 'Europe/Madrid', label: 'España (península)' },
  { id: 'UTC', label: 'UTC (sin configurar)' },
];

export function isTimeZone(tz: unknown): tz is string {
  if (typeof tz !== 'string' || !tz || tz.length > 64) return false;
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

const formatters = new Map<string, Intl.DateTimeFormat>();
function partsFormatter(tz: string): Intl.DateTimeFormat {
  let f = formatters.get(tz);
  if (!f) {
    f = new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' });
    formatters.set(tz, f);
  }
  return f;
}

export interface WallTime {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
}

/** Wall-clock fields of an instant in a zone. */
export function zonedParts(date: Date, tz: string): WallTime {
  const p: Record<string, number> = {};
  for (const x of partsFormatter(tz).formatToParts(date)) if (x.type !== 'literal') p[x.type] = Number(x.value);
  return { year: p.year!, month: p.month!, day: p.day!, hour: p.hour! % 24, minute: p.minute!, second: p.second! };
}

const pad = (n: number) => String(n).padStart(2, '0');
const wallKey = (w: Pick<WallTime, 'year' | 'month' | 'day' | 'hour' | 'minute'>) => `${w.year}-${pad(w.month)}-${pad(w.day)}T${pad(w.hour)}:${pad(w.minute)}`;

/** Offset of the zone from UTC at an instant, in ms (whole seconds). */
function offsetMs(ms: number, tz: string): number {
  const t = Math.floor(ms / 1000) * 1000;
  const p = zonedParts(new Date(t), tz);
  return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - t;
}

/** The instant as a "YYYY-MM-DDTHH:mm" wall time in `tz` (the format of <input type="datetime-local">). */
export function utcToZonedLocal(date: Date, tz: string): string {
  return wallKey(zonedParts(date, tz));
}

/**
 * A "YYYY-MM-DDTHH:mm" wall time in `tz` → the exact instant. A time that does not exist (the
 * spring-forward gap) moves past the gap; an ambiguous one (fall-back) takes its first occurrence.
 */
export function zonedToUtc(local: string, tz: string): Date {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(local);
  if (!m) throw new RangeError('Fecha y hora no válidas');
  const [y, mo, d, h, mi] = m.slice(1).map(Number) as [number, number, number, number, number];
  const guess = Date.UTC(y, mo - 1, d, h, mi);
  const candidates = [guess - offsetMs(guess, tz)];
  candidates.push(guess - offsetMs(candidates[0]!, tz));
  const exact = candidates.filter((t) => utcToZonedLocal(new Date(t), tz) === local);
  return new Date(exact.length ? Math.min(...exact) : Math.max(...candidates));
}

export function formatInZone(date: Date | string, tz: string, opts: Intl.DateTimeFormatOptions, locale = 'es-US'): string {
  return new Intl.DateTimeFormat(locale, { ...opts, timeZone: tz }).format(typeof date === 'string' ? new Date(date) : date);
}

/** Short zone name as people read it on a clock ("CST", "GMT-5"…), for labels next to times. */
export function zoneAbbreviation(tz: string, at: Date = new Date(), locale = 'en-US'): string {
  return new Intl.DateTimeFormat(locale, { timeZone: tz, timeZoneName: 'short' }).formatToParts(at).find((p) => p.type === 'timeZoneName')?.value ?? tz;
}

const minutesOf = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number) as [number, number];
  return h * 60 + m;
};

/** Is the instant inside the daily [open, close] window in the store's zone? `close` is the last slot. */
export function withinHours(date: Date, tz: string, hours: { open: string; close: string }): boolean {
  const p = zonedParts(date, tz);
  const m = p.hour * 60 + p.minute;
  return m >= minutesOf(hours.open) && m <= minutesOf(hours.close);
}

/**
 * The first bookable slot — at least `leadMinutes` from now, on a `step`-minute boundary and,
 * when hours are given, inside them — as a wall time in the store's zone (searches 14 days).
 */
export function nextSlot(nowMs: number, tz: string, leadMinutes: number, hours?: { open: string; close: string }, step = 30): string {
  const stepMs = step * 60_000;
  let t = Math.ceil((nowMs + leadMinutes * 60_000) / stepMs) * stepMs;
  if (hours) {
    for (let i = 0; i < (14 * 24 * 60) / step && !withinHours(new Date(t), tz, hours); i++) t += stepMs;
  }
  return utcToZonedLocal(new Date(t), tz);
}
