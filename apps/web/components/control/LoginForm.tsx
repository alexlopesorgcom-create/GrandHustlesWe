'use client';

import { useState } from 'react';
import { Button, Field, Notice } from '@shinovare/design-system/react';
import { api, ApiError } from '@/lib/client/api';

export function LoginForm({
  next,
  accounts,
  demoPassword,
  persistent,
}: {
  next: string;
  accounts: Array<{ email: string; label: string; note: string }>;
  demoPassword: string | null;
  persistent: boolean;
}) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await api('/api/auth/login', { body: { email, password } });
      window.location.assign(next);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'No se pudo iniciar sesión.');
      setBusy(false);
    }
  };

  return (
    <>
      <form className="ctl-login__form" onSubmit={submit} noValidate>
        <Field label="Correo">
          {(p) => <input {...p} className="shv-input" type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required />}
        </Field>
        <Field label="Contraseña">
          {(p) => <input {...p} className="shv-input" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />}
        </Field>
        {error ? <Notice tone="danger">{error}</Notice> : null}
        <Button type="submit" loading={busy} arrow>
          Entrar
        </Button>
      </form>
      {accounts.length ? (
        <section className="ctl-login__demo" aria-labelledby="demo-accounts">
          <h2 id="demo-accounts">Cuentas de demostración</h2>
          <p>
            Negocios ficticios en una base de datos {persistent ? 'de prueba compartida' : 'temporal'}. {demoPassword ? 'La contraseña es pública y solo funciona en este modo:' : 'La contraseña la define quien administra el entorno.'}
            {demoPassword ? <code className="shv-mono"> {demoPassword}</code> : null}
          </p>
          <ul>
            {accounts.map((a) => (
              <li key={a.email}>
                <button
                  type="button"
                  className="ctl-account"
                  onClick={() => {
                    setEmail(a.email);
                    if (demoPassword) setPassword(demoPassword);
                  }}
                >
                  <strong>{a.label}</strong>
                  <span>{a.note}</span>
                  <span className="shv-mono">{a.email}</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </>
  );
}
