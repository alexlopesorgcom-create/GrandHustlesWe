import { describe, expect, it } from 'vitest';
import { formatInZone, isTimeZone, nextSlot, utcToZonedLocal, withinHours, zonedToUtc } from '../src/time';

const CHI = 'America/Chicago';

describe('store time', () => {
  it('validates IANA zone names', () => {
    expect(isTimeZone('America/Chicago')).toBe(true);
    expect(isTimeZone('UTC')).toBe(true);
    expect(isTimeZone('Not/AZone')).toBe(false);
    expect(isTimeZone('')).toBe(false);
    expect(isTimeZone(42)).toBe(false);
  });

  it('converts store wall time to the exact instant, both ways', () => {
    expect(zonedToUtc('2026-12-12T10:00', CHI).toISOString()).toBe('2026-12-12T16:00:00.000Z'); // CST, UTC−6
    expect(zonedToUtc('2026-07-04T10:00', CHI).toISOString()).toBe('2026-07-04T15:00:00.000Z'); // CDT, UTC−5
    expect(utcToZonedLocal(new Date('2026-12-12T16:00:00Z'), CHI)).toBe('2026-12-12T10:00');
    expect(zonedToUtc('2026-12-12T10:00', 'UTC').toISOString()).toBe('2026-12-12T10:00:00.000Z');
  });

  it('handles daylight-saving transitions', () => {
    // Spring forward 2026-03-08: 02:00 → 03:00. 01:00 is CST, 03:30 is CDT, 02:30 does not exist.
    expect(zonedToUtc('2026-03-08T01:00', CHI).toISOString()).toBe('2026-03-08T07:00:00.000Z');
    expect(zonedToUtc('2026-03-08T03:30', CHI).toISOString()).toBe('2026-03-08T08:30:00.000Z');
    expect(utcToZonedLocal(zonedToUtc('2026-03-08T02:30', CHI), CHI)).toBe('2026-03-08T03:30');
    // Fall back 2026-11-01: 01:30 happens twice; the first (CDT) is chosen.
    expect(zonedToUtc('2026-11-01T01:30', CHI).toISOString()).toBe('2026-11-01T06:30:00.000Z');
  });

  it('formats in the store zone whatever the machine zone is', () => {
    expect(formatInZone('2026-12-12T16:00:00Z', CHI, { hour: 'numeric', minute: '2-digit' }, 'en-US')).toBe('10:00 AM');
  });

  it('checks pickup hours in the store zone', () => {
    const hours = { open: '10:00', close: '19:00' };
    expect(withinHours(new Date('2026-12-12T16:00:00Z'), CHI, hours)).toBe(true); // 10:00 local
    expect(withinHours(new Date('2026-12-12T15:59:00Z'), CHI, hours)).toBe(false); // 09:59 local
    expect(withinHours(new Date('2026-12-13T01:00:00Z'), CHI, hours)).toBe(true); // 19:00 local, last slot
    expect(withinHours(new Date('2026-12-13T01:01:00Z'), CHI, hours)).toBe(false);
  });

  it('proposes the next slot inside hours and after the lead time', () => {
    const hours = { open: '10:00', close: '19:00' };
    // 18:10 local + 2 h lead = 20:10 → closed → next day 10:00.
    expect(nextSlot(Date.parse('2026-12-13T00:10:00Z'), CHI, 120, hours)).toBe('2026-12-13T10:00');
    // 09:05 local + 2 h = 11:05 → rounded to 11:30.
    expect(nextSlot(Date.parse('2026-12-12T15:05:00Z'), CHI, 120, hours)).toBe('2026-12-12T11:30');
    // Without hours: only lead time and rounding.
    expect(nextSlot(Date.parse('2026-12-12T15:05:00Z'), CHI, 0)).toBe('2026-12-12T09:30');
  });
});
