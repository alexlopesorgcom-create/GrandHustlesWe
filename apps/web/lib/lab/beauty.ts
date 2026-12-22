import type { Lang } from '@/lib/content/site';
import { dateKey, hash, timeLabel } from './time';

/**
 * Barro, a fictional ritual studio for the Experience Lab. Rituals, prices, the people and their
 * diaries are invented; nothing is booked or sent, and the page says so.
 */

export const RITUALS = ['face', 'body', 'hands', 'scalp'] as const;
export type RitualId = (typeof RITUALS)[number];

export const STEP_KINDS = ['prep', 'exfoliate', 'mask', 'massage', 'finish'] as const;
export type StepKind = (typeof STEP_KINDS)[number];

export interface StepSpec {
  id: string;
  kind: StepKind;
  minutes: number;
}

export const RITUAL: Record<RitualId, { price: number; steps: StepSpec[] }> = {
  face: {
    price: 9500,
    steps: [
      { id: 'cleanse', kind: 'prep', minutes: 10 },
      { id: 'exfoliate', kind: 'exfoliate', minutes: 10 },
      { id: 'mask', kind: 'mask', minutes: 15 },
      { id: 'massage', kind: 'massage', minutes: 15 },
      { id: 'serum', kind: 'finish', minutes: 5 },
    ],
  },
  body: {
    price: 15000,
    steps: [
      { id: 'scrub', kind: 'exfoliate', minutes: 15 },
      { id: 'wrap', kind: 'mask', minutes: 20 },
      { id: 'shower', kind: 'prep', minutes: 10 },
      { id: 'massage', kind: 'massage', minutes: 25 },
    ],
  },
  hands: {
    price: 6000,
    steps: [
      { id: 'soak', kind: 'prep', minutes: 10 },
      { id: 'exfoliate', kind: 'exfoliate', minutes: 10 },
      { id: 'mask', kind: 'mask', minutes: 10 },
      { id: 'massage', kind: 'massage', minutes: 10 },
      { id: 'nails', kind: 'finish', minutes: 10 },
    ],
  },
  scalp: {
    price: 8500,
    steps: [
      { id: 'diagnosis', kind: 'prep', minutes: 5 },
      { id: 'exfoliate', kind: 'exfoliate', minutes: 10 },
      { id: 'mask', kind: 'mask', minutes: 15 },
      { id: 'massage', kind: 'massage', minutes: 15 },
      { id: 'wash', kind: 'finish', minutes: 15 },
    ],
  },
};

export const EXTRAS = ['eyes', 'guasha', 'cranial', 'feet', 'gloss', 'infusion'] as const;
export type ExtraId = (typeof EXTRAS)[number];

export const EXTRA: Record<ExtraId, { minutes: number; price: number; rituals: RitualId[]; after: string; kind: StepKind }> = {
  eyes: { minutes: 10, price: 1500, rituals: ['face'], after: 'mask', kind: 'mask' },
  guasha: { minutes: 10, price: 2000, rituals: ['face'], after: 'massage', kind: 'massage' },
  cranial: { minutes: 10, price: 1500, rituals: ['face', 'body', 'hands'], after: 'massage', kind: 'massage' },
  feet: { minutes: 15, price: 2500, rituals: ['body', 'hands'], after: 'massage', kind: 'massage' },
  gloss: { minutes: 10, price: 2000, rituals: ['scalp'], after: 'mask', kind: 'mask' },
  infusion: { minutes: 10, price: 0, rituals: ['face', 'body', 'hands', 'scalp'], after: 'end', kind: 'finish' },
};

/** The room is prepared between appointments; availability counts it, the bill does not. */
export const BUFFER = 15;
export const SLOT_STEP = 15;
/** Requests at least an hour ahead. */
export const MIN_LEAD = 60;
/** The dial is two hours around. */
export const DIAL_MINUTES = 120;

export const extrasFor = (ritual: RitualId) => EXTRAS.filter((e) => EXTRA[e].rituals.includes(ritual));

/** Keeps the extras that apply to the ritual, in the studio's order. */
export const validExtras = (ritual: RitualId, extras: readonly ExtraId[]) => EXTRAS.filter((e) => extras.includes(e) && EXTRA[e].rituals.includes(ritual));

export function toggleExtra(ritual: RitualId, extras: readonly ExtraId[], id: ExtraId): ExtraId[] {
  if (!EXTRA[id].rituals.includes(ritual)) return [...extras];
  const next = extras.includes(id) ? extras.filter((e) => e !== id) : [...extras, id];
  return validExtras(ritual, next);
}

export interface Step {
  /** Unique within the ritual: a base step, or `x-<extra>`. */
  id: string;
  kind: StepKind;
  minutes: number;
  start: number;
  extra: ExtraId | null;
}

/** The ritual in order, with each extra after the step it follows. */
export function ritualSteps(ritual: RitualId, extras: readonly ExtraId[]): Step[] {
  const chosen = validExtras(ritual, extras);
  const out: Step[] = [];
  let t = 0;
  const push = (id: string, kind: StepKind, minutes: number, extra: ExtraId | null) => {
    out.push({ id, kind, minutes, start: t, extra });
    t += minutes;
  };
  for (const s of RITUAL[ritual].steps) {
    push(s.id, s.kind, s.minutes, null);
    for (const e of chosen) if (EXTRA[e].after === s.id) push(`x-${e}`, EXTRA[e].kind, EXTRA[e].minutes, e);
  }
  for (const e of chosen) if (EXTRA[e].after === 'end') push(`x-${e}`, EXTRA[e].kind, EXTRA[e].minutes, e);
  return out;
}

export const ritualMinutes = (ritual: RitualId, extras: readonly ExtraId[]) => ritualSteps(ritual, extras).reduce((n, s) => n + s.minutes, 0);
export const ritualPrice = (ritual: RitualId, extras: readonly ExtraId[]) => validExtras(ritual, extras).reduce((n, e) => n + EXTRA[e].price, RITUAL[ritual].price);

/* Opening hours and the people (fictional). Days: 0 Sunday … 6 Saturday; minutes from midnight. */

type Week = Record<number, readonly [number, number] | null>;

export const STUDIO: Week = { 0: [600, 900], 1: null, 2: [600, 1140], 3: [600, 1140], 4: [600, 1140], 5: [600, 1140], 6: [600, 1140] };

export const PROS = ['lucia', 'noa', 'ines'] as const;
export type ProId = (typeof PROS)[number];
export type ProChoice = ProId | 'any';

export const PRO_NAME: Record<ProId, string> = { lucia: 'Lucía', noa: 'Noa', ines: 'Inés' };

export const PRO_HOURS: Record<ProId, Week> = {
  lucia: { 0: null, 1: null, 2: [600, 1080], 3: [600, 1080], 4: [600, 1080], 5: [600, 1080], 6: [600, 1080] },
  noa: { 0: [600, 900], 1: null, 2: null, 3: [660, 1140], 4: [660, 1140], 5: [660, 1140], 6: [660, 1140] },
  ines: { 0: [600, 900], 1: null, 2: [720, 1140], 3: null, 4: [720, 1140], 5: [720, 1140], 6: [600, 960] },
};

/** Seeded numbers in [0, 1), so a day's diary is the same on every visit and in every test. */
function seeded(seed: number) {
  let s = seed >>> 0 || 1;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/**
 * The appointments a person already has that day: fictional, but stable for a date. They never
 * overlap and always leave the room's preparation time between them.
 */
export function busy(pro: ProId, date: Date): Array<[number, number]> {
  const shift = PRO_HOURS[pro][date.getDay()];
  if (!shift) return [];
  const [open, close] = shift;
  const random = seeded(hash(`${dateKey(date)}|${pro}`));
  const out: Array<[number, number]> = [];
  let cursor = open + Math.floor(random() * 4) * SLOT_STEP;
  while (out.length < 3) {
    const length = [45, 60, 60, 75][Math.floor(random() * 4)]!;
    if (cursor + length > close) break;
    if (random() < 0.42) {
      out.push([cursor, cursor + length]);
      cursor += length + BUFFER + Math.floor(random() * 6) * SLOT_STEP;
    } else {
      cursor += (2 + Math.floor(random() * 4)) * SLOT_STEP;
    }
  }
  return out;
}

/** Whether `minutes` from `start` fit around the person's appointments, room preparation included. */
export function fits(blocks: ReadonlyArray<readonly [number, number]>, start: number, minutes: number) {
  const end = start + minutes;
  return !blocks.some(([b0, b1]) => start < b1 + BUFFER && end + BUFFER > b0);
}

/**
 * Times a person can start a ritual of `minutes` that day: inside their shift, finished by its
 * end, with the room's preparation before and after their other appointments, and (today) at
 * least an hour from now. `now` is minutes from midnight when the date is today, else null.
 */
export function freeStarts(pro: ProId, date: Date, minutes: number, now: number | null): number[] {
  const shift = PRO_HOURS[pro][date.getDay()];
  if (!shift) return [];
  const [open, close] = shift;
  const blocks = busy(pro, date);
  const out: number[] = [];
  for (let s = open; s + minutes <= close; s += SLOT_STEP) {
    if (now !== null && s < now + MIN_LEAD) continue;
    if (fits(blocks, s, minutes)) out.push(s);
  }
  return out;
}

/** For "anyone": every time someone is free, with the first person free then. */
export function anyStarts(date: Date, minutes: number, now: number | null): Array<{ start: number; pro: ProId }> {
  const byStart = new Map<number, ProId>();
  for (const pro of PROS) for (const s of freeStarts(pro, date, minutes, now)) if (!byStart.has(s)) byStart.set(s, pro);
  return [...byStart.entries()].sort((a, b) => a[0] - b[0]).map(([start, pro]) => ({ start, pro }));
}

export interface BookingDay {
  key: string;
  date: Date;
  /** Days from today. */
  offset: number;
}

/** The next `count` days the studio opens, today included. */
export function bookingDays(now: Date, count = 6): BookingDay[] {
  const out: BookingDay[] = [];
  for (let offset = 0; offset < 21 && out.length < count; offset++) {
    const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset);
    if (STUDIO[date.getDay()]) out.push({ key: dateKey(date), date, offset });
  }
  return out;
}

export function requestCode(ritual: RitualId, extras: readonly ExtraId[], pro: ProId, day: string, start: number): string {
  return `B-${String(hash(`${ritual}|${validExtras(ritual, extras).join(',')}|${pro}|${day}|${start}`) % 10000).padStart(4, '0')}`;
}

/* Copy */

type Copy = {
  rituals: Record<RitualId, { name: string; line: string }>;
  steps: Record<string, string>;
  extras: Record<ExtraId, string>;
  kinds: Record<StepKind, string>;
  ritual: string;
  extrasTitle: string;
  extrasHint: string;
  stepsTitle: string;
  pro: string;
  any: string;
  day: string;
  time: string;
  today: string;
  tomorrow: string;
  noSlots: string;
  closedHint: string;
  buffer: string;
  bufferNote: string;
  extra: string;
  free: string;
  min: (n: number) => string;
  total: string;
  priceNote: string;
  request: string;
  needSlot: string;
  requested: (when: string) => string;
  slotGone: string;
  requestTitle: string;
  demoLine: string;
  cardNote: string;
  change: string;
  with: (name: string) => string;
  assigned: (name: string) => string;
  schedule: string;
  scheduleNote: string;
  booked: string;
  offShift: string;
  now: string;
  yours: string;
  dial: (minutes: number, steps: number) => string;
  ends: (time: string) => string;
  card: {
    ritual: string;
    extras: string;
    none: string;
    when: string;
    length: string;
    with: string;
    total: string;
  };
};

export const BEAUTY_COPY: Record<Lang, Copy> = {
  es: {
    rituals: {
      face: { name: 'Ritual de rostro', line: 'Arcilla rosa, masaje facial y sérum.' },
      body: { name: 'Ritual corporal', line: 'Sal, envoltura de barro mineral y masaje con aceite.' },
      hands: { name: 'Ritual de manos', line: 'Baño tibio, mascarilla de arcilla y cuidado de uñas.' },
      scalp: { name: 'Ritual capilar', line: 'Diagnóstico, arcilla verde y masaje craneal.' },
    },
    steps: {
      cleanse: 'Limpieza doble',
      exfoliate: 'Exfoliación suave',
      mask: 'Mascarilla de arcilla',
      massage: 'Masaje',
      serum: 'Sérum y protección',
      scrub: 'Exfoliación de sal',
      wrap: 'Envoltura de barro mineral',
      shower: 'Ducha tibia',
      soak: 'Baño de manos',
      nails: 'Cuidado de uñas',
      diagnosis: 'Diagnóstico',
      wash: 'Lavado y secado',
    },
    extras: { eyes: 'Contorno de ojos', guasha: 'Gua sha', cranial: 'Masaje craneal', feet: 'Ritual de pies', gloss: 'Tratamiento de brillo', infusion: 'Infusión de cierre' },
    kinds: { prep: 'Preparación', exfoliate: 'Exfoliación', mask: 'Mascarilla', massage: 'Masaje', finish: 'Cierre' },
    ritual: 'Ritual',
    extrasTitle: 'Extras',
    extrasHint: 'Cada extra añade su paso y su tiempo al ritual.',
    stepsTitle: 'Tu ritual, paso a paso',
    pro: 'Con quién',
    any: 'Cualquiera',
    day: 'Día',
    time: 'Hora',
    today: 'Hoy',
    tomorrow: 'Mañana',
    noSlots: 'Ese día no queda un hueco tan largo. Prueba otro día, otra persona o quita un extra.',
    closedHint: 'Lunes cerrado.',
    buffer: 'Preparación de la sala',
    bufferNote: 'Entre una cita y otra la sala se prepara 15 minutos. Los horarios ya lo descuentan y no se cobra.',
    extra: 'Extra',
    free: 'Sin coste',
    min: (n) => `${n} min`,
    total: 'Total',
    priceNote: 'Precios de demostración. Se pagaría en el estudio: aquí no se cobra nada.',
    request: 'Solicitar cita',
    needSlot: 'Elige un horario para solicitar la cita.',
    requested: (when) => `Solicitud preparada para ${when}. En esta demostración no se reserva ni se envía.`,
    slotGone: 'El horario que elegiste ya pasó o dejó de estar libre. Elige otro.',
    requestTitle: 'Solicitud de cita',
    demoLine: 'Demostración · no se reserva ni se envía',
    cardNote: 'Así llegaría la solicitud al estudio, que la confirmaría. En esta demostración no sale de tu navegador.',
    change: 'Cambiar la solicitud',
    with: (name) => `con ${name}`,
    assigned: (name) => `Te atendería ${name}, libre a esa hora.`,
    schedule: 'Agenda del día',
    scheduleNote: 'Agenda de demostración: las citas ocupadas son ficticias.',
    booked: 'Ocupado',
    offShift: 'Fuera de turno',
    now: 'Ahora',
    yours: 'Tu ritual',
    dial: (minutes, steps) => `Ritual de ${minutes} minutos en ${steps} pasos, más 15 minutos de preparación de la sala.`,
    ends: (time) => `termina a las ${time}`,
    card: { ritual: 'Ritual', extras: 'Extras', none: 'Ninguno', when: 'Cuándo', length: 'Duración', with: 'Con', total: 'Total' },
  },
  en: {
    rituals: {
      face: { name: 'Face ritual', line: 'Pink clay, facial massage and serum.' },
      body: { name: 'Body ritual', line: 'Salt, a mineral mud wrap and an oil massage.' },
      hands: { name: 'Hand ritual', line: 'A warm soak, a clay mask and nail care.' },
      scalp: { name: 'Scalp ritual', line: 'Diagnosis, green clay and a head massage.' },
    },
    steps: {
      cleanse: 'Double cleanse',
      exfoliate: 'Gentle exfoliation',
      mask: 'Clay mask',
      massage: 'Massage',
      serum: 'Serum and protection',
      scrub: 'Salt scrub',
      wrap: 'Mineral mud wrap',
      shower: 'Warm shower',
      soak: 'Hand soak',
      nails: 'Nail care',
      diagnosis: 'Diagnosis',
      wash: 'Wash and dry',
    },
    extras: { eyes: 'Eye contour', guasha: 'Gua sha', cranial: 'Head massage', feet: 'Foot ritual', gloss: 'Gloss treatment', infusion: 'Closing infusion' },
    kinds: { prep: 'Preparation', exfoliate: 'Exfoliation', mask: 'Mask', massage: 'Massage', finish: 'Finish' },
    ritual: 'Ritual',
    extrasTitle: 'Extras',
    extrasHint: 'Each extra adds its step and its time to the ritual.',
    stepsTitle: 'Your ritual, step by step',
    pro: 'With',
    any: 'Anyone',
    day: 'Day',
    time: 'Time',
    today: 'Today',
    tomorrow: 'Tomorrow',
    noSlots: 'No gap that long is left that day. Try another day, another person or drop an extra.',
    closedHint: 'Closed on Mondays.',
    buffer: 'Room preparation',
    bufferNote: 'The room is prepared for 15 minutes between appointments. The times already allow for it, and it is not charged.',
    extra: 'Extra',
    free: 'No charge',
    min: (n) => `${n} min`,
    total: 'Total',
    priceNote: 'Demo prices. You would pay at the studio: nothing is charged here.',
    request: 'Request appointment',
    needSlot: 'Choose a time to request the appointment.',
    requested: (when) => `Request ready for ${when}. In this demo nothing is booked or sent.`,
    slotGone: 'The time you chose has passed or is no longer free. Choose another.',
    requestTitle: 'Appointment request',
    demoLine: 'Demo · not booked or sent',
    cardNote: 'This is how the request would reach the studio, which would confirm it. In this demo it never leaves your browser.',
    change: 'Change the request',
    with: (name) => `with ${name}`,
    assigned: (name) => `${name} would see you; they are free then.`,
    schedule: 'The day’s diary',
    scheduleNote: 'Demo diary: the booked appointments are fictional.',
    booked: 'Booked',
    offShift: 'Off shift',
    now: 'Now',
    yours: 'Your ritual',
    dial: (minutes, steps) => `A ${minutes}-minute ritual in ${steps} steps, plus 15 minutes of room preparation.`,
    ends: (time) => `ends at ${time}`,
    card: { ritual: 'Ritual', extras: 'Extras', none: 'None', when: 'When', length: 'Length', with: 'With', total: 'Total' },
  },
};

/** The day's tab: Hoy, Mañana or the weekday, with the date underneath. */
export function dayParts(day: BookingDay, lang: Lang): { name: string; date: string } {
  const t = BEAUTY_COPY[lang];
  const locale = lang === 'es' ? 'es-MX' : 'en-US';
  const weekday = new Intl.DateTimeFormat(locale, { weekday: 'short' }).format(day.date).replace('.', '');
  const name = day.offset === 0 ? t.today : day.offset === 1 ? t.tomorrow : weekday.charAt(0).toUpperCase() + weekday.slice(1);
  return { name, date: String(day.date.getDate()) };
}

/** "jueves 24 de diciembre, 11:30–12:55" / "Thursday, December 24, 11:30 AM–12:55 PM". */
export function whenLabel(day: BookingDay, start: number, minutes: number, lang: Lang): string {
  const date = new Intl.DateTimeFormat(lang === 'es' ? 'es-MX' : 'en-US', { weekday: 'long', day: 'numeric', month: 'long' }).format(day.date);
  return `${date}, ${timeLabel(start, lang)}–${timeLabel(start + minutes, lang)}`;
}
