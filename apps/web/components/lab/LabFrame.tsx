import type { ReactNode } from 'react';
import { Isotipo, StatusBadge } from '@shinovare/design-system/react';
import { industries, industryStyle, type ExperienceIndustry } from '@shinovare/design-system';
import { Reveal } from '@/components/site/Reveal';
import { SiteFooter } from '@/components/site/SiteFooter';
import type { Lang } from '@/lib/content/site';
import { LAB, labHref, labNeighbours } from '@/lib/lab/experiences';
import './lab.css';

const FRAME: Record<Lang, { skip: string; lab: string; labLabel: string; demo: string; all: string; language: string; languageLabel: string; nav: string; pager: string; about: string; data: string; ask: string; cta: string; prev: string; next: string; tech: string }> = {
  es: {
    skip: 'Saltar al contenido',
    lab: 'Experience Lab',
    labLabel: 'Experience Lab de SHINOVARE',
    demo: 'Demostración · marca ficticia',
    all: 'Todas las experiencias',
    language: 'EN',
    languageLabel: 'Ver esta experiencia en inglés',
    nav: 'Experience Lab',
    pager: 'Otras experiencias',
    about: 'Lo que muestra esta demostración',
    data: 'La marca, los productos, los precios y las personas de esta página son ficticios. Nada se envía, se reserva ni se cobra.',
    ask: '¿Lo quieres para tu negocio?',
    cta: 'Crear un proyecto',
    prev: 'Anterior',
    next: 'Siguiente',
    tech: 'Tecnología SHINOVARE',
  },
  en: {
    skip: 'Skip to content',
    lab: 'Experience Lab',
    labLabel: 'SHINOVARE Experience Lab',
    demo: 'Demo · fictional brand',
    all: 'All experiences',
    language: 'ES',
    languageLabel: 'View this experience in Spanish',
    nav: 'Experience Lab',
    pager: 'Other experiences',
    about: 'What this demo shows',
    data: 'The brand, products, prices and people on this page are fictional. Nothing is sent, booked or charged.',
    ask: 'Want this for your business?',
    cta: 'Start a project',
    prev: 'Previous',
    next: 'Next',
    tech: 'Technology by SHINOVARE',
  },
};

/**
 * The frame every Lab experience shares: a slim SHINOVARE bar, the fictional business's own
 * heading, the experience, then what it demonstrates and the way to the neighbouring ones. The
 * page wears the industry's role set (design tokens), so every component takes its colours.
 */
export function LabFrame({ id, lang, children }: { id: ExperienceIndustry; lang: Lang; children: ReactNode }) {
  const x = LAB[id];
  const t = x.copy[lang];
  const ui = FRAME[lang];
  const other: Lang = lang === 'es' ? 'en' : 'es';
  const { prev, next } = labNeighbours(id);
  const labIndex = lang === 'es' ? '/lab' : '/en/lab';
  return (
    <div className="lab-x" data-industry={id} data-type={industries[id].type} style={industryStyle(id)}>
      <a className="shv-skip-link" href="#contenido">
        {ui.skip}
      </a>
      <header className="lab-bar">
        <div className="lab-wrap lab-bar__inner">
          <a className="lab-bar__home" href={labIndex} aria-label={ui.labLabel}>
            <Isotipo size={18} title={null} />
            <span>{ui.lab}</span>
          </a>
          <p className="lab-bar__demo">{ui.demo}</p>
          <nav className="lab-bar__nav" aria-label={ui.nav}>
            <a href={labIndex}>{ui.all}</a>
            <a href={labHref(id, other)} hrefLang={other} aria-label={`${ui.language} — ${ui.languageLabel}`}>
              {ui.language}
            </a>
          </nav>
        </div>
      </header>
      <main id="contenido" className="lab-main" tabIndex={-1}>
        <header className="lab-wrap lab-head" data-play>
          <p className="lab-head__brand">
            <span className="lab-head__wordmark">{t.brand}</span>
            <span className="lab-head__trade">{t.trade}</span>
          </p>
          <h1 className="lab-head__title">{t.title}</h1>
          <div className="lab-head__foot">
            <p className="lab-head__lede">{t.lede}</p>
            <StatusBadge status="prototype" lang={lang} />
          </div>
        </header>
        {children}
        <section className="lab-wrap lab-about" aria-labelledby="lab-about-title">
          <div className="lab-about__grid">
            <div>
              <h2 id="lab-about-title" className="lab-about__title">
                {ui.about}
              </h2>
              <ol className="lab-about__list">
                {t.shows.map((s) => (
                  <li key={s}>{s}</li>
                ))}
              </ol>
            </div>
            <div className="lab-about__side">
              <p className="lab-about__data">{ui.data}</p>
              <p className="lab-about__ask">{ui.ask}</p>
              <a className="shv-btn" data-variant="primary" data-size="m" href={lang === 'es' ? '/es#contacto' : '/en#contact'}>
                <span className="shv-btn__face">{ui.cta} →</span>
              </a>
            </div>
          </div>
          <nav className="lab-about__pager" aria-label={ui.pager}>
            <a href={labHref(prev, lang)} rel="prev">
              <small>← {ui.prev}</small>
              <span>{LAB[prev].name}</span>
            </a>
            <a href={labHref(next, lang)} rel="next">
              <small>{ui.next} →</small>
              <span>{LAB[next].name}</span>
            </a>
          </nav>
          <p className="lab-about__tech">{ui.tech}</p>
        </section>
      </main>
      <SiteFooter lang={lang} languageHref={labHref(id, other)} />
      {/* The site's motion switchboard: the head, the stage and the total are play regions, paused off screen. */}
      <Reveal />
    </div>
  );
}
