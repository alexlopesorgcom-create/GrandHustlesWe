'use client';

import { useState } from 'react';
import { STORE_TIME_ZONES } from '@shinovare/core/client';
import { Button, Field, Notice, Switch, useToast } from '@shinovare/design-system/react';
import { api, ApiError } from '@/lib/client/api';

export interface StoreSettingsDto {
  currency: string;
  timeZone: string;
  pickupEnabled: boolean;
  deliveryEnabled: boolean;
  showStockToCustomers: boolean;
  acceptOrders: boolean;
  minLeadMinutes: number;
  taxRateBps: number;
  designFeeCents: number;
  pickupHours: { open: string; close: string };
  deliveryZones: Array<{ id: string; name: string; feeCents: number }>;
}

interface Zone {
  id: string;
  name: string;
  fee: string;
}

const slug = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 40) || 'zona';

const toCents = (v: string): number | null => {
  const n = Number(v.replace(',', '.'));
  return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) : null;
};

/** Store settings: everything here changes the live storefront and the server's order rules. */
export function SettingsForm({ initial }: { initial: StoreSettingsDto }) {
  const toast = useToast();
  const [s, setS] = useState(initial);
  const [tax, setTax] = useState((initial.taxRateBps / 100).toString());
  const [fee, setFee] = useState((initial.designFeeCents / 100).toFixed(2));
  const [lead, setLead] = useState(String(initial.minLeadMinutes));
  const [zones, setZones] = useState<Zone[]>(initial.deliveryZones.map((z) => ({ id: z.id, name: z.name, fee: (z.feeCents / 100).toFixed(2) })));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [dirty, setDirty] = useState(false);

  const set = <K extends keyof StoreSettingsDto>(k: K, v: StoreSettingsDto[K]) => {
    setS((x) => ({ ...x, [k]: v }));
    setDirty(true);
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    const local: Record<string, string> = {};
    const taxBps = Math.round(Number(tax.replace(',', '.')) * 100);
    if (!Number.isFinite(taxBps) || taxBps < 0 || taxBps > 3000) local.taxRateBps = 'Entre 0 % y 30 %.';
    const feeCents = toCents(fee);
    if (feeCents === null || feeCents > 100_000) local.designFeeCents = 'Importe no válido.';
    const minutes = Number(lead);
    if (!Number.isInteger(minutes) || minutes < 0 || minutes > 10_080) local.minLeadMinutes = 'Entre 0 y 10 080 minutos (7 días).';
    if (s.pickupHours.open >= s.pickupHours.close) local.pickupHours = 'La hora de cierre debe ser posterior a la de apertura.';
    const seen = new Set<string>();
    const zoneDtos = zones.map((z) => {
      let id = z.id || slug(z.name);
      while (seen.has(id)) id = `${id.slice(0, 36)}-${seen.size}`;
      seen.add(id);
      return { id, name: z.name.trim(), feeCents: toCents(z.fee) ?? -1 };
    });
    if (zoneDtos.some((z) => !z.name || z.feeCents < 0 || z.feeCents > 100_000)) local.deliveryZones = 'Cada zona necesita nombre y una tarifa válida.';
    if (s.deliveryEnabled && !zoneDtos.length) local.deliveryZones = 'Para ofrecer entregas, agrega al menos una zona.';
    setErrors(local);
    if (Object.keys(local).length) return toast('Revisa los campos marcados.', 'warning');
    setBusy(true);
    try {
      const r = await api<{ settings: StoreSettingsDto }>('/api/control/settings', {
        method: 'PATCH',
        body: {
          acceptOrders: s.acceptOrders, pickupEnabled: s.pickupEnabled, deliveryEnabled: s.deliveryEnabled, showStockToCustomers: s.showStockToCustomers,
          minLeadMinutes: minutes, taxRateBps: taxBps, designFeeCents: feeCents, pickupHours: s.pickupHours, deliveryZones: zoneDtos, timeZone: s.timeZone,
        },
      });
      setS(r.settings);
      setZones(r.settings.deliveryZones.map((z) => ({ id: z.id, name: z.name, fee: (z.feeCents / 100).toFixed(2) })));
      setDirty(false);
      toast('Ajustes guardados. La tienda ya usa los nuevos valores.', 'success');
    } catch (err) {
      if (err instanceof ApiError && err.details?.fields) setErrors(err.details.fields);
      toast(err instanceof ApiError ? err.message : 'No se pudieron guardar los ajustes.', 'danger');
    } finally {
      setBusy(false);
    }
  };

  return (
    <form className="ctl-settings" onSubmit={save} noValidate onChange={() => setDirty(true)}>
      <fieldset className="ctl-card">
        <legend>Zona horaria</legend>
        {s.timeZone === 'UTC' ? (
          <Notice tone="warning">Elige la zona horaria de la tienda: los horarios de recogida, la anticipación y los reportes por día se calculan con ella.</Notice>
        ) : null}
        <Field label="Zona horaria de la tienda" error={errors.timeZone} hint="Todas las horas de Control y de la tienda se muestran en esta zona.">
          {(p) => (
            <select {...p} className="shv-select" value={s.timeZone} onChange={(e) => set('timeZone', e.target.value)}>
              {(STORE_TIME_ZONES.some((z) => z.id === s.timeZone) ? STORE_TIME_ZONES : [{ id: s.timeZone, label: s.timeZone }, ...STORE_TIME_ZONES]).map((z) => (
                <option key={z.id} value={z.id}>
                  {z.label} · {z.id}
                </option>
              ))}
            </select>
          )}
        </Field>
      </fieldset>

      <fieldset className="ctl-card">
        <legend>Pedidos</legend>
        <Switch checked={s.acceptOrders} onChange={(v) => set('acceptOrders', v)} label="Aceptar pedidos en la tienda" />
        <p className="ctl-muted ctl-small">Si lo desactivas, la clientela puede componer y guardar diseños, pero no pedir. El servidor también rechaza pedidos.</p>
        <Switch checked={s.pickupEnabled} onChange={(v) => set('pickupEnabled', v)} label="Recogida en tienda" />
        <Switch checked={s.deliveryEnabled} onChange={(v) => set('deliveryEnabled', v)} label="Entrega a domicilio" />
        <Switch checked={s.showStockToCustomers} onChange={(v) => set('showStockToCustomers', v)} label="Mostrar existencias bajas a la clientela (“Quedan 4”)" />
        <div className="ctl-row">
          <Field label="Anticipación mínima (minutos)" error={errors.minLeadMinutes} hint="El servidor rechaza pedidos con menos anticipación.">
            {(p) => <input {...p} className="shv-input" inputMode="numeric" value={lead} onChange={(e) => setLead(e.target.value)} />}
          </Field>
          <Field label="Horario de recogida" error={errors.pickupHours} hint="El servidor rechaza recogidas fuera de este horario.">
            {(p) => (
              <div className="ctl-hours">
                <input {...p} className="shv-input" type="time" value={s.pickupHours.open} onChange={(e) => set('pickupHours', { ...s.pickupHours, open: e.target.value })} aria-label="Horario de recogida: apertura" />
                <span aria-hidden="true">–</span>
                <input className="shv-input" type="time" value={s.pickupHours.close} onChange={(e) => set('pickupHours', { ...s.pickupHours, close: e.target.value })} aria-label="Horario de recogida: cierre" />
              </div>
            )}
          </Field>
        </div>
      </fieldset>

      <fieldset className="ctl-card">
        <legend>Precios</legend>
        <div className="ctl-row">
          <Field label="Impuesto sobre la venta (%)" error={errors.taxRateBps} hint="Se suma al total del pedido. Confirma la tasa con tu contador.">
            {(p) => <input {...p} className="shv-input" inputMode="decimal" value={tax} onChange={(e) => setTax(e.target.value)} />}
          </Field>
          <Field label={`Cargo por diseño (${s.currency})`} error={errors.designFeeCents} hint="Se cobra una vez por ramo; 0 para no cobrarlo.">
            {(p) => <input {...p} className="shv-input" inputMode="decimal" value={fee} onChange={(e) => setFee(e.target.value)} />}
          </Field>
        </div>
        <p className="ctl-muted ctl-small">Moneda de la tienda: {s.currency}. Cambiarla requiere revisar todos los precios, por eso no se edita aquí.</p>
      </fieldset>

      <fieldset className="ctl-card">
        <legend>Zonas de entrega</legend>
        {zones.length ? (
          <ul className="ctl-zones">
            {zones.map((z, i) => (
              <li key={i}>
                <input className="shv-input" value={z.name} aria-label={`Nombre de la zona ${i + 1}`} placeholder="Centro" maxLength={80} onChange={(e) => setZones((x) => x.map((y, j) => (j === i ? { ...y, name: e.target.value } : y)))} />
                <input className="shv-input ctl-zones__fee" value={z.fee} inputMode="decimal" aria-label={`Tarifa de la zona ${i + 1} (${s.currency})`} onChange={(e) => setZones((x) => x.map((y, j) => (j === i ? { ...y, fee: e.target.value } : y)))} />
                <button type="button" className="ctl-link ctl-link--danger" onClick={() => { setZones((x) => x.filter((_, j) => j !== i)); setDirty(true); }}>
                  Quitar
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="ctl-empty">Sin zonas: la entrega a domicilio no se puede pedir.</p>
        )}
        {errors.deliveryZones ? <p className="shv-field__error" role="alert">{errors.deliveryZones}</p> : null}
        <button type="button" className="ctl-link" disabled={zones.length >= 20} onClick={() => { setZones((x) => [...x, { id: '', name: '', fee: '0.00' }]); setDirty(true); }}>
          + Agregar zona
        </button>
      </fieldset>

      <div className="ctl-savebar">
        <span className="ctl-muted" aria-live="polite">{dirty ? 'Cambios sin guardar' : 'Todo guardado'}</span>
        <Button type="submit" loading={busy} disabled={!dirty}>
          Guardar ajustes
        </Button>
      </div>
    </form>
  );
}
