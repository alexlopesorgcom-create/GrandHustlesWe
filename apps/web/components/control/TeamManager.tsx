'use client';

import { useState } from 'react';
import { ROLE_LABELS, ROLES, type Role } from '@shinovare/core/client';
import { Button, Field, Notice, useToast } from '@shinovare/design-system/react';
import { api, ApiError } from '@/lib/client/api';
import { useStoreTime } from './time';

interface Member {
  userId: string;
  name: string;
  email: string;
  role: Role;
  since: string;
}

interface Branch {
  id: string;
  name: string;
  address: string;
  phone: string;
  pickup_enabled: boolean;
  delivery_enabled: boolean;
}

export function TeamTable({ members, me, canManage }: { members: Member[]; me: string; canManage: boolean }) {
  const toast = useToast();
  const t = useStoreTime();
  const [rows, setRows] = useState(members);
  const [busy, setBusy] = useState<string | null>(null);

  const change = async (m: Member, role: Role) => {
    const before = m.role;
    setBusy(m.userId);
    setRows((r) => r.map((x) => (x.userId === m.userId ? { ...x, role } : x)));
    try {
      await api(`/api/control/team/${m.userId}`, { method: 'PATCH', body: { role } });
      toast(`${m.name} ahora es ${ROLE_LABELS[role]}.`, 'success');
    } catch (e) {
      setRows((r) => r.map((x) => (x.userId === m.userId ? { ...x, role: before } : x)));
      toast(e instanceof ApiError ? e.message : 'No se pudo cambiar el rol.', 'danger');
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="ctl-table-wrap">
      <table className="shv-table">
        <thead>
          <tr>
            <th scope="col">Persona</th>
            <th scope="col">Rol</th>
            <th scope="col">Desde</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((m) => (
            <tr key={m.userId}>
              <td>
                <strong>{m.name}</strong>
                {m.userId === me ? <span className="ctl-tag">Tú</span> : null}
                <br />
                <span className="ctl-muted shv-mono">{m.email}</span>
              </td>
              <td>
                {canManage && m.userId !== me ? (
                  <select
                    className="shv-select ctl-status-select"
                    value={m.role}
                    disabled={busy === m.userId}
                    aria-label={`Rol de ${m.name}`}
                    onChange={(e) => change(m, e.target.value as Role)}
                  >
                    {ROLES.map((r) => (
                      <option key={r} value={r}>
                        {ROLE_LABELS[r]}
                      </option>
                    ))}
                  </select>
                ) : (
                  ROLE_LABELS[m.role]
                )}
              </td>
              <td className="ctl-nowrap">{t.date(m.since)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function Branches({ initial, canManage }: { initial: Branch[]; canManage: boolean }) {
  const toast = useToast();
  const [rows, setRows] = useState(initial);
  const [form, setForm] = useState({ name: '', address: '', phone: '', pickupEnabled: true, deliveryEnabled: false });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErrors({});
    try {
      const r = await api<{ branch: { id: string } }>('/api/control/branches', { body: form });
      setRows((x) => [...x, { id: r.branch.id, name: form.name.trim(), address: form.address.trim(), phone: form.phone.trim(), pickup_enabled: form.pickupEnabled, delivery_enabled: form.deliveryEnabled }]);
      setForm({ name: '', address: '', phone: '', pickupEnabled: true, deliveryEnabled: false });
      toast('Sucursal creada.', 'success');
    } catch (err) {
      if (err instanceof ApiError && err.details?.fields) setErrors(err.details.fields);
      toast(err instanceof ApiError ? err.message : 'No se pudo crear la sucursal.', 'danger');
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      {rows.length ? (
        <ul className="ctl-list">
          {rows.map((b) => (
            <li key={b.id}>
              <span>
                <strong>{b.name}</strong>
                {b.address ? <span className="ctl-muted"> · {b.address}</span> : null}
                {b.phone ? <span className="ctl-muted shv-mono"> · {b.phone}</span> : null}
              </span>
              <span className="ctl-muted">{[b.pickup_enabled && 'Recogida', b.delivery_enabled && 'Entrega'].filter(Boolean).join(' · ') || 'Sin servicio'}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="ctl-empty">Aún no hay sucursales.</p>
      )}
      {canManage ? (
        <form className="ctl-form" onSubmit={submit} noValidate>
          <h3>Nueva sucursal</h3>
          <div className="ctl-row">
            <Field label="Nombre" error={errors.name}>
              {(p) => <input {...p} className="shv-input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required maxLength={120} />}
            </Field>
            <Field label="Teléfono" error={errors.phone}>
              {(p) => <input {...p} className="shv-input" type="tel" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} maxLength={32} />}
            </Field>
          </div>
          <Field label="Dirección" error={errors.address}>
            {(p) => <input {...p} className="shv-input" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} maxLength={300} />}
          </Field>
          <div className="ctl-checks">
            <label className="shv-check">
              <input type="checkbox" checked={form.pickupEnabled} onChange={(e) => setForm({ ...form, pickupEnabled: e.target.checked })} /> Recogida en tienda
            </label>
            <label className="shv-check">
              <input type="checkbox" checked={form.deliveryEnabled} onChange={(e) => setForm({ ...form, deliveryEnabled: e.target.checked })} /> Entrega a domicilio
            </label>
          </div>
          <Button type="submit" size="s" loading={busy}>
            Crear sucursal
          </Button>
        </form>
      ) : null}
    </>
  );
}

export function InviteNote() {
  return (
    <Notice tone="info">
      Las invitaciones por correo están planificadas: necesitan el servicio de correo transaccional, que está pendiente de credenciales. Por ahora las cuentas se crean desde el servidor.
    </Notice>
  );
}
