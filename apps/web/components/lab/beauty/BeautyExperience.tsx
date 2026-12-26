'use client';

import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { Button, Chip, Segmented, formatMoney } from '@shinovare/design-system/react';
import type { Lang } from '@/lib/content/site';
import {
  BEAUTY_COPY,
  BUFFER,
  EXTRA,
  PROS,
  PRO_HOURS,
  PRO_NAME,
  RITUAL,
  RITUALS,
  STEP_KINDS,
  STUDIO,
  anyStarts,
  bookingDays,
  busy,
  dayParts,
  extrasFor,
  freeStarts,
  requestCode,
  ritualMinutes,
  ritualPrice,
  ritualSteps,
  toggleExtra,
  whenLabel,
  type BookingDay,
  type ExtraId,
  type ProChoice,
  type ProId,
  type RitualId,
} from '@/lib/lab/beauty';
import { minutesOf, timeLabel } from '@/lib/lab/time';
import { useMotionReduced } from '../client';
import { SlotGrid } from '../SlotGrid';
import { KIND_COLOUR, RitualDial } from './RitualDial';
import './beauty.css';

type Copy = (typeof BEAUTY_COPY)[Lang];

/** A day's diary: who works when, the (fictional) appointments they have, and where yours would go. */
function Diary({ day, pro, minutes, start, assigned, now, lang, t }: { day: BookingDay; pro: ProChoice; minutes: number; start: number | null; assigned: ProId | null; now: number | null; lang: Lang; t: Copy }) {
  const hours = STUDIO[day.date.getDay()];
  if (!hours) return null;
  const [open, close] = hours;
  const span = close - open;
  const pct = (m: number) => `${(((Math.min(close, Math.max(open, m)) - open) / span) * 100).toFixed(3)}%`;
  const width = (a: number, b: number) => `${(((Math.min(close, b) - Math.max(open, a)) / span) * 100).toFixed(3)}%`;
  const rows = pro === 'any' ? PROS : [pro];
  const marks: number[] = [];
  for (let h = Math.ceil(open / 60) * 60; h <= close; h += 60) marks.push(h);
  const past = now !== null && now > open ? Math.min(now, close) : null;
  return (
    <figure className="barro-diary" aria-hidden="true">
      <div className="barro-diary__scale">
        {marks.map((m) => (
          <span key={m} style={{ left: pct(m) }}>
            {lang === 'es' ? String(m / 60) : String(((m / 60 + 11) % 12) + 1)}
          </span>
        ))}
      </div>
      <div className="barro-diary__rows">
        {rows.map((p) => {
          const shift = PRO_HOURS[p][day.date.getDay()] ?? null;
          const mine = start !== null && assigned === p;
          return (
            <div key={p} className="barro-diary__row" data-mine={mine || undefined}>
              <span className="barro-diary__name">{PRO_NAME[p]}</span>
              <div className="barro-diary__track">
                {shift ? (
                  <>
                    {shift[0] > open ? <i className="barro-diary__off" style={{ left: 0, width: width(open, shift[0]) }} /> : null}
                    {shift[1] < close ? <i className="barro-diary__off" style={{ left: pct(shift[1]), right: 0 }} /> : null}
                  </>
                ) : (
                  <i className="barro-diary__off" style={{ left: 0, right: 0 }} />
                )}
                {busy(p, day.date).map(([a, b]) => (
                  <i key={a} className="barro-diary__busy" style={{ left: pct(a), width: width(a, b) }} />
                ))}
                {mine ? (
                  <i className="barro-diary__you" style={{ left: pct(start!), width: width(start!, start! + minutes + BUFFER) }}>
                    <b style={{ width: `${(minutes / (minutes + BUFFER)) * 100}%` }} />
                  </i>
                ) : null}
                {past !== null ? <i className="barro-diary__past" style={{ left: 0, width: width(open, past) }} /> : null}
              </div>
            </div>
          );
        })}
        {past !== null ? (
          <span className="barro-diary__now" style={{ left: `calc(52px + (100% - 52px) * ${((past - open) / span).toFixed(4)})` }}>
            <span>{t.now}</span>
          </span>
        ) : null}
      </div>
      <figcaption className="barro-diary__key">
        <span>
          <i className="barro-diary__busy" />
          {t.booked}
        </span>
        <span>
          <i className="barro-diary__off" />
          {t.offShift}
        </span>
        <span>
          <i className="barro-diary__you" />
          {t.yours}
        </span>
        <span className="barro-diary__note">{t.scheduleNote}</span>
      </figcaption>
    </figure>
  );
}

/**
 * Barro · book your ritual. The dial shows the ritual as glaze on a dish, step by step, and grows
 * with each extra; the times on offer come from the ritual's length, the room's preparation and
 * each person's (fictional) diary. The request never leaves the browser.
 */
export function BeautyExperience({ lang }: { lang: Lang }) {
  const t = BEAUTY_COPY[lang];
  const locale = lang === 'es' ? 'es-US' : 'en-US';
  const money = (cents: number) => formatMoney(cents, 'USD', locale);
  const reduced = useMotionReduced();
  const [ritual, setRitual] = useState<RitualId>('face');
  const [extras, setExtras] = useState<ExtraId[]>([]);
  const [pro, setPro] = useState<ProChoice>('any');
  const [now, setNow] = useState<Date | null>(null);
  const [dayKey, setDayKey] = useState<string | null>(null);
  const [start, setStart] = useState<number | null>(null);
  const [requested, setRequested] = useState(false);
  const [status, setStatus] = useState('');
  const [notice, setNotice] = useState('');
  const [highlight, setHighlight] = useState<string | null>(null);
  const [dial, setDial] = useState({ key: 0, grow: false });
  const titleId = useId();
  const cardRef = useRef<HTMLElement>(null);
  const slotsRef = useRef<HTMLDivElement>(null);

  // Dates come from the visitor's clock, so they are worked out in the browser.
  useEffect(() => {
    setNow(new Date());
    const id = window.setInterval(() => setNow(new Date()), 30_000);
    return () => window.clearInterval(id);
  }, []);

  const steps = useMemo(() => ritualSteps(ritual, extras), [ritual, extras]);
  const minutes = ritualMinutes(ritual, extras);
  const price = ritualPrice(ritual, extras);
  const days = useMemo(() => (now ? bookingDays(now, 6) : []), [now]);
  const day = days.find((d) => d.key === dayKey) ?? days[0] ?? null;
  const nowMinutes = day && now && day.offset === 0 ? minutesOf(now) : null;
  const options = useMemo(() => {
    if (!day) return [];
    return pro === 'any' ? anyStarts(day.date, minutes, nowMinutes) : freeStarts(pro, day.date, minutes, nowMinutes).map((s) => ({ start: s, pro }));
  }, [day, pro, minutes, nowMinutes]);
  const starts = options.map((o) => o.start);
  const assigned = options.find((o) => o.start === start)?.pro ?? null;

  // A chosen time that stops working (time passed, a longer ritual no longer fits) is cleared.
  useEffect(() => {
    if (start !== null && day && !starts.includes(start)) {
      setStart(null);
      setRequested(false);
      setNotice(t.slotGone);
    }
  }, [start, day, starts, t]);

  const changed = () => {
    setRequested(false);
    setStatus('');
  };
  const chooseRitual = (r: RitualId) => {
    if (r === ritual) return;
    setRitual(r);
    setExtras((e) => e.filter((x) => EXTRA[x].rituals.includes(r)));
    setDial((d) => ({ key: d.key + 1, grow: true }));
    changed();
  };
  const toggle = (id: ExtraId) => {
    setExtras((e) => toggleExtra(ritual, e, id));
    changed();
  };
  const choosePro = (p: ProChoice) => {
    setPro(p);
    changed();
  };
  const chooseDay = (key: string) => {
    setDayKey(key);
    setStart(null);
    setNotice('');
    changed();
  };
  const chooseStart = (m: number) => {
    setStart(m);
    setNotice('');
    changed();
  };

  const request = () => {
    if (!day || start === null || !assigned) {
      setStatus(t.needSlot);
      slotsRef.current?.querySelector<HTMLElement>('[tabindex="0"]')?.focus();
      return;
    }
    setRequested(true);
    setStatus(t.requested(whenLabel(day, start, minutes, lang)));
    requestAnimationFrame(() => cardRef.current?.scrollIntoView({ block: 'nearest', behavior: reduced ? 'auto' : 'smooth' }));
  };
  const change = () => {
    setRequested(false);
    setStatus('');
    slotsRef.current?.querySelector<HTMLElement>('[tabindex="0"]')?.focus();
  };

  const centreLine = day && start !== null ? `${timeLabel(start, lang)} – ${timeLabel(start + minutes, lang)}` : money(price);
  const chosenExtras = extras.filter((e) => EXTRA[e].rituals.includes(ritual));

  return (
    <section className="barro" aria-labelledby={titleId}>
      <div className="lab-wrap barro__grid">
        <div className="barro__stage-col">
          <div className="lab-stage lab-stage--sticky barro__stage" data-play>
            <RitualDial
              key={dial.key}
              ritual={ritual}
              extras={chosenExtras}
              highlight={highlight}
              reduced={reduced}
              grow={dial.grow}
              centre={{ unit: 'min', line: centreLine }}
              label={t.dial(minutes, steps.length)}
            />
          </div>
          <ul className="barro__legend" aria-hidden="true">
            {STEP_KINDS.map((k) => (
              <li key={k}>
                <i style={{ background: KIND_COLOUR[k] }} />
                {t.kinds[k]}
              </li>
            ))}
            <li>
              <i className="barro__legend-extra" />
              {t.extra}
            </li>
            <li>
              <i className="barro__legend-buffer" />
              {t.buffer}
            </li>
          </ul>
        </div>

        <div className="barro__form">
          <h2 id={titleId} className="lab-visually-hidden">
            {t.request}
          </h2>

          <div className="lab-group barro__rituals">
            <p className="lab-label" aria-hidden="true">
              <span>{t.ritual}</span>
            </p>
            <Segmented
              label={t.ritual}
              value={ritual}
              onChange={chooseRitual}
              options={RITUALS.map((r) => ({
                value: r,
                label: (
                  <span className="barro__ritual">
                    <span className="barro__ritual-name">{t.rituals[r].name}</span>
                    <span className="barro__ritual-line">{t.rituals[r].line}</span>
                    <span className="barro__ritual-meta">
                      {t.min(ritualMinutes(r, []))} · {money(RITUAL[r].price)}
                    </span>
                  </span>
                ),
              }))}
            />
          </div>

          <div className="lab-group" role="group" aria-label={t.extrasTitle}>
            <p className="lab-label" aria-hidden="true">
              <span>{t.extrasTitle}</span>
            </p>
            <div className="barro__extras">
              {extrasFor(ritual).map((e) => (
                <Chip key={e} pressed={extras.includes(e)} onToggle={() => toggle(e)} className="shv-chip barro__extra">
                  <span className="barro__extra-name">{t.extras[e]}</span>
                  <span className="barro__extra-meta">
                    +{t.min(EXTRA[e].minutes)} · {EXTRA[e].price ? `+${money(EXTRA[e].price)}` : t.free}
                  </span>
                </Chip>
              ))}
            </div>
            <p className="lab-note">{t.extrasHint}</p>
          </div>

          <div className="lab-group">
            <p className="lab-label">
              <span>{t.stepsTitle}</span>
              <b>{t.min(minutes)}</b>
            </p>
            <ol className="barro__steps" onMouseLeave={() => setHighlight(null)}>
              {steps.map((s) => (
                <li key={s.id} data-extra={s.extra ? '' : undefined} onMouseEnter={() => setHighlight(s.id)}>
                  <span className="barro__step-time">{start !== null && day ? timeLabel(start + s.start, lang) : `+${s.start}′`}</span>
                  <i className="barro__step-dot" style={{ background: KIND_COLOUR[s.kind] }} aria-hidden="true" />
                  <span className="barro__step-name">
                    {s.extra ? t.extras[s.extra] : t.steps[s.id]}
                    {s.extra ? <em>{t.extra}</em> : null}
                  </span>
                  <span className="barro__step-min">{t.min(s.minutes)}</span>
                </li>
              ))}
              <li className="barro__step-buffer">
                <span className="barro__step-time">{start !== null && day ? timeLabel(start + minutes, lang) : `+${minutes}′`}</span>
                <i className="barro__step-dot" aria-hidden="true" />
                <span className="barro__step-name">{t.buffer}</span>
                <span className="barro__step-min">{t.min(BUFFER)}</span>
              </li>
            </ol>
            <p className="lab-note">{t.bufferNote}</p>
          </div>

          <div className="lab-group lab-options barro__pros" data-count={4}>
            <p className="lab-label" aria-hidden="true">
              <span>{t.pro}</span>
            </p>
            <Segmented label={t.pro} value={pro} onChange={choosePro} options={[{ value: 'any' as ProChoice, label: t.any }, ...PROS.map((p) => ({ value: p as ProChoice, label: PRO_NAME[p] }))]} />
          </div>

          <div className="lab-group barro__days" data-play>
            <p className="lab-label" aria-hidden="true">
              <span>{t.day}</span>
              <b>{t.closedHint}</b>
            </p>
            {days.length && day ? (
              <Segmented
                label={t.day}
                value={day.key}
                onChange={chooseDay}
                options={days.map((d) => {
                  const p = dayParts(d, lang);
                  return {
                    value: d.key,
                    label: (
                      <span className="barro__day">
                        <span className="barro__day-name">{p.name}</span>
                        <span className="barro__day-date">{p.date}</span>
                      </span>
                    ),
                  };
                })}
              />
            ) : (
              <div className="barro__days-placeholder" aria-hidden="true" />
            )}
          </div>

          <div className="lab-group" ref={slotsRef}>
            <p className="lab-label">
              <span>{t.time}</span>
              {start !== null ? <b>{`${timeLabel(start, lang)}–${timeLabel(start + minutes, lang)}`}</b> : null}
            </p>
            {day ? <Diary day={day} pro={pro} minutes={minutes} start={start} assigned={assigned} now={nowMinutes} lang={lang} t={t} /> : null}
            {day && starts.length ? (
              <SlotGrid key={`${day.key}-${pro}`} slots={starts} value={start} onChange={chooseStart} label={`${t.time}, ${dayParts(day, lang).name} ${dayParts(day, lang).date}`} format={(m) => timeLabel(m, lang)} className="barro__slots" itemClassName="barro__slot" />
            ) : day ? (
              <p className="barro__empty">{t.noSlots}</p>
            ) : (
              <div className="barro__slots-placeholder" aria-hidden="true" />
            )}
            {notice ? (
              <p className="barro__notice" role="status">
                {notice}
              </p>
            ) : null}
            {pro === 'any' && assigned ? <p className="lab-note">{t.assigned(PRO_NAME[assigned])}</p> : null}
          </div>

          <div className="lab-total barro__total" data-play>
            <div>
              <p className="lab-label">
                <span>{t.total}</span>
                <b>{t.min(minutes)}</b>
              </p>
              <p className="lab-total__value">{money(price)}</p>
              <p className="lab-total__note">{t.priceNote}</p>
            </div>
          </div>
          <div className="barro__actions">
            <Button onClick={request}>{t.request}</Button>
          </div>
          <p className="lab-note barro__status" role="status">
            {status}
          </p>

          {requested && day && start !== null && assigned ? (
            <article ref={cardRef} className="barro-card" aria-labelledby={`${titleId}-card`}>
              <header className="barro-card__head">
                <h3 id={`${titleId}-card`}>{t.requestTitle}</h3>
                <p className="barro-card__code">{requestCode(ritual, chosenExtras, assigned, day.key, start)}</p>
                <p className="barro-card__demo">{t.demoLine}</p>
              </header>
              <dl>
                <div>
                  <dt>{t.card.ritual}</dt>
                  <dd>{t.rituals[ritual].name}</dd>
                </div>
                <div>
                  <dt>{t.card.extras}</dt>
                  <dd>{chosenExtras.length ? chosenExtras.map((e) => t.extras[e]).join(' · ') : t.card.none}</dd>
                </div>
                <div>
                  <dt>{t.card.when}</dt>
                  <dd>{whenLabel(day, start, minutes, lang)}</dd>
                </div>
                <div>
                  <dt>{t.card.length}</dt>
                  <dd>{t.min(minutes)}</dd>
                </div>
                <div>
                  <dt>{t.card.with}</dt>
                  <dd>{PRO_NAME[assigned]}</dd>
                </div>
                <div className="barro-card__total">
                  <dt>{t.card.total}</dt>
                  <dd>{money(price)}</dd>
                </div>
              </dl>
              <p className="barro-card__note">{t.cardNote}</p>
              <Button variant="ghost" size="s" onClick={change}>
                {t.change}
              </Button>
            </article>
          ) : null}
        </div>
      </div>
    </section>
  );
}
