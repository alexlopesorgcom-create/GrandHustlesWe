import { Isotipo } from '@shinovare/design-system/react';
import { HOME, SITE, type Lang } from '@/lib/content/site';
import { FooterControls } from './FooterControls';

/** Shared footer for the corporate site and its sub-pages (/lab, /signature and their /en twins). */
export function SiteFooter({ lang, languageHref }: { lang: Lang; languageHref?: string }) {
  const c = SITE[lang];
  const home = HOME[lang];
  const prefix = lang === 'es' ? '' : '/en';
  return (
    <footer className="site-footer">
      <div className="site-wrap">
        <div className="site-footer__grid">
          <div style={{ display: 'grid', gap: 12, alignContent: 'start' }}>
            <Isotipo size={36} title={null} />
            <p className="shv-small" style={{ margin: 0, color: 'var(--ink-muted)', maxWidth: '46ch' }}>
              {c.footer.note}
            </p>
          </div>
          <ul className="site-footer__links">
            <li>
              <a href={`${prefix}/lab`}>Experience Lab</a>
            </li>
            <li>
              <a href="/lab/flora" hrefLang="es">
                Atelier Flora
              </a>
            </li>
            <li>
              <a href="/control" hrefLang="es">
                SHINOVARE Control
              </a>
            </li>
            <li>
              <a href={`${prefix}/signature`}>SHINOVARE SIGNATURE</a>
            </li>
            <li>
              <a href={languageHref ?? c.nav.languageHref} hrefLang={lang === 'es' ? 'en' : 'es'}>
                {c.nav.language}
              </a>
            </li>
          </ul>
          <FooterControls replay={c.footer.replay} motion={c.footer.motion} full={c.footer.motionFull} reduced={c.footer.motionReduced} home={home} />
        </div>
        <div className="site-footer__base">
          <span>{c.footer.rights}</span>
          <span>INTELLIGENCE · INNOVATION · EVOLUTION</span>
        </div>
      </div>
      {/* The name, engraved across the whole width: decoration, the brand is already named above. */}
      <p className="site-footer__mark" aria-hidden="true">
        SHINOVARE
      </p>
    </footer>
  );
}
