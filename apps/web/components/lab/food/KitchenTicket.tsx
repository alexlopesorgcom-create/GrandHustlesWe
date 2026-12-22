'use client';

import { useEffect, useRef } from 'react';
import { formatMoney } from '@shinovare/design-system/react';
import type { Lang } from '@/lib/content/site';
import { FOOD_COPY, itemCount, orderTotal, type OrderLine } from '@/lib/lab/food';

export interface TicketData {
  order: OrderLine[];
  number: string;
  pickup: string;
  prep: number;
}

/**
 * The kitchen ticket, printed: the paper feeds out of the printer's slot line by line. It is the
 * one moment of motion on this page, and it answers the "Create" button. With reduced motion it is
 * simply there.
 */
export function KitchenTicket({ data, lang, reduced }: { data: TicketData; lang: Lang; reduced: boolean }) {
  const t = FOOD_COPY[lang];
  const paper = useRef<HTMLDivElement>(null);
  const locale = lang === 'es' ? 'es-US' : 'en-US';

  useEffect(() => {
    const el = paper.current;
    if (!el || reduced || typeof el.animate !== 'function') return;
    const lines = el.querySelectorAll('[data-line]').length;
    // Feed in steps, as a thermal printer does: one step per printed line.
    const steps = Math.max(8, lines);
    const anim = el.animate([{ transform: 'translateY(-100%)' }, { transform: 'translateY(0)' }], {
      duration: Math.min(1600, 500 + lines * 55),
      easing: `steps(${steps}, end)`,
      fill: 'backwards',
    });
    return () => anim.cancel();
  }, [data, reduced]);

  const upper = (s: string) => s.toLocaleUpperCase(lang === 'es' ? 'es' : 'en');
  return (
    <figure className="comal__ticket" aria-label={t.ticket.title}>
      <div className="comal__printer" aria-hidden="true" />
      <div className="comal__feed">
        <div ref={paper} className="comal__paper">
          <p data-line className="comal__t-brand">
            CASA COMAL
          </p>
          <p data-line className="comal__t-row">
            <b>{t.ticket.title}</b>
            <b>Nº {data.number}</b>
          </p>
          <p data-line className="comal__t-demo">
            {t.ticket.demo}
          </p>
          <hr />
          <p data-line className="comal__t-row">
            <span>{t.ticket.pickup}</span>
            <b>{upper(data.pickup)}</b>
          </p>
          <p data-line className="comal__t-row">
            <span>{t.ticket.prep}</span>
            <span>{data.prep} MIN</span>
          </p>
          <hr />
          <ol className="comal__t-lines">
            {data.order.map((l, i) => {
              return (
                <li key={i}>
                  <p data-line className="comal__t-dish">
                    <b>{l.qty}</b>
                    <b>{upper(t.dishes[l.dish].name)}</b>
                  </p>
                  {l.option ? (
                    <p data-line className="comal__t-mod">
                      {upper(t.options[l.option])}
                    </p>
                  ) : null}
                  {l.extras.map((e) => (
                    <p data-line key={e} className="comal__t-mod">
                      + {upper(t.extras[e])}
                    </p>
                  ))}
                  {l.without.map((w) => (
                    <p data-line key={w} className="comal__t-mod comal__t-without">
                      {t.ticket.without} {upper(t.withoutItems[w])}
                    </p>
                  ))}
                  {l.note ? (
                    <p data-line className="comal__t-mod comal__t-note">
                      {t.ticket.note}: {l.note}
                    </p>
                  ) : null}
                </li>
              );
            })}
          </ol>
          <hr />
          <p data-line className="comal__t-row">
            <span>
              {t.ticket.items} {itemCount(data.order)}
            </span>
            <b>
              {t.ticket.total} {formatMoney(orderTotal(data.order), 'USD', locale)}
            </b>
          </p>
          <p data-line className="comal__t-foot">
            {t.ticket.footer}
          </p>
        </div>
      </div>
    </figure>
  );
}
