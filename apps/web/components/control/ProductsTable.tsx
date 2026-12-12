'use client';

import { useMemo, useRef, useState } from 'react';
import { Button, Field, Segmented, useToast } from '@shinovare/design-system/react';
import { FLORA_SPECIES, FLORA_SPECIES_DEFAULTS, type FloraSpecies, type FloraStemAttributes } from '@shinovare/core/client';
import { api, ApiError } from '@/lib/client/api';
import { FlowerSwatch, mixHex } from '@/components/flora/art';

export interface AdminProduct {
  id: string;
  name: string;
  kind: string;
  priceCents: number;
  currency: string;
  status: 'active' | 'draft' | 'archived';
  trackInventory: boolean;
  stock: number;
  lowStockThreshold: number;
  attributes: Record<string, unknown>;
  categoryId: string | null;
  imageId: string | null;
}

interface Perms {
  write: boolean;
  prices: boolean;
  inventory: boolean;
  media: boolean;
}

const KIND_FILTERS = [
  { value: 'all', label: 'Todo' },
  { value: 'stem', label: 'Flores y follaje' },
  { value: 'wrap', label: 'Envolturas' },
  { value: 'ribbon', label: 'Listones' },
  { value: 'other', label: 'Otros' },
] as const;
type KindFilter = (typeof KIND_FILTERS)[number]['value'];

const money = (c: number, cur = 'USD') => new Intl.NumberFormat('es-US', { style: 'currency', currency: cur }).format(c / 100);
const toCents = (v: string) => {
  const n = Number(v.replace(',', '.'));
  return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) : null;
};

/**
 * Catalogue and inventory. Prices, stock, availability and photos change in place; every
 * change goes through the API (permission-checked and audited on the server).
 */
export function ProductsTable({ initial, tenantSlug, perms }: { initial: AdminProduct[]; tenantSlug: string; perms: Perms }) {
  const toast = useToast();
  const [products, setProducts] = useState(initial);
  const [filter, setFilter] = useState<KindFilter>('all');
  const [q, setQ] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const fileFor = useRef<string | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  const visible = useMemo(
    () =>
      products.filter((p) => {
        const k = ['stem', 'wrap', 'ribbon'].includes(p.kind) ? p.kind : 'other';
        return (filter === 'all' || filter === k) && (!q || p.name.toLowerCase().includes(q.toLowerCase()));
      }),
    [products, filter, q],
  );

  const replace = (p: AdminProduct) => setProducts((list) => list.map((x) => (x.id === p.id ? p : x)));
  const run = async (id: string, fn: () => Promise<{ product: AdminProduct }>, ok: string) => {
    setBusy(id);
    try {
      const r = await fn();
      replace(r.product);
      toast(ok, 'success');
    } catch (e) {
      toast(e instanceof ApiError ? e.message : 'No se pudo guardar.', 'danger');
    } finally {
      setBusy(null);
    }
  };

  const savePrice = (p: AdminProduct, value: string) => {
    const cents = toCents(value);
    if (cents === null) return toast('Precio no válido.', 'warning');
    if (cents === p.priceCents) return;
    run(p.id, () => api(`/api/control/products/${p.id}`, { method: 'PATCH', body: { priceCents: cents } }), `${p.name}: nuevo precio ${money(cents, p.currency)}.`);
  };
  const adjust = (p: AdminProduct, delta: number, reason: 'adjustment' | 'restock' = 'adjustment') =>
    run(p.id, () => api(`/api/control/products/${p.id}/stock`, { body: { delta, reason } }), `${p.name}: inventario ${delta > 0 ? '+' : ''}${delta}.`);
  const soldOut = (p: AdminProduct) => run(p.id, () => api(`/api/control/products/${p.id}/sold-out`, { body: {} }), `${p.name} marcado como agotado.`);
  const setStatus = (p: AdminProduct, status: AdminProduct['status']) =>
    run(p.id, () => api(`/api/control/products/${p.id}`, { method: 'PATCH', body: { status } }), status === 'active' ? `${p.name} visible en la tienda.` : `${p.name} oculto de la tienda.`);

  const pickPhoto = (id: string) => {
    fileFor.current = id;
    fileInput.current?.click();
  };
  const upload = async (file: File) => {
    const id = fileFor.current;
    if (!id) return;
    const form = new FormData();
    form.set('file', file);
    form.set('productId', id);
    setBusy(id);
    try {
      const r = await api<{ media: { id: string } }>('/api/control/media', { form });
      setProducts((list) => list.map((x) => (x.id === id ? { ...x, imageId: r.media.id } : x)));
      toast('Foto actualizada. Ya se ve en la tienda.', 'success');
    } catch (e) {
      toast(e instanceof ApiError ? e.message : 'No se pudo subir la imagen.', 'danger');
    } finally {
      setBusy(null);
      if (fileInput.current) fileInput.current.value = '';
    }
  };

  return (
    <>
      <div className="ctl-toolbar">
        <Segmented label="Tipo" value={filter} onChange={setFilter} options={KIND_FILTERS.map((k) => ({ value: k.value, label: k.label }))} />
        <input className="shv-input ctl-search" type="search" placeholder="Buscar producto" aria-label="Buscar producto" value={q} onChange={(e) => setQ(e.target.value)} />
        {perms.write && perms.prices ? (
          <Button size="s" onClick={() => setCreating((c) => !c)} aria-expanded={creating}>
            {creating ? 'Cerrar' : 'Nueva flor'}
          </Button>
        ) : null}
      </div>
      {creating ? (
        <NewStem
          onCreated={(p) => {
            setProducts((list) => [...list, p]);
            setCreating(false);
            toast(`${p.name} creada. Ya aparece en el compositor de la tienda.`, 'success');
          }}
        />
      ) : null}
      {!perms.prices ? <p className="ctl-muted">Tu rol puede ajustar inventario y disponibilidad; los precios los cambia un gerente o la propietaria.</p> : null}
      <input ref={fileInput} type="file" accept="image/png,image/jpeg,image/webp,image/avif" hidden onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])} />
      <div className="ctl-table-wrap">
        <table className="shv-table ctl-products">
          <thead>
            <tr>
              <th scope="col">Producto</th>
              <th scope="col">Precio</th>
              <th scope="col">Inventario</th>
              <th scope="col">En la tienda</th>
              <th scope="col">
                <span className="shv-visually-hidden">Acciones</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {visible.map((p) => {
              const a = p.attributes as Partial<FloraStemAttributes>;
              const low = p.trackInventory && p.stock <= p.lowStockThreshold;
              return (
                <tr key={p.id} data-busy={busy === p.id || undefined} data-status={p.status}>
                  <td>
                    <div className="ctl-prod">
                      <span className="ctl-prod__thumb">
                        {p.imageId ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={`/api/media/${tenantSlug}/${p.imageId}`} alt="" width={44} height={44} />
                        ) : p.kind === 'stem' && a.species && a.palette ? (
                          <FlowerSwatch species={a.species} palette={a.palette} id={`adm-${p.id.slice(0, 8)}`} size={44} />
                        ) : (
                          <span className="ctl-prod__dot" style={{ background: String((p.attributes as { color?: string }).color ?? '#2a2f37') }} />
                        )}
                      </span>
                      <span>
                        <strong>{p.name}</strong>
                        <span className="ctl-muted">{a.colorName ? `${a.colorName}` : p.kind}</span>
                      </span>
                    </div>
                  </td>
                  <td>
                    {perms.prices ? (
                      <label className="ctl-price">
                        <span aria-hidden="true">$</span>
                        <input
                          className="shv-input shv-num"
                          inputMode="decimal"
                          defaultValue={(p.priceCents / 100).toFixed(2)}
                          key={p.priceCents}
                          aria-label={`Precio de ${p.name}`}
                          onBlur={(e) => savePrice(p, e.currentTarget.value)}
                          onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
                          disabled={busy === p.id}
                        />
                      </label>
                    ) : (
                      <span className="shv-num">{money(p.priceCents, p.currency)}</span>
                    )}
                  </td>
                  <td>
                    {p.trackInventory ? (
                      <div className="ctl-stock">
                        <button type="button" onClick={() => adjust(p, -1)} disabled={!perms.inventory || busy === p.id || p.stock === 0} aria-label={`Restar uno a ${p.name}`}>
                          −
                        </button>
                        <span className={`shv-num ${p.stock === 0 ? 'ctl-danger' : low ? 'ctl-warn' : ''}`}>{p.stock}</span>
                        <button type="button" onClick={() => adjust(p, 1)} disabled={!perms.inventory || busy === p.id} aria-label={`Sumar uno a ${p.name}`}>
                          +
                        </button>
                        <button type="button" className="ctl-link" onClick={() => adjust(p, 10, 'restock')} disabled={!perms.inventory || busy === p.id}>
                          Reponer 10
                        </button>
                      </div>
                    ) : (
                      <span className="ctl-muted">Sin control</span>
                    )}
                  </td>
                  <td>
                    {perms.write ? (
                      <select className="shv-select ctl-status-select" value={p.status} aria-label={`Visibilidad de ${p.name}`} onChange={(e) => setStatus(p, e.target.value as AdminProduct['status'])} disabled={busy === p.id}>
                        <option value="active">Visible</option>
                        <option value="draft">Oculto</option>
                        <option value="archived">Archivado</option>
                      </select>
                    ) : (
                      <span className="shv-status" data-tone={p.status === 'active' ? 'success' : 'neutral'}>
                        {p.status === 'active' ? 'Visible' : 'Oculto'}
                      </span>
                    )}
                    {p.stock === 0 && p.trackInventory ? <span className="ctl-tag ctl-tag--danger">Agotado</span> : null}
                  </td>
                  <td className="ctl-row-actions">
                    {perms.inventory && p.trackInventory && p.stock > 0 ? (
                      <button type="button" className="ctl-link" onClick={() => soldOut(p)} disabled={busy === p.id}>
                        Agotar
                      </button>
                    ) : null}
                    {perms.media ? (
                      <button type="button" className="ctl-link" onClick={() => pickPhoto(p.id)} disabled={busy === p.id}>
                        {p.imageId ? 'Cambiar foto' : 'Subir foto'}
                      </button>
                    ) : null}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {visible.length === 0 ? <p className="ctl-empty">Ningún producto coincide con el filtro.</p> : null}
      </div>
    </>
  );
}

/** New flower variety: species + colour; the storefront draws it with these colours immediately. */
function NewStem({ onCreated }: { onCreated: (p: AdminProduct) => void }) {
  const [name, setName] = useState('');
  const [species, setSpecies] = useState<FloraSpecies>('rose');
  const [petal, setPetal] = useState('#e8a0b4');
  const [colorName, setColorName] = useState('');
  const [price, setPrice] = useState('4.50');
  const [stock, setStock] = useState('24');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const d = FLORA_SPECIES_DEFAULTS[species];
  const palette = { petal, shade: mixHex(petal, '#3a1a22', 0.32), center: mixHex(petal, '#ffffff', 0.35) };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cents = toCents(price);
    setBusy(true);
    setErrors({});
    try {
      const r = await api<{ product: AdminProduct }>('/api/control/products', {
        body: {
          name,
          kind: 'stem',
          priceCents: cents ?? -1,
          stock: Math.max(0, Math.floor(Number(stock) || 0)),
          trackInventory: true,
          status: 'active',
          attributes: { species, role: d.role, palette, scale: d.scale, family: d.label, colorName: colorName || d.label },
        },
      });
      onCreated(r.product);
    } catch (err) {
      if (err instanceof ApiError) setErrors({ ...(err.details?.fields ?? {}), form: err.message });
    } finally {
      setBusy(false);
    }
  };

  return (
    <form className="ctl-card ctl-newstem" onSubmit={submit} noValidate>
      <div className="ctl-newstem__preview" aria-hidden="true">
        <FlowerSwatch species={species} palette={palette} id="new-stem" size={120} />
      </div>
      <div className="ctl-newstem__fields">
        <Field label="Nombre" error={errors.name}>
          {(p) => <input {...p} className="shv-input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Rosa Atardecer" maxLength={140} />}
        </Field>
        <Field label="Especie">
          {(p) => (
            <select {...p} className="shv-select" value={species} onChange={(e) => setSpecies(e.target.value as FloraSpecies)}>
              {FLORA_SPECIES.map((s) => (
                <option key={s} value={s}>
                  {FLORA_SPECIES_DEFAULTS[s].label}
                </option>
              ))}
            </select>
          )}
        </Field>
        <div className="ctl-row">
          <Field label="Color" error={errors.attributes}>
            {(p) => <input {...p} type="color" className="ctl-color" value={petal} onChange={(e) => setPetal(e.target.value)} />}
          </Field>
          <Field label="Nombre del color">
            {(p) => <input {...p} className="shv-input" value={colorName} onChange={(e) => setColorName(e.target.value)} placeholder="Coral" maxLength={40} />}
          </Field>
        </div>
        <div className="ctl-row">
          <Field label="Precio por tallo" error={errors.priceCents}>
            {(p) => <input {...p} className="shv-input shv-num" inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)} />}
          </Field>
          <Field label="Inventario inicial" error={errors.stock}>
            {(p) => <input {...p} className="shv-input shv-num" inputMode="numeric" value={stock} onChange={(e) => setStock(e.target.value)} />}
          </Field>
        </div>
        {errors.form ? <p className="shv-field__error">{errors.form}</p> : null}
        <Button type="submit" size="s" loading={busy}>
          Crear y publicar en la tienda
        </Button>
      </div>
    </form>
  );
}
