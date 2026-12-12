import { BeforeAfter, Isotipo, IndexList, LaptopFrame, PhoneFrame, SectionLabel, StatusBadge } from '@shinovare/design-system/react';
import { industries } from '@shinovare/design-system';
import { PLANS } from '@shinovare/core/client';
import { ANCHORS, SITE, divisions, type Lang } from '@/lib/content/site';
import { SignatureStage, INTRO_GATE_SCRIPT } from './SignatureStage';
import { SiteNav } from './SiteNav';
import { Reveal } from './Reveal';
import { DigitalWorld } from './DigitalWorld';
import { Estimator } from './Estimator';
import { ContactForm } from './ContactForm';
import { LiveEmbed } from './LiveEmbed';
import { FooterControls } from './FooterControls';

const LAB_SKIN: Record<string, keyof typeof industries> = {
  flora: 'flora',
  luxury: 'luxury',
  automotive: 'automotive',
  beverage: 'beverage',
  food: 'food',
  fashion: 'fashion',
  beauty: 'beauty',
  architecture: 'architecture',
};

const usd = (n: number) => `$${n}`;

export function HomePage({ lang }: { lang: Lang }) {
  const c = SITE[lang];
  const a = ANCHORS[lang];
  const home = lang === 'es' ? '/' : '/en';
  const divs = divisions(lang);
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: 'SHINOVARE GROUP',
    slogan: 'Beyond the ordinary',
    description: c.meta.description,
  };

  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: INTRO_GATE_SCRIPT }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }} />
      <SignatureStage skipLabel={c.intro.skip} introLabel={c.intro.label} />
      <SiteNav copy={c.nav} anchors={a} home={home} />
      <Reveal />

      <main id="contenido" className="site-main" tabIndex={-1}>
        {/* 02 IDENTITY */}
        <section id={a.identity} className="site-hero" aria-labelledby="hero-title">
          <div className="site-wrap site-hero__grid">
            <div className="site-hero__copy">
              <SectionLabel index="01 — 02">{c.identity.eyebrow}</SectionLabel>
              <h1 id="hero-title" className="site-hero__title">
                <span className="site-hero__line">{c.identity.title[0]}</span>
                <span className="site-hero__line">{c.identity.title[1]}</span>
              </h1>
              <p className="site-hero__pillars">
                INTELLIGENCE <b>·</b> INNOVATION <b>·</b> EVOLUTION
              </p>
              <p className="site-hero__lede">{c.identity.lede}</p>
              <nav className="site-hero__ctas" aria-label={lang === 'es' ? 'Acciones principales' : 'Main actions'}>
                <IndexList items={c.identity.ctas.map((x) => ({ href: x.href.startsWith('#') ? x.href : x.href, label: x.label, primary: x.primary }))} />
              </nav>
            </div>
            <div className="site-hero__mark" data-mark-slot="hero" aria-hidden="true">
              <Isotipo size={360} title={null} />
              <span className="site-hero__floor" />
            </div>
          </div>
          <span className="site-hero__scroll" aria-hidden="true">
            {c.identity.scroll}
          </span>
        </section>

        {/* 03 DIGITAL WORLD */}
        <section id={a.divisions} className="site-section" aria-labelledby="world-title">
          <div className="site-wrap">
            <header className="site-section__head" data-reveal>
              <div>
                <SectionLabel index="03">DIGITAL WORLD</SectionLabel>
                <h2 id="world-title" className="site-section__title">
                  {c.world.title}
                </h2>
              </div>
              <p className="site-section__lede">{c.world.lede}</p>
            </header>
            <DigitalWorld divisions={divs} lang={lang} labels={{ demo: c.world.demo, status: c.world.status }} />
          </div>
        </section>

        {/* 04 SHOWCASE */}
        <section id={a.work} className="site-section" aria-labelledby="work-title">
          <div className="site-wrap">
            <header className="site-section__head" data-reveal>
              <div>
                <SectionLabel index="04">SHOWCASE</SectionLabel>
                <h2 id="work-title" className="site-section__title">
                  {c.showcase.title}
                </h2>
              </div>
              <p className="site-section__lede">{c.showcase.lede}</p>
            </header>
            <div className="site-showcase">
              {c.showcase.items.map((item, i) => (
                <article key={item.id} className="site-work" data-reveal style={{ ['--d' as string]: i }}>
                  <div>
                    <div className="site-work__meta">
                      <StatusBadge status={item.status} lang={lang} />
                      <span className="shv-mono" style={{ color: 'var(--ink-faint)' }}>
                        0{i + 1} / 0{c.showcase.items.length}
                      </span>
                    </div>
                    <h3 className="site-work__title">{item.title}</h3>
                    <p className="site-work__kind">{item.kind}</p>
                    <p className="site-work__body">{item.body}</p>
                    {item.href ? (
                      <a className="shv-btn" data-variant="secondary" data-size="m" href={item.href}>
                        <span className="shv-btn__face">{item.cta} →</span>
                      </a>
                    ) : null}
                  </div>
                  <div className="site-work__visual">
                    {item.id === 'flora' ? (
                      <PhoneFrame width={300} label={`Atelier Flora — ${c.showcase.live}`}>
                        <LiveEmbed
                          src="/lab/flora?embed=1"
                          title="Atelier Flora"
                          cta={c.showcase.loadLive}
                          poster={
                            <>
                              <span className="shv-eyebrow" style={{ color: '#3f5d4a' }}>
                                Atelier Flora
                              </span>
                              <span style={{ fontFamily: 'var(--shv-font-editorial)', fontStyle: 'italic', fontSize: 30, color: '#1f2a24', lineHeight: 1.05 }}>
                                {lang === 'es' ? 'Compón tu ramo, tallo a tallo.' : 'Compose your bouquet, stem by stem.'}
                              </span>
                            </>
                          }
                        />
                      </PhoneFrame>
                    ) : item.id === 'control' ? (
                      <LaptopFrame label="SHINOVARE Control">
                        <LiveEmbed
                          src="/control/login?embed=1"
                          title="SHINOVARE Control"
                          cta={c.showcase.loadLive}
                          poster={
                            <>
                              <Isotipo size={44} variant="solid" title={null} style={{ color: '#16181c' }} />
                              <span style={{ color: '#16181c', fontWeight: 600, letterSpacing: '0.24em', fontSize: 12 }}>CONTROL</span>
                            </>
                          }
                        />
                      </LaptopFrame>
                    ) : (
                      <div className="site-compare" style={{ width: '100%' }}>
                        <p className="shv-eyebrow" style={{ margin: 0 }}>
                          {c.showcase.compareTitle}
                        </p>
                        <BeforeAfter
                          labels={[c.showcase.compareBefore, c.showcase.compareAfter]}
                          label={c.showcase.compareTitle}
                          before={
                            <div className="site-generic">
                              <strong style={{ fontSize: 26 }}>Welcome to Our Website!</strong>
                              <span>We are the best solution for your business.</span>
                              <button type="button" tabIndex={-1}>
                                Learn More
                              </button>
                            </div>
                          }
                          after={
                            <div className="site-signature-sample">
                              <Isotipo size={40} title={null} />
                              <span className="shv-eyebrow">SHINOVARE SIGNATURE</span>
                              <strong style={{ fontSize: 34, fontWeight: 300, letterSpacing: '-0.03em', lineHeight: 0.95, fontVariationSettings: "'wdth' 112" }}>
                                {lang === 'es' ? 'Materiales, luz y movimiento con intención.' : 'Materials, light and motion with intent.'}
                              </strong>
                            </div>
                          }
                        />
                        <p className="shv-small" style={{ margin: 0, color: 'var(--ink-faint)' }}>
                          {c.showcase.compareNote}
                        </p>
                      </div>
                    )}
                  </div>
                </article>
              ))}
              <p className="shv-small" style={{ margin: 0, color: 'var(--ink-faint)' }}>
                {c.showcase.clientsNote}
              </p>
            </div>
          </div>
        </section>

        {/* 05 EXPERIENCE LAB */}
        <section id={a.lab} className="site-section" aria-labelledby="lab-title">
          <div className="site-wrap">
            <header className="site-section__head" data-reveal>
              <div>
                <SectionLabel index="05">EXPERIENCE LAB</SectionLabel>
                <h2 id="lab-title" className="site-section__title">
                  {c.lab.title}
                </h2>
              </div>
              <p className="site-section__lede">{c.lab.lede}</p>
            </header>
            <ul className="site-lab" style={{ listStyle: 'none', margin: 0, padding: 0 }}>
              {c.lab.verticals.map((v, i) => {
                const skin = industries[LAB_SKIN[v.id] ?? 'corporate'];
                const light = parseInt(skin.surface.slice(1, 3), 16) > 128;
                const style = { ['--tile-bg' as string]: skin.surface, ['--tile-ink' as string]: skin.ink, ['--tile-accent' as string]: skin.accent, ['--d' as string]: i % 4 };
                const inner = (
                  <>
                    <div>
                      <p className="site-lab__name">{v.name}</p>
                      <p className="site-lab__line">{v.line}</p>
                    </div>
                    <div className="site-lab__foot">
                      <span className="site-lab__swatch" aria-hidden="true">
                        <i style={{ background: skin.surface }} />
                        <i style={{ background: skin.ink }} />
                        <i style={{ background: skin.accent }} />
                      </span>
                      <StatusBadge status={v.status} lang={lang} />
                    </div>
                  </>
                );
                return (
                  <li key={v.id} data-reveal style={style} data-theme={light ? 'porcelain' : 'obsidian'}>
                    {v.href ? (
                      <a className="site-lab__tile" href={v.href} style={style} aria-label={`${c.lab.open} ${v.name}`}>
                        {inner}
                      </a>
                    ) : (
                      <div className="site-lab__tile" style={style}>
                        {inner}
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
        </section>

        {/* 06 BUSINESS */}
        <section id={a.plans} className="site-section" aria-labelledby="plans-title">
          <div className="site-wrap">
            <header className="site-section__head" data-reveal>
              <div>
                <SectionLabel index="06">BUSINESS</SectionLabel>
                <h2 id="plans-title" className="site-section__title">
                  {c.business.title}
                </h2>
              </div>
              <p className="site-section__lede">{c.business.lede}</p>
            </header>
            <div className="site-plans">
              {PLANS.map((p, i) => {
                const l = p.limits;
                const lim = [
                  l.supportHoursPerMonth !== null ? `${l.supportHoursPerMonth} h ${lang === 'es' ? 'soporte/mes' : 'support/mo'}` : null,
                  l.changeRequestsPerMonth !== null ? `${l.changeRequestsPerMonth} ${lang === 'es' ? 'cambios/mes' : 'changes/mo'}` : null,
                  l.products !== null ? `${l.products} ${lang === 'es' ? 'productos' : 'products'}` : null,
                  l.locations !== null ? `${l.locations} ${lang === 'es' ? 'sucursal(es)' : 'location(s)'}` : null,
                  l.storageGb !== null ? `${l.storageGb} GB` : null,
                ].filter(Boolean);
                return (
                  <article key={p.id} className="site-plan" data-featured={p.id === 'business' || undefined} data-reveal style={{ ['--d' as string]: i }}>
                    <h3 className="site-plan__name">{p.name}</h3>
                    <p className="site-plan__price">
                      {p.priceMonthlyUsd ? (
                        <>
                          {p.priceMonthlyUsd.min === p.priceMonthlyUsd.max ? usd(p.priceMonthlyUsd.min) : `${usd(p.priceMonthlyUsd.min)}–${p.priceMonthlyUsd.max}`}
                          <small>{c.business.month}</small>
                        </>
                      ) : (
                        c.business.custom
                      )}
                    </p>
                    <div style={{ display: 'grid', gap: 10, alignContent: 'start' }}>
                      <p className="shv-small" style={{ margin: 0, color: 'var(--ink)' }}>
                        {p.tagline[lang]}
                      </p>
                      <ul aria-label={c.business.includes}>
                        {p.includes[lang].map((x) => (
                          <li key={x}>{x}</li>
                        ))}
                      </ul>
                    </div>
                    <p className="site-plan__limits">
                      <span className="shv-eyebrow">{c.business.limits}</span>
                      <br />
                      {lim.length ? lim.join(' · ') : lang === 'es' ? 'Definidos por contrato' : 'Defined by contract'}
                    </p>
                  </article>
                );
              })}
            </div>
            <p className="shv-small" style={{ color: 'var(--ink-faint)', marginTop: 16 }}>
              {c.business.starterNote}
            </p>
            <Estimator lang={lang} title={c.business.estimator} />
          </div>
        </section>

        {/* 07 CONNECTION */}
        <section id={a.contact} className="site-section" aria-labelledby="contact-title">
          <div className="site-wrap">
            <header className="site-section__head" data-reveal>
              <div>
                <SectionLabel index="07">CONNECTION</SectionLabel>
                <h2 id="contact-title" className="site-section__title">
                  {c.connection.title}
                </h2>
              </div>
              <p className="site-section__lede">{c.connection.lede}</p>
            </header>
            <ContactForm lang={lang} />
          </div>
        </section>

        {/* 08 EVOLUTION */}
        <section id={a.evolution} className="site-evolution" data-evolution aria-labelledby="evo-title">
          <div className="site-evolution__sticky site-wrap">
            <SectionLabel index="08">EVOLUTION</SectionLabel>
            <div className="site-evolution__slot" data-mark-slot="evolution" aria-hidden="true">
              <Isotipo size={260} title={null} gap={0} />
            </div>
            <div className="site-evolution__foot">
              <h2 id="evo-title" className="site-evolution__title">
                {c.evolution.title[0]} <em>{c.evolution.title[1]}</em>
              </h2>
              <p style={{ margin: 0, maxWidth: '52ch' }}>{c.evolution.body}</p>
              <a className="shv-btn" data-variant="primary" data-size="l" href={`#${a.contact}`}>
                <span className="shv-btn__face">{c.evolution.cta} →</span>
              </a>
            </div>
          </div>
        </section>
      </main>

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
                <a href="/lab">Experience Lab</a>
              </li>
              <li>
                <a href="/lab/flora">Atelier Flora</a>
              </li>
              <li>
                <a href="/control">SHINOVARE Control</a>
              </li>
              <li>
                <a href="/signature">SHINOVARE SIGNATURE</a>
              </li>
              <li>
                <a href={c.nav.languageHref} hrefLang={lang === 'es' ? 'en' : 'es'}>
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
      </footer>
    </>
  );
}
