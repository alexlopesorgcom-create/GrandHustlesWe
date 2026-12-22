'use client';

import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { Button, Chip, Field, Segmented, formatMoney } from '@shinovare/design-system/react';
import type { Lang } from '@/lib/content/site';
import {
  DISHES,
  FOOD_COPY,
  MAX_PER_LINE,
  MENU,
  NOTE_MAX,
  SECTIONS,
  addLine,
  dayLabel,
  defaultLine,
  isAvailable,
  itemCount,
  lineKey,
  linePrice,
  orderTotal,
  pickupDays,
  pickupLabel,
  prepMinutes,
  sanitizeNote,
  setQuantity,
  ticketNumber,
  timeLabel,
  unitPrice,
  type DishId,
  type ExtraId,
  type OptionId,
  type OrderLine,
  type Pickup,
  type WithoutId,
} from '@/lib/lab/food';
import { useMotionReduced } from '../client';
import { Stepper } from '../Stepper';
import { KitchenTicket, type TicketData } from './KitchenTicket';
import './food.css';

/**
 * Casa Comal · the menu, ready to order. Each dish opens in place to choose how it is made; the
 * order keeps a running estimate of the kitchen's time, and the pickup times follow it. The
 * kitchen ticket is generated in the browser and goes nowhere.
 */
export function FoodExperience({ lang }: { lang: Lang }) {
  const t = FOOD_COPY[lang];
  const locale = lang === 'es' ? 'es-US' : 'en-US';
  const money = (cents: number) => formatMoney(cents, 'USD', locale);
  const reduced = useMotionReduced();
  const uid = useId();
  const [order, setOrder] = useState<OrderLine[]>([]);
  const [open, setOpen] = useState<DishId | null>(null);
  const [draft, setDraft] = useState<OrderLine | null>(null);
  const [now, setNow] = useState<Date | null>(null);
  const [dayKey, setDayKey] = useState<string | null>(null);
  const [pickup, setPickup] = useState<Pickup | null>(null);
  const [ticket, setTicket] = useState<TicketData | null>(null);
  const [status, setStatus] = useState('');
  const [notice, setNotice] = useState('');
  const orderRef = useRef<HTMLElement>(null);
  const orderTitle = useRef<HTMLHeadingElement>(null);
  const ticketRef = useRef<HTMLDivElement>(null);

  // The clock: pickup times depend on it, so they are computed in the browser and kept current.
  useEffect(() => {
    setNow(new Date());
    const id = window.setInterval(() => setNow(new Date()), 30_000);
    return () => window.clearInterval(id);
  }, []);

  const prep = prepMinutes(order);
  const days = useMemo(() => (now ? pickupDays(now, prep) : []), [now, prep]);
  const day = days.find((d) => d.key === dayKey) ?? days[0];

  // A bigger order, or the time passing, can make the chosen time impossible: say so and clear it.
  useEffect(() => {
    if (pickup && days.length && !isAvailable(days, pickup)) {
      setPickup(null);
      setNotice(t.slotGone);
    }
  }, [days, pickup, t]);

  const count = itemCount(order);
  const total = orderTotal(order);

  const toggleDish = (dish: DishId) => {
    if (open === dish) {
      setOpen(null);
      setDraft(null);
      return;
    }
    setOpen(dish);
    setDraft(defaultLine(dish));
  };

  const add = () => {
    if (!draft) return;
    const name = t.dishes[draft.dish].name;
    const result = addLine(order, draft);
    if (result.added === 0) {
      setStatus(t.capped);
      return;
    }
    setOrder(result.order);
    setTicket(null);
    setStatus(result.added < draft.qty ? `${t.added(result.added, name)} ${t.capped}` : t.added(result.added, name));
    setOpen(null);
    setDraft(null);
    // Back to the dish's button, which now says "Choose" again.
    requestAnimationFrame(() => document.getElementById(`${uid}-${draft.dish}-btn`)?.focus());
  };

  const changeQty = (key: string, qty: number) => {
    setOrder((o) => setQuantity(o, key, qty));
    setTicket(null);
  };

  const remove = (key: string, name: string) => {
    setOrder((o) => setQuantity(o, key, 0));
    setTicket(null);
    setStatus(lang === 'es' ? `Quitado del pedido: ${name}.` : `Removed from the order: ${name}.`);
    requestAnimationFrame(() => orderTitle.current?.focus());
  };

  const choose = (minutes: number) => {
    if (!day) return;
    setPickup({ key: day.key, minutes });
    setNotice('');
    setTicket(null);
  };

  const generate = () => {
    if (!order.length) {
      setStatus(t.needDish);
      return;
    }
    const pickDay = pickup && days.find((d) => d.key === pickup.key);
    if (!pickup || !pickDay || !pickDay.slots.includes(pickup.minutes)) {
      setStatus(t.chooseSlot);
      return;
    }
    const when = pickupLabel(pickDay, pickup.minutes, lang);
    setTicket({ order, number: ticketNumber(order, pickup), pickup: when, prep });
    setStatus(t.generated(when));
    requestAnimationFrame(() => ticketRef.current?.scrollIntoView({ block: 'nearest', behavior: reduced ? 'auto' : 'smooth' }));
  };

  const restart = () => {
    setOrder([]);
    setPickup(null);
    setTicket(null);
    setNotice('');
    setStatus('');
    requestAnimationFrame(() => orderTitle.current?.focus());
  };

  const goToOrder = () => {
    orderRef.current?.scrollIntoView({ block: 'start', behavior: reduced ? 'auto' : 'smooth' });
    orderTitle.current?.focus({ preventScroll: true });
  };

  const mods = (l: OrderLine) => {
    const parts: string[] = [];
    if (l.option) parts.push(t.options[l.option]);
    for (const e of l.extras) parts.push(`+ ${t.extras[e]}`);
    for (const w of l.without) parts.push(t.without(t.withoutItems[w]));
    if (l.note) parts.push(`“${l.note}”`);
    return parts.join(' · ');
  };

  const chosenDay = pickup ? days.find((d) => d.key === pickup.key) : undefined;

  return (
    <section className="comal" aria-label={t.menu}>
      <div className="lab-wrap comal__grid">
        <div className="comal__menu">
          <h2 className="comal__menu-title">{t.menu}</h2>
          {SECTIONS.map((sec) => (
            <section key={sec} className="comal__section" aria-labelledby={`${uid}-${sec}`}>
              <header className="comal__section-head">
                <h3 id={`${uid}-${sec}`}>{t.sections[sec]}</h3>
                <p>{t.sectionNotes[sec]}</p>
              </header>
              <ul className="comal__dishes">
                {DISHES.filter((d) => MENU[d].section === sec).map((d) => {
                  const spec = MENU[d];
                  const isOpen = open === d;
                  const panelId = `${uid}-${d}-panel`;
                  return (
                    <li key={d} className="comal__dish" data-open={isOpen || undefined}>
                      <div className="comal__dish-head">
                        <h4 className="comal__dish-name">{t.dishes[d].name}</h4>
                        <span className="comal__leader" aria-hidden="true" />
                        <span className="comal__dish-price">{money(spec.price)}</span>
                      </div>
                      <p className="comal__dish-desc">{t.dishes[d].desc}</p>
                      <div className="comal__dish-meta">
                        <Heat n={spec.heat} label={t.heat(spec.heat)} />
                        {spec.veg ? <span className="comal__veg">{t.veg}</span> : null}
                        <button
                          id={`${uid}-${d}-btn`}
                          type="button"
                          className="comal__choose"
                          aria-expanded={isOpen}
                          aria-controls={isOpen ? panelId : undefined}
                          onClick={() => toggleDish(d)}
                        >
                          {isOpen ? t.close : t.customize}
                          <span className="lab-visually-hidden">: {t.dishes[d].name}</span>
                        </button>
                      </div>
                      {isOpen && draft ? <Customizer id={panelId} lang={lang} draft={draft} onChange={setDraft} onAdd={add} money={money} /> : null}
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </div>

        <aside ref={orderRef} className="comal__order" aria-labelledby={`${uid}-order`}>
          <h2 id={`${uid}-order`} ref={orderTitle} tabIndex={-1} className="comal__order-title">
            {t.order}
            <span>{t.items(count)}</span>
          </h2>

          {order.length === 0 ? (
            <p className="comal__empty">{t.empty}</p>
          ) : (
            <ul className="comal__lines">
              {order.map((l) => {
                const key = lineKey(l);
                const name = t.dishes[l.dish].name;
                return (
                  <li key={key} className="comal__line">
                    <div className="comal__line-text">
                      <p className="comal__line-name">{name}</p>
                      <p className="comal__line-mods">{mods(l)}</p>
                    </div>
                    <p className="comal__line-price">{money(linePrice(l))}</p>
                    <div className="comal__line-actions">
                      <Stepper value={l.qty} min={1} max={MAX_PER_LINE} onChange={(q) => changeQty(key, q)} label={`${t.quantity}: ${name}`} fewer={t.oneLess(name)} more={t.oneMore(name)} />
                      <button type="button" className="comal__remove" aria-label={t.remove(name)} onClick={() => remove(key, name)}>
                        <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
                          <path d="M3 3l8 8M11 3l-8 8" stroke="currentColor" strokeWidth="1.6" />
                        </svg>
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}

          <div className="comal__sum">
            <div>
              <p className="lab-label">
                <span>{t.total}</span>
              </p>
              <p className="lab-total__value">{money(total)}</p>
            </div>
            <p className="comal__prep">{order.length ? t.prep(prep) : '\u00a0'}</p>
          </div>
          <p className="lab-total__note">{t.priceNote}</p>

          <div className="lab-group comal__pickup">
            <p className="lab-label">
              <span>{t.pickup}</span>
              {pickup && chosenDay ? <b>{pickupLabel(chosenDay, pickup.minutes, lang)}</b> : null}
            </p>
            {day ? (
              <>
                <div className="lab-options" data-count={2}>
                  <Segmented label={t.pickup} value={day.key} onChange={setDayKey} options={days.map((d) => ({ value: d.key, label: dayLabel(d, lang) }))} />
                </div>
                <SlotGrid key={day.key} label={`${t.times}, ${dayLabel(day, lang)}`} slots={day.slots} value={pickup?.key === day.key ? pickup.minutes : null} onChange={choose} lang={lang} />
              </>
            ) : (
              <div className="comal__slots-wait" aria-hidden="true" />
            )}
            {notice ? (
              <p className="comal__notice" role="alert">
                {notice}
              </p>
            ) : null}
            <details className="comal__hours">
              <summary>{t.hours}</summary>
              <ul>
                {t.hoursList.map((h) => (
                  <li key={h}>{h}</li>
                ))}
              </ul>
              <p>{t.localTime}</p>
            </details>
          </div>

          <div className="comal__actions">
            <Button onClick={generate}>{t.generate}</Button>
            {ticket ? (
              <Button variant="ghost" onClick={restart}>
                {t.newOrder}
              </Button>
            ) : null}
          </div>
          <p className="lab-note comal__status" role="status">
            {status}
          </p>

          <div ref={ticketRef}>{ticket ? <KitchenTicket data={ticket} lang={lang} reduced={reduced} /> : null}</div>
        </aside>
      </div>

      {count > 0 ? (
        <div className="comal__bar">
          <span>{t.bar(count, money(total))}</span>
          <Button size="s" onClick={goToOrder}>
            {t.viewOrder}
          </Button>
        </div>
      ) : null}
    </section>
  );
}

function Customizer({ id, lang, draft, onChange, onAdd, money }: { id: string; lang: Lang; draft: OrderLine; onChange: (l: OrderLine) => void; onAdd: () => void; money: (c: number) => string }) {
  const t = FOOD_COPY[lang];
  const spec = MENU[draft.dish];
  const uid = useId();
  const toggle = <T extends string>(list: T[], item: T, all: readonly T[]) => (list.includes(item) ? list.filter((x) => x !== item) : all.filter((x) => x === item || list.includes(x)));
  const name = t.dishes[draft.dish].name;
  return (
    <div id={id} className="comal__custom" role="group" aria-label={`${t.customize}: ${name}`}>
      {spec.choice ? (
        <fieldset className="comal__choice">
          <legend className="lab-label">
            <span>{t.groups[spec.choice.group]}</span>
          </legend>
          {spec.choice.options.map((o) => (
            <label key={o.id} className="comal__radio">
              <input type="radio" name={`${uid}-choice`} value={o.id} checked={draft.option === o.id} onChange={() => onChange({ ...draft, option: o.id as OptionId })} />
              <span>{t.options[o.id]}</span>
              {o.price ? <span className="comal__delta">+{money(o.price)}</span> : null}
            </label>
          ))}
        </fieldset>
      ) : null}

      {spec.extras.length ? (
        <div className="comal__chips-group" role="group" aria-labelledby={`${uid}-extras`}>
          <p className="lab-label" id={`${uid}-extras`}>
            <span>{t.extrasLabel}</span>
          </p>
          <div className="comal__chips">
            {spec.extras.map((e) => (
              <Chip
                key={e.id}
                pressed={draft.extras.includes(e.id)}
                onToggle={() =>
                  onChange({
                    ...draft,
                    extras: toggle<ExtraId>(
                      draft.extras,
                      e.id,
                      spec.extras.map((x) => x.id),
                    ),
                  })
                }
              >
                {t.extras[e.id]} <span className="comal__delta">+{money(e.price)}</span>
              </Chip>
            ))}
          </div>
        </div>
      ) : null}

      {spec.without.length ? (
        <div className="comal__chips-group" role="group" aria-labelledby={`${uid}-without`}>
          <p className="lab-label" id={`${uid}-without`}>
            <span>{t.withoutLabel}</span>
          </p>
          <div className="comal__chips">
            {spec.without.map((w) => (
              <Chip key={w} pressed={draft.without.includes(w)} onToggle={() => onChange({ ...draft, without: toggle<WithoutId>(draft.without, w, spec.without) })}>
                {t.without(t.withoutItems[w])}
              </Chip>
            ))}
          </div>
        </div>
      ) : null}

      <Field label={t.note} hint={t.noteHint} optional={`${Array.from(draft.note).length}/${NOTE_MAX}`}>
        {(p) => <input {...p} className="shv-input" type="text" value={draft.note} maxLength={NOTE_MAX} placeholder={t.notePlaceholder} autoComplete="off" onChange={(e) => onChange({ ...draft, note: sanitizeNote(e.target.value) })} />}
      </Field>

      <div className="comal__add">
        <Stepper value={draft.qty} min={1} max={MAX_PER_LINE} onChange={(qty) => onChange({ ...draft, qty })} label={t.quantity} fewer={t.fewer} more={t.more} />
        <Button onClick={onAdd}>{t.addToOrder(money(unitPrice(draft) * draft.qty))}</Button>
      </div>
    </div>
  );
}

/** Pickup times as a radio group: arrow keys move and choose, Home and End jump. */
function SlotGrid({ slots, value, onChange, label, lang }: { slots: number[]; value: number | null; onChange: (m: number) => void; label: string; lang: Lang }) {
  const refs = useRef<Array<HTMLButtonElement | null>>([]);
  const current = value === null ? -1 : slots.indexOf(value);
  const tabbable = current >= 0 ? current : 0;
  const onKey = (e: KeyboardEvent<HTMLButtonElement>, i: number) => {
    const last = slots.length - 1;
    const next = { ArrowRight: i + 1, ArrowDown: i + 1, ArrowLeft: i - 1, ArrowUp: i - 1, Home: 0, End: last }[e.key];
    if (next === undefined) return;
    e.preventDefault();
    const k = Math.max(0, Math.min(last, next));
    onChange(slots[k]!);
    refs.current[k]?.focus();
  };
  return (
    <div className="comal__slots" role="radiogroup" aria-label={label}>
      {slots.map((m, i) => (
        <button
          key={m}
          ref={(el) => {
            refs.current[i] = el;
          }}
          type="button"
          role="radio"
          aria-checked={m === value}
          tabIndex={i === tabbable ? 0 : -1}
          className="comal__slot"
          onClick={() => onChange(m)}
          onKeyDown={(e) => onKey(e, i)}
        >
          {timeLabel(m, lang)}
        </button>
      ))}
    </div>
  );
}

/** Chile marks. The number is in the label; the marks only show it. */
function Heat({ n, label }: { n: number; label: string }) {
  return (
    <span className="comal__heat" role="img" aria-label={label} data-level={n}>
      {[0, 1, 2].map((i) => (
        <svg key={i} width="12" height="14" viewBox="0 0 12 14" aria-hidden="true" data-on={i < n || undefined}>
          <path d="M7.6 3.2c.2-1.1.9-1.9 1.9-2.2" fill="none" stroke="currentColor" strokeWidth="1.1" strokeLinecap="round" />
          <path d="M6.3 3.4c2.2-.3 3.6 1.2 3.2 3.4-.5 3.1-3.4 5.6-7.6 6.2 1.9-1.8 2.4-3.7 2.5-5.7.1-2.1.5-3.6 1.9-3.9z" />
        </svg>
      ))}
    </span>
  );
}
