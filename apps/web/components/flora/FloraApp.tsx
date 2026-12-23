'use client';

import { useEffect, useMemo, useState } from 'react';
import { Button, Field, Notice, Segmented } from '@shinovare/design-system/react';
import {
  FLORA_BACKGROUNDS,
  FLORA_LIMITS,
  floraPageSchema,
  formatInZone,
  nextSlot,
  PAYMENT_STATUS_LABELS,
  type PaymentStatus,
  quoteFlora,
  suggestFloraComposition,
  withinHours,
  zoneAbbreviation,
  zonedToUtc,
  type FloraCatalogItem,
  type FloraComposition,
  type FloraPageContent,
  type FloraRibbonAttributes,
  type FloraStemAttributes,
  type FloraWrapAttributes,
} from '@shinovare/core/client';
import { useReducedMotion } from '@shinovare/motion-engine/react';
import { api, ApiError, idempotencyKey } from '@/lib/client/api';
import { BouquetStage } from './BouquetStage';
import { FlowerSwatch } from './art';
import { expandStems } from './layout';

export interface FloraSettings {
  currency: string;
  designFeeCents: number;
  pickupEnabled: boolean;
  deliveryEnabled: boolean;
  showStockToCustomers: boolean;
  acceptOrders: boolean;
  minLeadMinutes: number;
  taxRateBps: number;
  pickupHours: { open: string; close: string };
  deliveryZones: Array<{ id: string; name: string; feeCents: number }>;
  /** The shop's IANA zone: pickup and delivery times are chosen and shown on the shop's clock. */
  timeZone: string;
}

interface OrderResult {
  order: { id: string; number: number; totalCents: number; subtotalCents: number; deliveryCents: number; taxCents: number; paymentStatus: string; fulfillment: 'pickup' | 'delivery'; scheduledFor: string | null; items: Array<{ name: string; quantity: number; unitPriceCents: number }> };
  receiptKey: string;
  replayed: boolean;
  payment: { mode: 'none' | 'stripe_checkout'; url?: string; reason?: string };
}

type Tab = 'flowers' | 'greens' | 'wrap' | 'ribbon' | 'card';
const money = (cents: number, currency = 'USD') => new Intl.NumberFormat('es-US', { style: 'currency', currency }).format(cents / 100);

/**
 * Arrow-key movement for tablists and radiogroups (WAI-ARIA pattern): focus moves to the
 * next enabled item and selects it, Home/End jump to the ends.
 */
function arrowNav(e: React.KeyboardEvent<HTMLElement>, selector: string) {
  const keys = ['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp', 'Home', 'End'];
  if (!keys.includes(e.key)) return;
  const items = Array.from(e.currentTarget.querySelectorAll<HTMLButtonElement>(selector)).filter((b) => !b.disabled);
  const i = items.indexOf(document.activeElement as HTMLButtonElement);
  if (i < 0 || !items.length) return;
  e.preventDefault();
  const next =
    e.key === 'Home' ? 0 : e.key === 'End' ? items.length - 1 : e.key === 'ArrowRight' || e.key === 'ArrowDown' ? (i + 1) % items.length : (i - 1 + items.length) % items.length;
  items[next]!.focus();
  items[next]!.click();
}


export function FloraApp({
  tenantSlug,
  content: publishedContent,
  catalog: initialCatalog,
  settings,
  initial,
  sharedCode,
  embed,
  preview = false,
}: {
  tenantSlug: string;
  content: FloraPageContent;
  catalog: FloraCatalogItem[];
  settings: FloraSettings;
  initial: FloraComposition | null;
  sharedCode: string | null;
  embed: boolean;
  /** Inside SHINOVARE Control's editor: shows the unpublished draft sent by the parent window. */
  preview?: boolean;
}) {
  const reduced = useReducedMotion();
  const [content, setContent] = useState(publishedContent);
  useEffect(() => {
    if (!preview) return;
    const onMsg = (e: MessageEvent) => {
      if (e.origin !== window.location.origin || e.source !== window.parent || e.data?.type !== 'shv:flora-preview') return;
      const parsed = floraPageSchema.safeParse(e.data.content);
      if (parsed.success) setContent(parsed.data);
    };
    window.addEventListener('message', onMsg);
    window.parent.postMessage({ type: 'shv:flora-preview-ready' }, window.location.origin);
    return () => window.removeEventListener('message', onMsg);
  }, [preview]);
  const [catalog, setCatalog] = useState(initialCatalog);
  const stemsCatalog = catalog.filter((c) => c.kind === 'stem');
  const flowers = stemsCatalog.filter((c) => (c.attributes as FloraStemAttributes).role !== 'greenery');
  const greens = stemsCatalog.filter((c) => (c.attributes as FloraStemAttributes).role === 'greenery');
  const wraps = catalog.filter((c) => c.kind === 'wrap');
  const ribbons = catalog.filter((c) => c.kind === 'ribbon');
  const cardProduct = catalog.find((c) => c.kind === 'card');

  // A first visit starts from the house suggestion (resolved against live stock); a shared link restores that design.
  const [start] = useState(() => initial ?? suggestFloraComposition(initialCatalog));
  const [qty, setQty] = useState<Record<string, number>>(() => Object.fromEntries(start.stems.map((s) => [s.productId, s.quantity])));
  const [wrapId, setWrapId] = useState<string | null>(start.wrapId ?? wraps[0]?.id ?? null);
  const [ribbonId, setRibbonId] = useState<string | null>(initial ? initial.ribbonId : (start.ribbonId ?? null));
  const [card, setCard] = useState<{ to: string; message: string; from: string } | null>(start.card ?? null);
  const [tab, setTab] = useState<Tab>('flowers');
  const [step, setStep] = useState<'compose' | 'checkout' | 'done'>('compose');
  const [share, setShare] = useState<{ code: string; url: string } | null>(sharedCode ? { code: sharedCode, url: '' } : null);
  const [saving, setSaving] = useState(false);
  const [result, setResult] = useState<OrderResult | null>(null);
  const [notice, setNotice] = useState<{ tone: 'info' | 'warning' | 'danger' | 'success'; text: string } | null>(sharedCode ? { tone: 'info', text: `Abriste un diseño guardado (${sharedCode}). Puedes modificarlo.` } : null);
  const go = (next: 'compose' | 'checkout' | 'done') => {
    setStep(next);
    setNotice(null);
    // bring the panel's heading into view (the summary bar and sticky stage can hide it)
    requestAnimationFrame(() => document.getElementById('componer')?.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' }));
  };
  // Confirmations fade on their own; errors stay until dismissed.
  useEffect(() => {
    if (!notice || notice.tone === 'danger' || notice.tone === 'warning') return;
    const t = setTimeout(() => setNotice(null), 9000);
    return () => clearTimeout(t);
  }, [notice]);

  const composition: FloraComposition = useMemo(
    () => ({ stems: Object.entries(qty).filter(([, q]) => q > 0).map(([productId, quantity]) => ({ productId, quantity })), wrapId, ribbonId, card }),
    [qty, wrapId, ribbonId, card],
  );
  const quote = useMemo(() => quoteFlora(catalog, composition, { designFeeCents: settings.designFeeCents }), [catalog, composition, settings.designFeeCents]);
  const instances = useMemo(() => expandStems(catalog, composition.stems), [catalog, composition.stems]);
  const wrap = wraps.find((w) => w.id === wrapId);
  const ribbon = ribbons.find((r) => r.id === ribbonId);

  const change = (id: string, delta: number) => {
    const item = catalog.find((c) => c.id === id)!;
    setQty((cur) => {
      const now = cur[id] ?? 0;
      const total = Object.values(cur).reduce((a, b) => a + b, 0);
      let next = Math.max(0, now + delta);
      if (item.trackInventory) next = Math.min(next, item.stock);
      if (delta > 0 && total >= FLORA_LIMITS.maxStems) next = now;
      return { ...cur, [id]: next };
    });
    setShare(null);
  };

  const applyComposition = (c: FloraComposition) => {
    setQty(Object.fromEntries(c.stems.map((s) => [s.productId, s.quantity])));
    if (c.wrapId) setWrapId(c.wrapId);
    setRibbonId(c.ribbonId);
    setShare(null);
  };

  const save = async () => {
    setSaving(true);
    try {
      const r = await api<{ code: string }>(`/api/storefront/${tenantSlug}/configurations`, { body: { kind: 'flora', data: composition } });
      const url = `${window.location.origin}/lab/flora?c=${r.code}`;
      setShare({ code: r.code, url });
      window.history.replaceState(null, '', `?c=${r.code}${embed ? '&embed=1' : ''}`);
      setNotice({ tone: 'success', text: `Diseño guardado con el código ${r.code}. Cualquiera con el enlace puede abrirlo.` });
    } catch (e) {
      setNotice({ tone: 'danger', text: (e as Error).message });
    } finally {
      setSaving(false);
    }
  };

  const bg = FLORA_BACKGROUNDS[content.background];
  const stockLabel = (item: FloraCatalogItem) => {
    if (!item.trackInventory) return null;
    if (item.stock === 0) return 'Agotado';
    if (settings.showStockToCustomers && item.stock <= 12) return `Quedan ${item.stock}`;
    return null;
  };

  const productRow = (item: FloraCatalogItem) => {
    const a = item.attributes as FloraStemAttributes;
    const q = qty[item.id] ?? 0;
    const out = item.trackInventory && item.stock === 0;
    const atMax = item.trackInventory && q >= item.stock;
    const sl = stockLabel(item);
    return (
      <li key={item.id} className="flora-item" data-selected={q > 0 || undefined} data-out={out || undefined}>
        {item.imageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element -- tenant uploads served from our own media route
          <img className="flora-item__photo" src={item.imageUrl} alt="" width={58} height={58} loading="lazy" decoding="async" />
        ) : (
          <FlowerSwatch species={a.species} palette={a.palette} id={item.id.slice(0, 8)} size={58} />
        )}
        <div className="flora-item__text">
          <span className="flora-item__name">{item.name}</span>
          <span className="flora-item__meta">
            {a.colorName} · {money(item.priceCents, settings.currency)}
            {sl ? <em data-low={item.stock <= 5 || undefined}> · {sl}</em> : null}
          </span>
        </div>
        <div className="flora-stepper" role="group" aria-label={`Cantidad de ${item.name}`}>
          <button type="button" onClick={() => change(item.id, -1)} disabled={q === 0} aria-label={`Quitar una ${item.name}`}>
            −
          </button>
          <output aria-live="polite">{q}</output>
          <button type="button" onClick={() => change(item.id, 1)} disabled={out || atMax} aria-label={`Añadir una ${item.name}`}>
            +
          </button>
        </div>
      </li>
    );
  };

  const stageLabel = `Vista previa del ramo: ${quote.stemCount} tallos${wrap ? `, ${wrap.name}` : ''}${ribbon ? `, ${ribbon.name}` : ''}. Las flechas izquierda y derecha lo giran.`;

  return (
    <div className="flora" data-embed={embed || undefined} data-preview={preview || undefined} data-bg={content.background} data-step={step} style={{ ['--flora-bg' as string]: bg.bg, ['--flora-ink' as string]: bg.ink, ['--flora-accent' as string]: content.accent }}>
      {preview ? <p className="flora-preview-flag">Vista previa del borrador · los clientes no la ven hasta que publiques</p> : null}
      {!embed && content.announcement ? <p className="flora-announce">{content.announcement}</p> : null}
      {!embed ? (
        <header className="flora-header">
          <a href="/lab/flora" className="flora-logo">
            Atelier <em>Flora</em>
          </a>
          <nav aria-label="Atelier Flora">
            <a href="#componer">Ramo a medida</a>
            <a href="#como">Cómo funciona</a>
          </nav>
          <span className="flora-demo-badge">Tienda ficticia · demostración</span>
        </header>
      ) : null}

      <main className="flora-main" id="contenido">
        {!embed ? (
          <section className="flora-hero" aria-labelledby="flora-title">
            <p className="flora-eyebrow">{content.heroEyebrow}</p>
            <h1 id="flora-title" className="flora-title">
              {content.heroTitle}
            </h1>
            <p className="flora-sub">{content.heroSubtitle}</p>
            <a className="flora-cta" href="#componer">
              {content.ctaLabel}
            </a>
          </section>
        ) : null}

        <section id="componer" className="flora-composer" aria-label="Compositor de ramos">
          <div className="flora-composer__stage">
            <BouquetStage
              stems={instances}
              wrap={wrap ? { id: wrap.id, attrs: wrap.attributes as FloraWrapAttributes } : null}
              ribbon={ribbon ? { id: ribbon.id, attrs: ribbon.attributes as FloraRibbonAttributes } : null}
              cardTo={card ? card.to : null}
              reducedMotion={reduced}
              label={stageLabel}
              hint="Arrastra para girar el ramo"
              empty={{ title: 'Tu ramo empieza aquí', body: 'Elige una flor de la lista y mira cómo toma su lugar.' }}
            />
            <div className="flora-stage-tools">
              <button type="button" className="flora-link" onClick={() => applyComposition({ stems: [], wrapId, ribbonId, card })} disabled={quote.stemCount === 0 || step !== 'compose'}>
                Vaciar ramo
              </button>
              <button type="button" className="flora-link" onClick={() => applyComposition(suggestFloraComposition(catalog))} disabled={step !== 'compose'}>
                Ramo sugerido
              </button>
            </div>
          </div>

          <div className="flora-composer__panel">
            {step === 'compose' ? (
              <>
                <div className="flora-tabs" role="tablist" aria-label="Elementos del ramo" onKeyDown={(e) => arrowNav(e, '[role="tab"]')}>
                  {(
                    [
                      ['flowers', 'Flores'],
                      ['greens', 'Follaje'],
                      ['wrap', 'Envoltura'],
                      ['ribbon', 'Listón'],
                      ['card', 'Tarjeta'],
                    ] as Array<[Tab, string]>
                  ).map(([id, label]) => (
                    <button key={id} type="button" role="tab" aria-selected={tab === id} aria-controls={`flora-${id}`} id={`flora-tab-${id}`} tabIndex={tab === id ? 0 : -1} className="flora-tab" onClick={() => setTab(id)}>
                      {label}
                    </button>
                  ))}
                </div>
                <div id={`flora-${tab}`} role="tabpanel" aria-labelledby={`flora-tab-${tab}`} className="flora-tabpanel">
                  {tab === 'flowers' || tab === 'greens' ? (
                    <ul className="flora-list">
                      {(tab === 'flowers' ? flowers : greens).map((item) => productRow(item))}
                    </ul>
                  ) : null}
                  {tab === 'wrap' ? (
                    <div className="flora-options" role="radiogroup" aria-label="Envoltura" onKeyDown={(e) => arrowNav(e, '[role="radio"]')}>
                      {wraps.map((w) => {
                        const a = w.attributes as FloraWrapAttributes;
                        return (
                          <button key={w.id} type="button" role="radio" aria-checked={wrapId === w.id} tabIndex={wrapId === w.id ? 0 : -1} className="flora-option" onClick={() => setWrapId(w.id)} disabled={w.trackInventory && w.stock === 0}>
                            <span className="flora-option__swatch" style={{ background: a.texture === 'cellophane' ? `linear-gradient(135deg, ${a.color}55, #ffffff)` : `linear-gradient(135deg, ${a.color}, ${a.edge})` }} />
                            <span className="flora-option__name">{w.name}</span>
                            <span className="flora-option__meta">
                              {a.colorName} · {money(w.priceCents, settings.currency)}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  ) : null}
                  {tab === 'ribbon' ? (
                    <div className="flora-options" role="radiogroup" aria-label="Listón" onKeyDown={(e) => arrowNav(e, '[role="radio"]')}>
                      <button type="button" role="radio" aria-checked={ribbonId === null} tabIndex={ribbonId === null ? 0 : -1} className="flora-option" onClick={() => setRibbonId(null)}>
                        <span className="flora-option__swatch" style={{ background: '#b59a6a' }} />
                        <span className="flora-option__name">Solo cordel natural</span>
                        <span className="flora-option__meta">Incluido</span>
                      </button>
                      {ribbons.map((r) => {
                        const a = r.attributes as FloraRibbonAttributes;
                        return (
                          <button key={r.id} type="button" role="radio" aria-checked={ribbonId === r.id} tabIndex={ribbonId === r.id ? 0 : -1} className="flora-option" onClick={() => setRibbonId(r.id)} disabled={r.trackInventory && r.stock === 0}>
                            <span className="flora-option__swatch" style={{ background: a.color }} />
                            <span className="flora-option__name">{r.name}</span>
                            <span className="flora-option__meta">
                              {a.colorName} · {money(r.priceCents, settings.currency)}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  ) : null}
                  {tab === 'card' ? (
                    <div className="flora-card-form">
                      <label className="shv-check">
                        <input type="checkbox" checked={card !== null} onChange={(e) => setCard(e.target.checked ? { to: '', message: '', from: '' } : null)} />
                        <span>
                          Añadir tarjeta de dedicatoria {cardProduct ? `(${money(cardProduct.priceCents, settings.currency)})` : ''}
                        </span>
                      </label>
                      {card ? (
                        <>
                          <Field label="Para">{(p) => <input {...p} className="shv-input" maxLength={60} value={card.to} onChange={(e) => setCard({ ...card, to: e.target.value })} />}</Field>
                          <Field label="Mensaje" hint={`${card.message.length}/300`}>
                            {(p) => <textarea {...p} className="shv-textarea" rows={4} maxLength={300} value={card.message} onChange={(e) => setCard({ ...card, message: e.target.value })} />}
                          </Field>
                          <Field label="De parte de">{(p) => <input {...p} className="shv-input" maxLength={60} value={card.from} onChange={(e) => setCard({ ...card, from: e.target.value })} />}</Field>
                        </>
                      ) : null}
                    </div>
                  ) : null}
                </div>
              </>
            ) : step === 'checkout' ? (
              <Checkout
                tenantSlug={tenantSlug}
                settings={settings}
                composition={composition}
                subtotalCents={quote.subtotalCents}
                onBack={() => go('compose')}
                onDone={(r) => {
                  setResult(r);
                  go('done');
                  // reflect sold stock locally until the next page load
                  setCatalog((cat) => cat.map((c) => {
                    const line = quote.lines.find((l) => l.productId === c.id);
                    return line && c.trackInventory ? { ...c, stock: Math.max(0, c.stock - line.quantity) } : c;
                  }));
                }}
              />
            ) : result ? (
              <Confirmation
                timeZone={settings.timeZone}
                result={result}
                currency={settings.currency}
                onNew={() => {
                  setQty({});
                  setCard(null);
                  setShare(null);
                  setResult(null);
                  go('compose');
                  window.history.replaceState(null, '', embed ? '?embed=1' : window.location.pathname);
                }}
              />
            ) : null}
          </div>
        </section>

        {step === 'compose' ? (
          <aside className="flora-summary" aria-label="Resumen del ramo">
            <div className="flora-summary__lines">
              <span>
                {quote.stemCount} tallos<span className="flora-wide"> de {FLORA_LIMITS.maxStems} posibles</span>
              </span>
              <strong>{money(quote.subtotalCents, settings.currency)}</strong>
              {quote.issues.length ? <span className="flora-summary__issue">{quote.issues[0]!.message}</span> : <span className="flora-summary__ok">Listo para pedir</span>}
            </div>
            <div className="flora-summary__actions">
              <button type="button" className="flora-ghost" onClick={save} disabled={preview || saving || quote.stemCount === 0}>
                {saving ? 'Guardando…' : (
                  // One inline box: as separate flex items, the space before "diseño" would collapse.
                  <span>
                    Guardar<span className="flora-wide"> diseño</span>
                  </span>
                )}
              </button>
              <button type="button" className="flora-primary" disabled={preview || !quote.ok || !settings.acceptOrders} onClick={() => go('checkout')}>
                {settings.acceptOrders ? (
                  <span>
                    Continuar<span className="flora-wide"> al pedido</span>
                  </span>
                ) : (
                  'Pedidos pausados'
                )}
              </button>
            </div>
          </aside>
        ) : null}

        <div className="flora-notices" aria-live="polite">
          {notice ? (
            <div className="flora-notice">
              <Notice tone={notice.tone}>{notice.text}</Notice>
              <button type="button" className="flora-notice__close" aria-label="Cerrar aviso" onClick={() => setNotice(null)}>
                ×
              </button>
            </div>
          ) : null}
          {share?.url && step === 'compose' ? (
            <div className="flora-share">
              <input className="shv-input" readOnly value={share.url} aria-label="Enlace del diseño" onFocus={(e) => e.currentTarget.select()} />
              <Button
                size="s"
                variant="secondary"
                onClick={() =>
                  navigator.clipboard
                    ?.writeText(share.url)
                    .then(() => setNotice({ tone: 'success', text: 'Enlace copiado.' }))
                    .catch(() => setNotice({ tone: 'warning', text: 'El navegador no permitió copiar; selecciona el enlace y cópialo.' }))
                }
              >
                Copiar
              </Button>
            </div>
          ) : null}
        </div>

        {!embed ? (
          <>
            <section id="como" className="flora-how" aria-labelledby="como-title">
              <h2 id="como-title">Cómo funciona</h2>
              <ol>
                <li>
                  <strong>Elige cada tallo.</strong> El ramo se arma frente a ti; el precio sale del inventario real de la tienda.
                </li>
                <li>
                  <strong>Viste el ramo.</strong> Envoltura, listón y una tarjeta escrita a mano.
                </li>
                <li>
                  <strong>Recoge o recibe.</strong> Programa la hora; el pedido aparece en el panel del negocio en segundos.
                </li>
              </ol>
            </section>
          </>
        ) : null}
      </main>

      {!embed ? (
        <>
          <footer className="flora-footer">
            <p>{content.footerNote}</p>
            <p>
              Tecnología <a href="/es">SHINOVARE</a> · El contenido de esta página se edita desde <a href="/control">SHINOVARE Control</a>.
            </p>
          </footer>
        </>
      ) : null}
    </div>
  );
}

function Checkout({
  tenantSlug,
  settings,
  composition,
  subtotalCents,
  onBack,
  onDone,
}: {
  tenantSlug: string;
  settings: FloraSettings;
  composition: FloraComposition;
  subtotalCents: number;
  onBack: () => void;
  onDone: (r: OrderResult) => void;
}) {
  const [key] = useState(() => idempotencyKey());
  const [fulfillment, setFulfillment] = useState<'pickup' | 'delivery'>(settings.pickupEnabled ? 'pickup' : 'delivery');
  const firstSlot = (f: 'pickup' | 'delivery') => nextSlot(Date.now(), settings.timeZone, settings.minLeadMinutes, f === 'pickup' ? settings.pickupHours : undefined);
  const [when, setWhen] = useState(() => firstSlot(settings.pickupEnabled ? 'pickup' : 'delivery'));
  const changeFulfillment = (f: 'pickup' | 'delivery') => {
    setFulfillment(f);
    // Moving to pickup: keep the chosen time only if the shop is open then.
    if (f === 'pickup') {
      let ok = false;
      try {
        ok = withinHours(zonedToUtc(when, settings.timeZone), settings.timeZone, settings.pickupHours);
      } catch {
        ok = false;
      }
      if (!ok) setWhen(firstSlot('pickup'));
    }
  };
  const zoneLabel = zoneAbbreviation(settings.timeZone);
  const [zoneId, setZoneId] = useState(settings.deliveryZones[0]?.id ?? '');
  const [form, setForm] = useState({ name: '', email: '', phone: '', address: '', note: '' });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const zone = settings.deliveryZones.find((z) => z.id === zoneId);
  const delivery = fulfillment === 'delivery' ? (zone?.feeCents ?? 0) : 0;
  const tax = Math.round(((subtotalCents + delivery) * settings.taxRateBps) / 10_000);
  const total = subtotalCents + delivery + tax;
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    let scheduledFor: string | undefined;
    try {
      scheduledFor = when ? zonedToUtc(when, settings.timeZone).toISOString() : undefined;
    } catch {
      setErrors({ scheduledFor: 'Fecha y hora no válidas' });
      return;
    }
    setBusy(true);
    setErrors({});
    setError(null);
    try {
      const r = await api<OrderResult>(`/api/storefront/${tenantSlug}/orders`, {
        body: {
          idempotencyKey: key,
          composition,
          fulfillment,
          scheduledFor,
          customer: { name: form.name, email: form.email, phone: form.phone },
          deliveryAddress: fulfillment === 'delivery' ? form.address : undefined,
          deliveryZoneId: fulfillment === 'delivery' ? zoneId : undefined,
          note: form.note,
        },
      });
      if (r.payment.mode === 'stripe_checkout' && r.payment.url) {
        window.location.href = r.payment.url;
        return;
      }
      onDone(r);
    } catch (err) {
      if (err instanceof ApiError) {
        const f = err.details?.fields ?? {};
        setErrors(Object.fromEntries(Object.entries(f).map(([k, v]) => [k.replace('customer.', ''), v])));
        setError(err.status === 0 ? err.message : err.message);
      } else setError('No se pudo enviar el pedido.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <form className="flora-checkout" onSubmit={submit} noValidate>
      <button type="button" className="flora-back" onClick={onBack}>
        ← Volver al ramo
      </button>
      <h2>Tu pedido</h2>
      <Segmented
        label="Entrega"
        value={fulfillment}
        onChange={changeFulfillment}
        options={[
          ...(settings.pickupEnabled ? [{ value: 'pickup' as const, label: `Recoger (${settings.pickupHours.open}–${settings.pickupHours.close})` }] : []),
          ...(settings.deliveryEnabled ? [{ value: 'delivery' as const, label: 'Entrega a domicilio' }] : []),
        ]}
      />
      <Field label={fulfillment === 'pickup' ? 'Fecha y hora de recogida' : 'Fecha y hora de entrega'} hint={`Hora de la tienda (${zoneLabel}) · mínimo ${settings.minLeadMinutes} minutos de anticipación`} error={errors.scheduledFor}>
        {(p) => <input {...p} type="datetime-local" className="shv-input" value={when} onChange={(e) => setWhen(e.target.value)} required />}
      </Field>
      {fulfillment === 'delivery' ? (
        <>
          <Field label="Zona de entrega" error={errors.deliveryZoneId}>
            {(p) => (
              <select {...p} className="shv-select" value={zoneId} onChange={(e) => setZoneId(e.target.value)}>
                {settings.deliveryZones.map((z) => (
                  <option key={z.id} value={z.id}>
                    {z.name} · {money(z.feeCents, settings.currency)}
                  </option>
                ))}
              </select>
            )}
          </Field>
          <Field label="Dirección" error={errors.deliveryAddress}>
            {(p) => <input {...p} className="shv-input" autoComplete="street-address" value={form.address} onChange={set('address')} />}
          </Field>
        </>
      ) : null}
      <Field label="Nombre" error={errors.name}>
        {(p) => <input {...p} className="shv-input" autoComplete="name" value={form.name} onChange={set('name')} />}
      </Field>
      <div className="flora-grid-2">
        <Field label="Correo" error={errors.email}>
          {(p) => <input {...p} type="email" className="shv-input" autoComplete="email" value={form.email} onChange={set('email')} />}
        </Field>
        <Field label="Teléfono" optional="opcional" error={errors.phone}>
          {(p) => <input {...p} type="tel" className="shv-input" autoComplete="tel" value={form.phone} onChange={set('phone')} />}
        </Field>
      </div>
      <Field label="Nota para la florista" optional="opcional">
        {(p) => <textarea {...p} className="shv-textarea" rows={2} maxLength={500} value={form.note} onChange={set('note')} />}
      </Field>
      <dl className="flora-totals">
        <dt>Ramo</dt>
        <dd>{money(subtotalCents, settings.currency)}</dd>
        {fulfillment === 'delivery' ? (
          <>
            <dt>Entrega</dt>
            <dd>{money(delivery, settings.currency)}</dd>
          </>
        ) : null}
        {tax ? (
          <>
            <dt>Impuestos</dt>
            <dd>{money(tax, settings.currency)}</dd>
          </>
        ) : null}
        <dt className="flora-totals__total">Total</dt>
        <dd className="flora-totals__total">{money(total, settings.currency)}</dd>
      </dl>
      <Notice tone="info">Demostración: el pago en línea no está activado. El pedido se registra en la base de datos del negocio y aparece en su panel; no se cobra ni se entrega nada.</Notice>
      {error ? <Notice tone="danger">{error}</Notice> : null}
      <button type="submit" className="flora-primary" disabled={busy}>
        {busy ? 'Enviando…' : `Confirmar pedido · ${money(total, settings.currency)}`}
      </button>
    </form>
  );
}

function Confirmation({ result, currency, timeZone, onNew }: { result: OrderResult; currency: string; timeZone: string; onNew: () => void }) {
  const o = result.order;
  return (
    <div className="flora-done" role="status">
      <p className="flora-eyebrow">Pedido registrado</p>
      <h2>Nº {o.number}</h2>
      <p>
        {o.fulfillment === 'pickup' ? 'Recogida' : 'Entrega'}
        {o.scheduledFor ? ` · ${formatInZone(o.scheduledFor, timeZone, { dateStyle: 'medium', timeStyle: 'short' })} (${zoneAbbreviation(timeZone)})` : ''}
      </p>
      <ul className="flora-done__items">
        {o.items.map((i) => (
          <li key={i.name}>
            <span>
              {i.quantity} × {i.name}
            </span>
            <span>{money(i.unitPriceCents * i.quantity, currency)}</span>
          </li>
        ))}
      </ul>
      <p className="flora-done__total">
        Total <strong>{money(o.totalCents, currency)}</strong>
      </p>
      <Notice tone="warning">
        {result.payment.reason ?? 'El pago en línea no está activado en esta demostración'}. Estado del pago: <strong>{PAYMENT_STATUS_LABELS[o.paymentStatus as PaymentStatus] ?? o.paymentStatus}</strong>.
      </Notice>
      <p className="flora-done__links">
        <a href={`/lab/flora/pedido/${o.id}?k=${encodeURIComponent(result.receiptKey)}`}>Ver comprobante</a>
        <button type="button" className="flora-ghost" onClick={onNew}>
          Componer otro ramo
        </button>
      </p>
    </div>
  );
}
