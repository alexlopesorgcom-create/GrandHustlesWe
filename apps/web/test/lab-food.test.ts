import { describe, expect, it } from 'vitest';
import {
  DISHES,
  FOOD_COPY,
  HOURS,
  MAX_ITEMS,
  MAX_PER_LINE,
  MENU,
  NOTE_MAX,
  addLine,
  dayLabel,
  defaultLine,
  isAvailable,
  itemCount,
  lineKey,
  linePrice,
  normalizeLine,
  orderTotal,
  pickupDays,
  pickupLabel,
  prepMinutes,
  sanitizeNote,
  setQuantity,
  ticketNumber,
  timeLabel,
  unitPrice,
  type OrderLine,
} from '../lib/lab/food';

// Local dates: 2026-12-22 is a Tuesday, 2026-12-21 a Monday, 2026-12-27 a Sunday.
const at = (day: number, h: number, m = 0) => new Date(2026, 11, day, h, m);
const tacos = (over: Partial<OrderLine> = {}): OrderLine => ({ ...defaultLine('tacos'), ...over });

describe('Casa Comal (Experience Lab, fictional restaurant)', () => {
  it('prices a dish with its choice and extras', () => {
    expect(unitPrice(defaultLine('tacos'))).toBe(MENU.tacos.price);
    // Blue corn (+$0.50), cheese crust (+$2.50) and avocado (+$2.00).
    expect(unitPrice(tacos({ option: 'azul', extras: ['costra', 'aguacate'] }))).toBe(1200 + 50 + 250 + 200);
    expect(linePrice(tacos({ qty: 3 }))).toBe(3600);
    // Leaving something out costs nothing.
    expect(unitPrice(tacos({ without: ['cebolla'] }))).toBe(1200);
  });

  it('keeps only what each dish offers, in the menu order', () => {
    const line = normalizeLine({ dish: 'tacos', option: 'grande', extras: ['aguacate', 'chapulines', 'costra'], without: ['hielo', 'cilantro', 'cebolla'], note: '  ', qty: 99 });
    expect(line.option).toBe('maiz');
    expect(line.extras).toEqual(['costra', 'aguacate']);
    expect(line.without).toEqual(['cebolla', 'cilantro']);
    expect(line.qty).toBe(MAX_PER_LINE);
    expect(line.note).toBe('');
    // Every dish starts with a valid default.
    for (const d of DISHES) expect(normalizeLine(defaultLine(d))).toEqual(defaultLine(d));
  });

  it('merges identical dishes and caps the quantities', () => {
    let { order } = addLine([], tacos({ qty: 2 }));
    ({ order } = addLine(order, tacos({ qty: 1 })));
    expect(order).toHaveLength(1);
    expect(order[0]!.qty).toBe(3);
    // A different note makes a different line.
    ({ order } = addLine(order, tacos({ note: 'bien doradas' })));
    expect(order).toHaveLength(2);
    // Per line: at most 12.
    const capped = addLine(order, tacos({ qty: 12 }));
    expect(capped.order[0]!.qty).toBe(MAX_PER_LINE);
    expect(capped.added).toBe(9);
    // Per order: at most 30.
    let big: OrderLine[] = [];
    for (const d of ['tlayuda', 'pollo', 'esquite'] as const) big = addLine(big, { ...defaultLine(d), qty: 12 }).order;
    expect(itemCount(big)).toBe(MAX_ITEMS);
    expect(addLine(big, defaultLine('horchata')).added).toBe(0);
    // setQuantity: zero removes; it cannot pass the caps either.
    const key = lineKey(big[0]!);
    expect(setQuantity(big, key, 0)).toHaveLength(2);
    expect(itemCount(setQuantity(big, key, 40))).toBe(MAX_ITEMS);
    expect(orderTotal([tacos({ qty: 2 }), { ...defaultLine('horchata'), option: 'grande' }])).toBe(2400 + 600);
  });

  it('estimates preparation from the slowest dish and the number of items', () => {
    expect(prepMinutes([])).toBe(0);
    expect(prepMinutes([tacos()])).toBe(10);
    // Two tacos and a horchata: 10 + 2 × 2.
    expect(prepMinutes([tacos({ qty: 2 }), defaultLine('horchata')])).toBe(14);
    // The grill sets the pace, and the estimate never passes 45 minutes.
    expect(prepMinutes([defaultLine('pollo'), tacos()])).toBe(27);
    expect(prepMinutes([{ ...defaultLine('pollo'), qty: 12 }, tacos({ qty: 12 })])).toBe(45);
  });

  it('offers pickup times the kitchen can meet', () => {
    // Tuesday 18:07, an order of 14 minutes: the first time is 18:30 (18:21 rounded up).
    const days = pickupDays(at(22, 18, 7), 14);
    expect(days[0]!.key).toBe('2026-12-22');
    expect(days[0]!.slots[0]).toBe(18 * 60 + 30);
    // Until a quarter before closing (22:00), every quarter hour.
    expect(days[0]!.slots.at(-1)).toBe(21 * 60 + 45);
    expect(days[0]!.slots.every((t, i, all) => i === 0 || t - all[i - 1]! === 15)).toBe(true);
    // The next day starts at opening plus the preparation time.
    expect(days[1]!.key).toBe('2026-12-23');
    expect(days[1]!.slots[0]).toBe(13 * 60 + 15);
  });

  it('skips closed days and days that are already over', () => {
    // Monday is closed: from Monday morning, the first day is Tuesday.
    expect(pickupDays(at(21, 9), 10)[0]!.key).toBe('2026-12-22');
    // Sunday at 18:50 the kitchen closes at 19:00: no time left today, Monday closed, so Tuesday.
    const late = pickupDays(at(27, 18, 50), 10);
    expect(late[0]!.key).toBe('2026-12-29');
    expect(late[0]!.offset).toBe(2);
    // Before opening, the first time is opening plus the preparation.
    expect(pickupDays(at(22, 9, 30), 25)[0]!.slots[0]).toBe(13 * 60 + 30);
    // An empty order still shows times, at least 15 minutes ahead.
    expect(pickupDays(at(22, 18, 0), 0)[0]!.slots[0]).toBe(18 * 60 + 15);
    expect(HOURS[1]).toBeNull();
  });

  it('notices when a chosen time stops being possible', () => {
    const days = pickupDays(at(22, 18, 7), 14);
    expect(isAvailable(days, { key: '2026-12-22', minutes: 18 * 60 + 30 })).toBe(true);
    // A bigger order needs more time: 18:30 is gone.
    expect(isAvailable(pickupDays(at(22, 18, 7), 30), { key: '2026-12-22', minutes: 18 * 60 + 30 })).toBe(false);
    expect(isAvailable(days, null)).toBe(false);
  });

  it('cleans kitchen notes', () => {
    expect(sanitizeNote('  bien <b>doradas</b>  ')).toBe('bien bdoradas/b ');
    expect(sanitizeNote('<script>alert(1)</script>')).not.toMatch(/[<>]/);
    expect(Array.from(sanitizeNote('x'.repeat(200)))).toHaveLength(NOTE_MAX);
    expect(sanitizeNote('Sin sal, ¡gracias!')).toBe('Sin sal, ¡gracias!');
  });

  it('numbers the demo ticket from the order and the time', () => {
    const order = [tacos({ qty: 2 })];
    const a = ticketNumber(order, { key: '2026-12-22', minutes: 1110 });
    expect(a).toMatch(/^\d{3}$/);
    expect(ticketNumber(order, { key: '2026-12-22', minutes: 1110 })).toBe(a);
    expect(ticketNumber(order, { key: '2026-12-22', minutes: 1125 })).not.toBe(a);
  });

  it('labels days and times in both languages', () => {
    const days = pickupDays(at(22, 18, 7), 14);
    expect(dayLabel(days[0]!, 'es')).toBe('Hoy');
    expect(dayLabel(days[1]!, 'en')).toBe('Tomorrow');
    expect(timeLabel(18 * 60 + 30, 'es')).toBe('18:30');
    expect(timeLabel(18 * 60 + 30, 'en')).toBe('6:30 PM');
    expect(pickupLabel(days[0]!, 18 * 60 + 30, 'es')).toBe('hoy a las 18:30');
    const tuesday = pickupDays(at(27, 18, 50), 10)[0]!;
    expect(pickupLabel(tuesday, 13 * 60 + 15, 'en')).toMatch(/Tuesday.*29.*1:15 PM/);
  });

  it('has the same menu and controls in both languages', () => {
    for (const lang of ['es', 'en'] as const) {
      const t = FOOD_COPY[lang];
      for (const d of DISHES) {
        expect(t.dishes[d].name.length).toBeGreaterThan(2);
        const spec = MENU[d];
        for (const o of spec.choice?.options ?? []) expect(t.options[o.id]).toBeTruthy();
        for (const e of spec.extras) expect(t.extras[e.id]).toBeTruthy();
        for (const w of spec.without) expect(t.withoutItems[w]).toBeTruthy();
      }
      expect(t.hoursList).toHaveLength(4);
      // The demo never claims to send or charge.
      expect(t.priceNote).toMatch(/ficticios|Fictional/);
      expect(t.generated('hoy a las 18:30')).toMatch(/No se ha enviado|not been sent/);
    }
  });
});
