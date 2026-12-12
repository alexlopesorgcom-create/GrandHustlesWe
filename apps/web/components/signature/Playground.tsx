'use client';

import { useState, type ReactNode } from 'react';
import {
  BeforeAfter,
  Button,
  Chip,
  DELIVERY_STATUS,
  Field,
  IndexList,
  Isotipo,
  Notice,
  Segmented,
  StatusBadge,
  Switch,
  ToastProvider,
  Tone,
  Wordmark,
  useToast,
  type DeliveryStatus,
} from '@shinovare/design-system/react';
import type { Lang } from '@/lib/content/site';

const COPY = {
  es: {
    buttons: 'Botones',
    variants: { primary: 'Principal', secondary: 'Secundario', ghost: 'Contorno', quiet: 'Discreto', danger: 'Peligro' },
    sizes: 'Tamaños',
    size: { s: 'Pequeño', m: 'Mediano', l: 'Grande' },
    states: 'Estados',
    save: 'Guardar',
    saving: 'Guardando…',
    disabled: 'No disponible',
    next: 'Continuar',
    fields: 'Campos',
    email: 'Correo electrónico',
    emailHint: 'Valida al salir del campo.',
    emailError: 'Escribe un correo válido, por ejemplo nombre@dominio.com.',
    industry: 'Industria',
    message: 'Mensaje',
    optional: 'Opcional',
    messageHint: 'Máximo 280 caracteres.',
    selection: 'Selección',
    fulfillment: 'Entrega',
    pickup: 'Recogida',
    delivery: 'Envío',
    filters: 'Filtros',
    filterNames: ['Rosas', 'Tulipanes', 'Eucalipto'],
    accept: 'Aceptar pedidos',
    status: 'Estados de entrega',
    statusLede: 'Los cinco estados del proyecto y la clasificación de trabajos. Siempre con texto, nunca solo con color.',
    tones: 'Tonos',
    toneNames: { success: 'Correcto', warning: 'Atención', danger: 'Error', info: 'Información', neutral: 'Neutro' },
    notices: 'Avisos',
    noticeText: {
      info: 'El pago en línea no está activado en esta demostración.',
      success: 'Cambios publicados. La versión anterior queda en el historial.',
      warning: 'Configura la zona horaria de la tienda antes de aceptar recogidas.',
      danger: 'No se pudo guardar. Revisa tu conexión e inténtalo de nuevo.',
    },
    toasts: 'Notificaciones',
    toastText: { info: 'Borrador guardado.', success: 'Pedido marcado como listo.', warning: 'Quedan 2 unidades en stock.', danger: 'No se pudo conectar con el servidor.' },
    show: 'Mostrar',
    index: 'Índice',
    indexItems: ['Ir a Color', 'Ir a Movimiento', 'Ir a Industrias'],
    compare: 'Comparación',
    compareLabels: ['Genérico', 'SIGNATURE'] as [string, string],
    compareLabel: 'Comparar una tarjeta genérica con SIGNATURE',
    genericTitle: 'Tarjeta de producto',
    brand: 'Marca',
  },
  en: {
    buttons: 'Buttons',
    variants: { primary: 'Primary', secondary: 'Secondary', ghost: 'Outline', quiet: 'Quiet', danger: 'Danger' },
    sizes: 'Sizes',
    size: { s: 'Small', m: 'Medium', l: 'Large' },
    states: 'States',
    save: 'Save',
    saving: 'Saving…',
    disabled: 'Unavailable',
    next: 'Continue',
    fields: 'Fields',
    email: 'Email',
    emailHint: 'Validated when you leave the field.',
    emailError: 'Enter a valid email, for example name@domain.com.',
    industry: 'Industry',
    message: 'Message',
    optional: 'Optional',
    messageHint: '280 characters at most.',
    selection: 'Selection',
    fulfillment: 'Fulfilment',
    pickup: 'Pickup',
    delivery: 'Delivery',
    filters: 'Filters',
    filterNames: ['Roses', 'Tulips', 'Eucalyptus'],
    accept: 'Accept orders',
    status: 'Delivery states',
    statusLede: 'The project’s five states and the work classification. Always with text, never colour alone.',
    tones: 'Tones',
    toneNames: { success: 'Success', warning: 'Attention', danger: 'Error', info: 'Information', neutral: 'Neutral' },
    notices: 'Notices',
    noticeText: {
      info: 'Online payment is not enabled in this demo.',
      success: 'Changes published. The previous version stays in the history.',
      warning: 'Set the store’s time zone before accepting pickups.',
      danger: 'Could not save. Check your connection and try again.',
    },
    toasts: 'Notifications',
    toastText: { info: 'Draft saved.', success: 'Order marked as ready.', warning: '2 units left in stock.', danger: 'Could not reach the server.' },
    show: 'Show',
    index: 'Index',
    indexItems: ['Go to Colour', 'Go to Motion', 'Go to Industries'],
    compare: 'Comparison',
    compareLabels: ['Generic', 'SIGNATURE'] as [string, string],
    compareLabel: 'Compare a generic card with SIGNATURE',
    genericTitle: 'Product card',
    brand: 'Mark',
  },
} as const;

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const INDUSTRIES = ['Floristería', 'Relojería', 'Restaurante', 'Moda'];
const INDUSTRIES_EN = ['Florist', 'Watchmaking', 'Restaurant', 'Fashion'];

function Card({ title, children, wide }: { title: string; children: ReactNode; wide?: boolean }) {
  return (
    <section className={`sg-card shv-panel${wide ? ' sg-card--wide' : ''}`} aria-label={title}>
      <h3 className="sg-card__title">{title}</h3>
      {children}
    </section>
  );
}

function Toasts({ lang }: { lang: Lang }) {
  const t = COPY[lang];
  const toast = useToast();
  return (
    <div className="sg-row">
      {(['info', 'success', 'warning', 'danger'] as const).map((tone) => (
        <Button key={tone} variant="ghost" size="s" onClick={() => toast(t.toastText[tone], tone)}>
          {t.show}: {t.toneNames[tone]}
        </Button>
      ))}
    </div>
  );
}

export function ComponentsPlayground({ lang }: { lang: Lang }) {
  const t = COPY[lang];
  const [saving, setSaving] = useState(false);
  const [email, setEmail] = useState('');
  const [emailError, setEmailError] = useState<string | null>(null);
  const [industry, setIndustry] = useState(0);
  const [message, setMessage] = useState('');
  const [mode, setMode] = useState<'pickup' | 'delivery'>('pickup');
  const [filters, setFilters] = useState<boolean[]>([true, false, false]);
  const [accept, setAccept] = useState(true);

  const save = () => {
    setSaving(true);
    window.setTimeout(() => setSaving(false), 1400);
  };

  return (
    <ToastProvider>
      <div className="sg-play">
        <Card title={t.buttons} wide>
          <div className="sg-row">
            {(Object.keys(t.variants) as Array<keyof typeof t.variants>).map((v) => (
              <Button key={v} variant={v}>
                {t.variants[v]}
              </Button>
            ))}
          </div>
          <p className="sg-card__label">{t.sizes}</p>
          <div className="sg-row sg-row--end">
            {(['s', 'm', 'l'] as const).map((s) => (
              <Button key={s} size={s} variant="secondary">
                {t.size[s]}
              </Button>
            ))}
          </div>
          <p className="sg-card__label">{t.states}</p>
          <div className="sg-row">
            <Button loading={saving} onClick={save}>
              {saving ? t.saving : t.save}
            </Button>
            <Button arrow variant="secondary">
              {t.next}
            </Button>
            <Button disabled variant="ghost">
              {t.disabled}
            </Button>
          </div>
        </Card>

        <Card title={t.fields}>
          <div className="sg-stack">
            <Field label={t.email} hint={t.emailHint} error={emailError}>
              {(p) => (
                <input
                  {...p}
                  className="shv-input"
                  type="email"
                  autoComplete="off"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (emailError && EMAIL.test(e.target.value)) setEmailError(null);
                  }}
                  onBlur={() => setEmailError(email && !EMAIL.test(email) ? t.emailError : null)}
                />
              )}
            </Field>
            <Field label={t.industry}>
              {(p) => (
                <select {...p} className="shv-select" value={industry} onChange={(e) => setIndustry(Number(e.target.value))}>
                  {(lang === 'es' ? INDUSTRIES : INDUSTRIES_EN).map((name, i) => (
                    <option key={name} value={i}>
                      {name}
                    </option>
                  ))}
                </select>
              )}
            </Field>
            <Field label={t.message} optional={t.optional} hint={`${t.messageHint} ${message.length}/280`}>
              {(p) => <textarea {...p} className="shv-textarea" maxLength={280} rows={3} value={message} onChange={(e) => setMessage(e.target.value)} />}
            </Field>
          </div>
        </Card>

        <Card title={t.selection}>
          <div className="sg-stack">
            <div>
              <p className="sg-card__label" style={{ marginTop: 0 }}>
                {t.fulfillment}
              </p>
              <Segmented
                label={t.fulfillment}
                value={mode}
                onChange={setMode}
                options={[
                  { value: 'pickup', label: t.pickup },
                  { value: 'delivery', label: t.delivery },
                ]}
              />
            </div>
            <div>
              <p className="sg-card__label" id="sg-filters">
                {t.filters}
              </p>
              <div className="sg-row" role="group" aria-labelledby="sg-filters">
                {t.filterNames.map((name, i) => (
                  <Chip key={name} pressed={filters[i] ?? false} onToggle={() => setFilters((f) => f.map((v, j) => (j === i ? !v : v)))}>
                    {name}
                  </Chip>
                ))}
              </div>
            </div>
            <Switch checked={accept} onChange={setAccept} label={t.accept} />
          </div>
        </Card>

        <Card title={t.status} wide>
          <p className="sg-card__lede">{t.statusLede}</p>
          <div className="sg-row">
            {(Object.keys(DELIVERY_STATUS) as DeliveryStatus[]).map((s) => (
              <StatusBadge key={s} status={s} lang={lang} />
            ))}
          </div>
          <p className="sg-card__label">{t.tones}</p>
          <div className="sg-row">
            {(['success', 'warning', 'danger', 'info', 'neutral'] as const).map((tone) => (
              <Tone key={tone} tone={tone}>
                {t.toneNames[tone]}
              </Tone>
            ))}
          </div>
        </Card>

        <Card title={t.notices} wide>
          <div className="sg-notices">
            {(['info', 'success', 'warning', 'danger'] as const).map((tone) => (
              <Notice key={tone} tone={tone}>
                {t.noticeText[tone]}
              </Notice>
            ))}
          </div>
          <p className="sg-card__label">{t.toasts}</p>
          <Toasts lang={lang} />
        </Card>

        <Card title={t.index}>
          <IndexList
            items={[
              { href: '#color', label: t.indexItems[0] },
              { href: '#motion', label: t.indexItems[1], primary: true },
              { href: '#industries', label: t.indexItems[2] },
            ]}
          />
        </Card>

        <Card title={t.compare}>
          <BeforeAfter
            labels={t.compareLabels}
            label={t.compareLabel}
            before={
              <div className="sg-compare sg-compare--generic">
                <div className="sg-compare__img" />
                <p>{t.genericTitle}</p>
                <span className="sg-compare__btn">{t.next}</span>
              </div>
            }
            after={
              <div className="sg-compare sg-compare--signature">
                <div className="sg-compare__img shv-mat-brushed" />
                <p>{t.genericTitle}</p>
                <span className="sg-compare__btn">{t.next} →</span>
              </div>
            }
          />
        </Card>

        <Card title={t.brand} wide>
          <div className="sg-row sg-row--end sg-brand">
            <Isotipo size={96} />
            <Isotipo size={72} variant="solid" title={null} style={{ color: 'var(--ink-strong)' }} />
            <Isotipo size={72} variant="outline" title={null} style={{ color: 'var(--accent-ink)' }} />
            <Wordmark size={18} />
          </div>
        </Card>
      </div>
    </ToastProvider>
  );
}
