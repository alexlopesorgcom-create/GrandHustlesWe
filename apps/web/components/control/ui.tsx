import type { ReactNode } from 'react';

/** Server-safe building blocks for Control pages (no client JavaScript). */
export function PageHead({ eyebrow, title, children, lead }: { eyebrow?: string; title: string; lead?: ReactNode; children?: ReactNode }) {
  return (
    <header className="ctl-head">
      <div>
        {eyebrow ? <p className="ctl-eyebrow">{eyebrow}</p> : null}
        <h1>{title}</h1>
        {lead ? <p className="ctl-lead">{lead}</p> : null}
      </div>
      {children ? <div className="ctl-head__actions">{children}</div> : null}
    </header>
  );
}

export function Card({ title, action, children, className }: { title?: string; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`ctl-card ${className ?? ''}`} aria-label={title}>
      {title || action ? (
        <header className="ctl-card__head">
          {title ? <h2>{title}</h2> : <span />}
          {action}
        </header>
      ) : null}
      {children}
    </section>
  );
}

export function Kpi({ label, value, note }: { label: string; value: ReactNode; note?: ReactNode }) {
  return (
    <div className="ctl-kpi">
      <span className="ctl-kpi__label">{label}</span>
      <strong className="ctl-kpi__value shv-num">{value}</strong>
      {note ? <span className="ctl-kpi__note">{note}</span> : null}
    </div>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="ctl-empty">{children}</p>;
}

export const money = (cents: number, currency = 'USD') => new Intl.NumberFormat('es-US', { style: 'currency', currency }).format(cents / 100);
/** Always in the business's zone, with its abbreviation, so a time is never ambiguous. */
export const dateTime = (iso: string, timeZone: string) =>
  new Intl.DateTimeFormat('es-US', { dateStyle: 'medium', timeStyle: 'short', timeZone }).format(new Date(iso));
