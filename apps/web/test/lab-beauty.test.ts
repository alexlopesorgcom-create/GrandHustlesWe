import { describe, expect, it } from 'vitest';
import {
  BEAUTY_COPY,
  BUFFER,
  DIAL_MINUTES,
  EXTRA,
  EXTRAS,
  MIN_LEAD,
  PROS,
  PRO_HOURS,
  RITUAL,
  RITUALS,
  STEP_KINDS,
  anyStarts,
  bookingDays,
  busy,
  extrasFor,
  fits,
  freeStarts,
  requestCode,
  ritualMinutes,
  ritualPrice,
  ritualSteps,
  toggleExtra,
  validExtras,
  whenLabel,
} from '../lib/lab/beauty';

/** A fixed week: Monday 21 December 2026 to Sunday 3 January 2027, local time. */
const day = (d: number) => new Date(2026, 11, d);

describe('Barro rituals (Experience Lab, fictional studio)', () => {
  it('adds each extra after the step it follows and grows the ritual', () => {
    expect(ritualMinutes('face', [])).toBe(55);
    expect(ritualPrice('face', [])).toBe(9500);
    const steps = ritualSteps('face', ['infusion', 'cranial', 'guasha', 'eyes']);
    expect(steps.map((s) => s.id)).toEqual(['cleanse', 'exfoliate', 'mask', 'x-eyes', 'massage', 'x-guasha', 'x-cranial', 'serum', 'x-infusion']);
    // Each step starts where the previous one ends.
    steps.forEach((s, i) => expect(s.start).toBe(i ? steps[i - 1]!.start + steps[i - 1]!.minutes : 0));
    expect(ritualMinutes('face', ['eyes', 'guasha', 'cranial', 'infusion'])).toBe(95);
    expect(ritualPrice('face', ['eyes', 'guasha', 'infusion'])).toBe(9500 + 1500 + 2000);
  });

  it('only keeps extras that belong to the ritual', () => {
    expect(toggleExtra('scalp', [], 'feet')).toEqual([]);
    expect(toggleExtra('body', ['infusion'], 'feet')).toEqual(['feet', 'infusion']);
    expect(toggleExtra('body', ['feet', 'infusion'], 'feet')).toEqual(['infusion']);
    expect(validExtras('scalp', ['feet', 'infusion', 'gloss'])).toEqual(['gloss', 'infusion']);
    expect(extrasFor('hands')).toEqual(['cranial', 'feet', 'infusion']);
  });

  it('fits every ritual, all its extras and the room preparation on the two-hour dial', () => {
    for (const r of RITUALS) {
      expect(ritualMinutes(r, extrasFor(r)) + BUFFER).toBeLessThanOrEqual(DIAL_MINUTES);
      for (const s of RITUAL[r].steps) expect(STEP_KINDS).toContain(s.kind);
    }
    for (const e of EXTRAS) expect(EXTRA[e].minutes).toBeGreaterThan(0);
  });

  it('gives each person a stable diary that never overlaps and leaves room to prepare', () => {
    for (let d = 21; d <= 31; d++) {
      for (const pro of PROS) {
        const blocks = busy(pro, day(d));
        expect(busy(pro, day(d))).toEqual(blocks);
        const shift = PRO_HOURS[pro][day(d).getDay()];
        if (!shift) {
          expect(blocks).toEqual([]);
          continue;
        }
        blocks.forEach(([a, b], i) => {
          expect(a).toBeGreaterThanOrEqual(shift[0]);
          expect(b).toBeLessThanOrEqual(shift[1]);
          if (i) expect(a - blocks[i - 1]![1]).toBeGreaterThanOrEqual(BUFFER);
        });
      }
    }
  });

  it('offers only times that fit the ritual, its preparation and the shift', () => {
    let offered = 0;
    for (let d = 22; d <= 31; d++) {
      for (const pro of PROS) {
        const shift = PRO_HOURS[pro][day(d).getDay()];
        const blocks = busy(pro, day(d));
        const short = freeStarts(pro, day(d), 55, null);
        const long = freeStarts(pro, day(d), 105, null);
        for (const s of long) {
          expect(s + 105).toBeLessThanOrEqual(shift![1]);
          for (const [a, b] of blocks) expect(s + 105 + BUFFER <= a || s >= b + BUFFER).toBe(true);
          // A longer ritual can only start when a shorter one also could.
          expect(short).toContain(s);
        }
        offered += short.length;
      }
    }
    expect(offered).toBeGreaterThan(100);
    expect(fits([[600, 660]], 675, 30)).toBe(true);
    expect(fits([[600, 660]], 670, 30)).toBe(false);
    // Ending 15 minutes before the next appointment is exactly enough; ten is not.
    expect(fits([[700, 760]], 630, 55)).toBe(true);
    expect(fits([[700, 760]], 635, 55)).toBe(false);
  });

  it('keeps an hour of notice today, and anyone means the first person free', () => {
    const now = 13 * 60 + 7;
    for (const pro of PROS) for (const s of freeStarts(pro, day(22), 55, now)) expect(s).toBeGreaterThanOrEqual(now + MIN_LEAD);
    const any = anyStarts(day(24), 70, null);
    expect(any.length).toBeGreaterThan(0);
    for (const { start, pro } of any) expect(freeStarts(pro, day(24), 70, null)).toContain(start);
    const union = new Set(PROS.flatMap((p) => freeStarts(p, day(24), 70, null)));
    expect(any.map((a) => a.start)).toEqual([...union].sort((a, b) => a - b));
  });

  it('lists the days the studio opens and skips Mondays', () => {
    const days = bookingDays(new Date(2026, 11, 20, 9, 0), 6);
    expect(days.map((d) => d.key)).toEqual(['2026-12-20', '2026-12-22', '2026-12-23', '2026-12-24', '2026-12-25', '2026-12-26']);
    expect(days.map((d) => d.offset)).toEqual([0, 2, 3, 4, 5, 6]);
  });

  it('writes the request in both languages', () => {
    const d = bookingDays(new Date(2026, 11, 23, 9, 0), 1)[0]!;
    expect(whenLabel(d, 690, 85, 'es')).toBe('miércoles, 23 de diciembre, 11:30–12:55');
    expect(whenLabel(d, 690, 85, 'en')).toMatch(/^Wednesday, December 23, 11:30\sAM–12:55\sPM$/);
    expect(requestCode('face', ['eyes'], 'noa', d.key, 690)).toMatch(/^B-\d{4}$/);
    for (const lang of ['es', 'en'] as const) {
      const t = BEAUTY_COPY[lang];
      for (const r of RITUALS) {
        expect(t.rituals[r].name).toBeTruthy();
        for (const s of RITUAL[r].steps) expect(t.steps[s.id]).toBeTruthy();
      }
      for (const e of EXTRAS) expect(t.extras[e]).toBeTruthy();
      expect(t.priceNote).toMatch(/no se cobra|nothing is charged/);
      expect(t.demoLine).toMatch(/no se reserva|not booked/);
    }
  });
});
