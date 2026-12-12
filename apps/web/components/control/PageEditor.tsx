'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Button, Field, Notice, Segmented, useToast } from '@shinovare/design-system/react';
import { FLORA_BACKGROUNDS, floraPageSchema, type FloraPageContent } from '@shinovare/core/client';
import { api, ApiError } from '@/lib/client/api';
import { useStoreTime } from './time';

interface EditorState {
  draft: FloraPageContent;
  draftRev: number;
  draftUpdatedAt: string;
  publishedVersion: number | null;
  hasUnpublishedChanges: boolean;
}
interface Version {
  id: string;
  version: number;
  note: string;
  createdAt: string;
  isPublished: boolean;
}
type SaveState = { kind: 'saved'; at: string } | { kind: 'dirty' } | { kind: 'saving' } | { kind: 'invalid' } | { kind: 'error'; message: string } | { kind: 'conflict'; latest: EditorState };

const ACCENTS = ['#3f5d4a', '#8a3b4f', '#2f4a6b', '#9a6b2f', '#1f1f1f'];
const SAVE_DELAY = 900;

function luminance(hex: string): number {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0]! + 0.7152 * c[1]! + 0.0722 * c[2]!;
}
const contrast = (a: string, b: string) => {
  const [x, y] = [luminance(a), luminance(b)].sort((m, n) => n - m) as [number, number];
  return (x + 0.05) / (y + 0.05);
};

/**
 * Visual editor for the storefront page. Every keystroke updates the live preview (the real
 * storefront in an iframe, fed by postMessage), the draft autosaves to the database with
 * optimistic concurrency, and publishing creates an immutable version that can be restored.
 */
export function PageEditor({ slug, initial, canPublish }: { slug: string; initial: EditorState; canPublish: boolean }) {
  const toast = useToast();
  const t = useStoreTime();
  const [content, setContent] = useState<FloraPageContent>(initial.draft);
  const [state, setState] = useState(initial);
  const [save, setSave] = useState<SaveState>({ kind: 'saved', at: initial.draftUpdatedAt });
  const [device, setDevice] = useState<'desktop' | 'mobile'>('desktop');
  const [history, setHistory] = useState<Version[] | null>(null);
  const [publishing, setPublishing] = useState(false);
  const [note, setNote] = useState('');
  const frame = useRef<HTMLIFrameElement>(null);
  const rev = useRef(initial.draftRev);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const latestContent = useRef(content);
  latestContent.current = content;

  const parsed = floraPageSchema.safeParse(content);
  const fieldErrors: Record<string, string> = {};
  if (!parsed.success) for (const i of parsed.error.issues) fieldErrors[String(i.path[0])] ??= i.message;

  const post = useCallback((c: FloraPageContent) => {
    frame.current?.contentWindow?.postMessage({ type: 'shv:flora-preview', content: c }, window.location.origin);
  }, []);

  // The preview announces itself when ready; answer with the current draft.
  useEffect(() => {
    const onMsg = (e: MessageEvent) => {
      if (e.origin === window.location.origin && e.data?.type === 'shv:flora-preview-ready') post(latestContent.current);
    };
    window.addEventListener('message', onMsg);
    return () => window.removeEventListener('message', onMsg);
  }, [post]);

  const persist = useCallback(async (c: FloraPageContent, baseRev: number) => {
    setSave({ kind: 'saving' });
    try {
      const r = await api<{ state: EditorState }>(`/api/control/pages/${slug}`, { method: 'PUT', body: { content: c, baseRev } });
      rev.current = r.state.draftRev;
      setState(r.state);
      setSave(JSON.stringify(latestContent.current) === JSON.stringify(c) ? { kind: 'saved', at: r.state.draftUpdatedAt } : { kind: 'dirty' });
    } catch (e) {
      if (e instanceof ApiError && e.status === 409 && e.details?.latest) setSave({ kind: 'conflict', latest: e.details.latest as EditorState });
      else setSave({ kind: 'error', message: e instanceof ApiError ? e.message : 'No se pudo guardar el borrador.' });
    }
  }, [slug]);

  const update = <K extends keyof FloraPageContent>(key: K, value: FloraPageContent[K]) => {
    const next = { ...content, [key]: value };
    setContent(next);
    post(next);
    if (save.kind === 'conflict') return; // never autosave over someone else's newer draft
    if (timer.current) clearTimeout(timer.current);
    if (!floraPageSchema.safeParse(next).success) {
      setSave({ kind: 'invalid' });
      return;
    }
    setSave({ kind: 'dirty' });
    timer.current = setTimeout(() => {
      timer.current = null;
      void persist(next, rev.current);
    }, SAVE_DELAY);
  };

  /** Drop a pending autosave, so it can never overwrite content loaded after it was scheduled. */
  const cancelAutosave = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
  };

  // Flush pending changes before leaving the page.
  useEffect(() => {
    const onLeave = (e: BeforeUnloadEvent) => {
      if (save.kind === 'dirty' || save.kind === 'saving' || save.kind === 'invalid') e.preventDefault();
    };
    window.addEventListener('beforeunload', onLeave);
    return () => window.removeEventListener('beforeunload', onLeave);
  }, [save.kind]);

  const resolveConflict = (keepMine: boolean) => {
    if (save.kind !== 'conflict') return;
    cancelAutosave();
    const latest = save.latest;
    rev.current = latest.draftRev;
    setState(latest);
    if (keepMine) {
      persist(content, latest.draftRev);
    } else {
      setContent(latest.draft);
      post(latest.draft);
      setSave({ kind: 'saved', at: latest.draftUpdatedAt });
    }
  };

  const publish = async () => {
    if (timer.current) {
      cancelAutosave();
      await persist(latestContent.current, rev.current);
    }
    setPublishing(true);
    try {
      const r = await api<{ state: EditorState }>(`/api/control/pages/${slug}/publish`, { body: { note } });
      setState(r.state);
      setNote('');
      setHistory(null);
      toast(`Versión ${r.state.publishedVersion} publicada. La tienda ya muestra los cambios.`, 'success');
    } catch (e) {
      toast(e instanceof ApiError ? e.message : 'No se pudo publicar.', 'danger');
    } finally {
      setPublishing(false);
    }
  };

  const openHistory = async () => {
    try {
      const r = await api<{ versions: Version[] }>(`/api/control/pages/${slug}/versions`);
      setHistory(r.versions);
    } catch (e) {
      toast(e instanceof ApiError ? e.message : 'No se pudo cargar el historial.', 'danger');
    }
  };
  const restore = async (v: Version) => {
    if (!window.confirm(`¿Copiar la versión ${v.version} al borrador? Lo publicado no cambia hasta que vuelvas a publicar.`)) return;
    cancelAutosave();
    try {
      const r = await api<{ state: EditorState }>(`/api/control/pages/${slug}/restore`, { body: { versionId: v.id } });
      rev.current = r.state.draftRev;
      setState(r.state);
      setContent(r.state.draft);
      post(r.state.draft);
      setSave({ kind: 'saved', at: r.state.draftUpdatedAt });
      setHistory(null);
      toast(`Versión ${v.version} restaurada en el borrador. Revisa la vista previa y publica cuando quieras.`, 'success');
    } catch (e) {
      toast(e instanceof ApiError ? e.message : 'No se pudo restaurar.', 'danger');
    }
  };

  const bg = FLORA_BACKGROUNDS[content.background];
  const ctaContrast = /^#[0-9a-f]{6}$/i.test(content.accent) ? contrast(content.accent, content.background === 'night' ? '#10160f' : '#ffffff') : 0;
  const statusText =
    save.kind === 'saved'
      ? `Borrador guardado · ${t.time(save.at)}`
      : save.kind === 'saving'
        ? 'Guardando…'
        : save.kind === 'dirty'
          ? 'Cambios sin guardar…'
          : save.kind === 'invalid'
            ? 'Corrige los campos marcados para guardar'
            : save.kind === 'error'
              ? save.message
              : 'Conflicto de edición';

  return (
    <div className="ctl-editor">
      <div className="ctl-editor__bar">
        <span className="ctl-editor__status" data-kind={save.kind} aria-live="polite">
          {statusText}
        </span>
        <span className="ctl-muted">
          {state.publishedVersion ? `Publicado: versión ${state.publishedVersion}` : 'Sin publicar'}
          {state.hasUnpublishedChanges ? ' · el borrador tiene cambios' : ''}
        </span>
        <span className="ctl-editor__spacer" />
        <Button size="s" variant="secondary" onClick={openHistory}>
          Historial
        </Button>
        {canPublish ? (
          <>
            <input className="shv-input ctl-editor__note" placeholder="Nota de la versión (opcional)" value={note} onChange={(e) => setNote(e.target.value)} maxLength={140} aria-label="Nota de la versión" />
            <Button size="s" onClick={publish} loading={publishing} disabled={!parsed.success || save.kind === 'conflict' || (!state.hasUnpublishedChanges && save.kind === 'saved')}>
              Publicar
            </Button>
          </>
        ) : null}
      </div>

      {save.kind === 'conflict' ? (
        <div className="ctl-conflict" role="alert">
          <Notice tone="warning">
            Otra sesión guardó una versión más reciente del borrador mientras editabas. Elige qué conservar; nada se ha sobrescrito.
          </Notice>
          <div className="ctl-row">
            <Button size="s" variant="secondary" onClick={() => resolveConflict(false)}>
              Cargar la versión más reciente
            </Button>
            <Button size="s" onClick={() => resolveConflict(true)}>
              Conservar mis cambios
            </Button>
          </div>
        </div>
      ) : null}

      <div className="ctl-editor__body">
        <form className="ctl-editor__form" onSubmit={(e) => e.preventDefault()} aria-label="Contenido de la página">
          <fieldset>
            <legend>Encabezado</legend>
            <Field label="Anuncio superior" hint={`${content.announcement.length}/140 · vacío para ocultarlo`} error={fieldErrors.announcement}>
              {(p) => <input {...p} className="shv-input" value={content.announcement} onChange={(e) => update('announcement', e.target.value)} />}
            </Field>
            <Field label="Antetítulo" error={fieldErrors.heroEyebrow}>
              {(p) => <input {...p} className="shv-input" value={content.heroEyebrow} onChange={(e) => update('heroEyebrow', e.target.value)} />}
            </Field>
            <Field label="Título principal" hint={`${content.heroTitle.length}/90`} error={fieldErrors.heroTitle}>
              {(p) => <textarea {...p} className="shv-textarea ctl-short" rows={2} value={content.heroTitle} onChange={(e) => update('heroTitle', e.target.value)} />}
            </Field>
            <Field label="Subtítulo" hint={`${content.heroSubtitle.length}/260`} error={fieldErrors.heroSubtitle}>
              {(p) => <textarea {...p} className="shv-textarea ctl-short" rows={3} value={content.heroSubtitle} onChange={(e) => update('heroSubtitle', e.target.value)} />}
            </Field>
            <Field label="Texto del botón" error={fieldErrors.ctaLabel}>
              {(p) => <input {...p} className="shv-input" value={content.ctaLabel} onChange={(e) => update('ctaLabel', e.target.value)} />}
            </Field>
          </fieldset>
          <fieldset>
            <legend>Estilo</legend>
            <div className="ctl-swatches" role="radiogroup" aria-label="Fondo">
              {(Object.keys(FLORA_BACKGROUNDS) as Array<FloraPageContent['background']>).map((k) => (
                <button
                  key={k}
                  type="button"
                  role="radio"
                  aria-checked={content.background === k}
                  className="ctl-swatch"
                  style={{ ['--sw' as string]: FLORA_BACKGROUNDS[k].bg, ['--sw-ink' as string]: FLORA_BACKGROUNDS[k].ink }}
                  onClick={() => update('background', k)}
                >
                  <span aria-hidden="true">Aa</span>
                  {FLORA_BACKGROUNDS[k].label}
                </button>
              ))}
            </div>
            <Field label="Color de acento" error={fieldErrors.accent} hint={ctaContrast && ctaContrast < 4.5 ? `Contraste del botón ${ctaContrast.toFixed(1)}:1 — bajo; el texto podría no leerse bien.` : `Contraste del botón ${ctaContrast.toFixed(1)}:1`}>
              {(p) => (
                <div className="ctl-accent">
                  {ACCENTS.map((c) => (
                    <button key={c} type="button" className="ctl-accent__chip" style={{ background: c }} aria-label={`Acento ${c}`} aria-pressed={content.accent.toLowerCase() === c} onClick={() => update('accent', c)} />
                  ))}
                  <input type="color" className="ctl-color" value={/^#[0-9a-f]{6}$/i.test(content.accent) ? content.accent : '#3f5d4a'} onChange={(e) => update('accent', e.target.value)} aria-label="Color personalizado" />
                  <input {...p} className="shv-input shv-mono ctl-hex" value={content.accent} onChange={(e) => update('accent', e.target.value)} />
                </div>
              )}
            </Field>
          </fieldset>
          <fieldset>
            <legend>Pie de página</legend>
            <Field label="Nota al pie" error={fieldErrors.footerNote}>
              {(p) => <textarea {...p} className="shv-textarea ctl-short" rows={2} value={content.footerNote} onChange={(e) => update('footerNote', e.target.value)} />}
            </Field>
          </fieldset>
        </form>

        <div className="ctl-editor__preview">
          <div className="ctl-editor__preview-bar">
            <Segmented
              label="Dispositivo"
              value={device}
              onChange={setDevice}
              options={[
                { value: 'desktop', label: 'Escritorio' },
                { value: 'mobile', label: 'Móvil' },
              ]}
            />
            <span className="ctl-muted">Vista previa del borrador · fondo {bg.label.toLowerCase()}</span>
          </div>
          <div className="ctl-editor__frame" data-device={device}>
            <iframe ref={frame} src="/lab/flora?preview=1" title="Vista previa de la tienda con el borrador" onLoad={() => post(latestContent.current)} />
          </div>
        </div>
      </div>

      {history ? (
        <div className="ctl-drawer" role="dialog" aria-modal="true" aria-labelledby="history-title" onKeyDown={(e) => e.key === 'Escape' && setHistory(null)}>
          <button type="button" className="ctl-drawer__scrim" aria-label="Cerrar" onClick={() => setHistory(null)} />
          <div className="ctl-drawer__panel">
            <header>
              <p className="ctl-eyebrow">Página de inicio</p>
              <h2 id="history-title">Historial de versiones</h2>
              <button type="button" className="ctl-drawer__close" onClick={() => setHistory(null)} autoFocus>
                Cerrar
              </button>
            </header>
            {history.length ? (
              <ol className="ctl-versions">
                {history.map((v) => (
                  <li key={v.id}>
                    <div>
                      <strong>Versión {v.version}</strong> {v.isPublished ? <span className="shv-status" data-tone="success">Publicada</span> : null}
                      <span className="ctl-muted">{t.dateTime(v.createdAt)}</span>
                      {v.note ? <span>{v.note}</span> : null}
                    </div>
                    <Button size="s" variant="secondary" onClick={() => restore(v)}>
                      Restaurar en el borrador
                    </Button>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="ctl-empty">Aún no hay versiones publicadas.</p>
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}
