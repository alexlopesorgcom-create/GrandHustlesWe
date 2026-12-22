import { ORDER_STATUS_LABELS, type OrderStatus } from '@shinovare/core/client';
import { Isotipo } from '@shinovare/design-system/react';
import type { Lang } from '@/lib/content/site';
import { FloraPosterSvg } from './FloraPosterArt';
import { LazyFloraArt } from './LazyFloraArt';

/*
 * Posters for the two live demos of the Showcase. They play while they are on screen (`data-play`)
 * and explain what each product does before the visitor loads the real page: Flora composes a
 * bouquet stem by stem, Control moves one order through its real states. Both use the code the
 * products use (Flora's bouquet geometry, Control's state labels); CSS does the motion, and with
 * reduced motion they show their finished state. The Flora poster's HTML carries the wrap alone and
 * the bouquet is drawn as it comes near (FloraPosterArt).
 */

export function FloraPoster({ lang }: { lang: Lang }) {
  return (
    <div className="flora-poster" data-play>
      <LazyFloraArt>
        <FloraPosterSvg stems={false} />
      </LazyFloraArt>
      <span className="shv-eyebrow flora-poster__eyebrow">Atelier Flora</span>
      <span className="flora-poster__title">{lang === 'es' ? 'Compón tu ramo, tallo a tallo.' : 'Compose your bouquet, stem by stem.'}</span>
    </div>
  );
}

const FLOW: OrderStatus[] = ['received', 'preparing', 'ready', 'out_for_delivery', 'completed'];
const EN_LABELS: Record<OrderStatus, string> = {
  received: 'Received',
  preparing: 'Preparing',
  ready: 'Ready',
  out_for_delivery: 'Out for delivery',
  completed: 'Delivered',
  cancelled: 'Cancelled',
};

export function ControlPoster({ lang }: { lang: Lang }) {
  const label = (s: OrderStatus) => (lang === 'es' ? ORDER_STATUS_LABELS[s] : EN_LABELS[s]);
  return (
    <div className="control-poster" data-play>
      <div className="control-poster__bar">
        <Isotipo size={18} variant="solid" title={null} style={{ color: '#16181c' }} />
        <span className="control-poster__brand">CONTROL</span>
        <span className="control-poster__crumb">{lang === 'es' ? 'Pedidos · hoy' : 'Orders · today'}</span>
      </div>
      <div className="control-poster__order">
        <div className="control-poster__row">
          <strong>#A-1042</strong>
          <span>{lang === 'es' ? 'Ramo de 13 tallos · a domicilio' : '13-stem bouquet · delivery'}</span>
          <span className="control-poster__chip">
            {/* Only the last status, the one the poster rests on, is read out. */}
            {FLOW.map((s, i) => (
              <span key={s} data-s={i} aria-hidden={i < FLOW.length - 1 ? true : undefined}>
                {label(s)}
              </span>
            ))}
          </span>
        </div>
        <ol className="control-poster__steps">
          {FLOW.map((s, i) => (
            <li key={s} data-s={i}>
              <span className="control-poster__dot" />
              <span className="control-poster__step">{label(s)}</span>
            </li>
          ))}
        </ol>
        {/* The order takes its stems from stock when it is placed (orders.ts), so the count drops
            as the order arrives. */}
        <div className="control-poster__stock">
          <span>{lang === 'es' ? 'Rosa Rubor · existencias' : 'Blush rose · in stock'}</span>
          <span className="control-poster__count">
            {/* The count before the order: it rolls away, so only the current one is read out. */}
            <span aria-hidden="true">48</span>
            <span>46</span>
          </span>
        </div>
      </div>
      <p className="control-poster__note">{lang === 'es' ? 'Vista ilustrativa · datos de demostración' : 'Illustrative view · demo data'}</p>
    </div>
  );
}
