import { BeforeAfter, IndexList, LaptopFrame, PhoneFrame, SectionLabel, StatusBadge } from '@shinovare/design-system/react';
import { PLANS } from '@shinovare/core/client';
import { ANCHORS, FLOW, HOME, SITE, THEATRE, divisions, type Lang } from '@/lib/content/site';
import { SignatureStage, INTRO_GATE_SCRIPT } from './SignatureStage';
import { SiteNav } from './SiteNav';
import { Reveal } from './Reveal';
import { DigitalWorld } from './DigitalWorld';
import { DivisionTheatre } from './DivisionTheatre';
import { OrderFlow } from './OrderFlow';
import { Estimator } from './Estimator';
import { ContactForm } from './ContactForm';
import { LiveEmbed } from './LiveEmbed';
import { LabGrid } from './LabGrid';
import { SiteFooter } from './SiteFooter';
import { MarkArt } from './MarkArt';
import { Emph, Words } from './Emph';
import { StudioLight } from './StudioLight';
import { NightStreet } from './NightStreet';
import { HeroScroll } from './HeroScroll';
import { ControlPoster, FloraPoster } from './ShowcasePosters';

const usd = (n: number) => `$${n}`;

export function HomePage({ lang }: { lang: Lang }) {
  const c = SITE[lang];
  const a = ANCHORS[lang];
  const home = HOME[lang];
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
      <SiteNav copy={c.nav} anchors={a} home={home} cta={c.identity.ctas.find((x) => x.num === '04')?.label} />
      <Reveal />
      <HeroScroll />

      <main id="contenido" className="site-main" tabIndex={-1}>
        {/* 02 IDENTITY */}
        <section id={a.identity} className="site-hero" aria-labelledby="hero-title" data-play>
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
            {/* Without WebGL 2, a quiet CSS night around the mark (the night street takes over once it
                is drawn). The photograph of the mark (rendered by scripts/render-stills.mjs with the
                3D scene's own geometry, light and camera) is the first paint; where the 3D mark runs
                it takes over. */}
            <div className="site-hero__mark" data-mark-slot="hero" data-mark-fill="0.86" aria-hidden="true">
              <span className="site-hero__studio">
                <span className="site-hero__wall" />
                <span className="site-hero__floor" />
                <span className="site-hero__horizon" />
              </span>
              {/* Phones and small tablets get at most twice the picture's own pixels: past that a
                  soft photograph gains nothing visible, and on a slow line every byte delays the
                  first paint (docs/PERFORMANCE.md). */}
              <picture className="site-mark-poster site-hero__poster">
                <source media="(max-width: 900px)" srcSet="/images/mark/hero-480.webp 480w, /images/mark/hero-760.webp 760w" sizes="min(60vw, 300px, 39vh)" />
                <img
                  src="/images/mark/hero-760.webp"
                  srcSet="/images/mark/hero-760.webp 760w, /images/mark/hero-1000.webp 1000w, /images/mark/hero.webp 1280w"
                  sizes="min(375px, 32vh)"
                  width={1280}
                  height={1587}
                  alt=""
                  fetchPriority="high"
                  decoding="async"
                />
              </picture>
            </div>
          </div>
          <NightStreet />
          <span className="site-hero__scroll" aria-hidden="true">
            {c.identity.scroll}
          </span>
        </section>

        {/* 03 DIGITAL WORLD */}
        <section id={a.divisions} className="site-section site-section--theatre" data-play aria-labelledby="world-title" data-cv="divisions">
          <div className="site-wrap">
            <header className="site-section__head" data-reveal>
              <div>
                <SectionLabel index="03">DIGITAL WORLD</SectionLabel>
                <h2 id="world-title" className="site-section__title">
                  <Emph text={c.world.title} />
                </h2>
              </div>
              <p className="site-section__lede">{c.world.lede}</p>
            </header>
          </div>
          <DivisionTheatre divisions={divs} lang={lang} copy={THEATRE[lang]} demoId={`${a.divisions}-demo`} />
          <div className="site-wrap">
            <p className="shv-eyebrow site-world__lead">{THEATRE[lang].tryThem}</p>
            <DigitalWorld id={`${a.divisions}-demo`} divisions={divs} lang={lang} labels={{ demo: c.world.demo, status: c.world.status }} />
          </div>
        </section>

        {/* 04 SHOWCASE */}
        <section id={a.work} className="site-section" data-play aria-labelledby="work-title" data-cv="work">
          <div className="site-wrap">
            <header className="site-section__head" data-reveal>
              <div>
                <SectionLabel index="04">SHOWCASE</SectionLabel>
                <h2 id="work-title" className="site-section__title">
                  <Emph text={c.showcase.title} />
                </h2>
              </div>
              <p className="site-section__lede">{c.showcase.lede}</p>
            </header>
          </div>
          <OrderFlow lang={lang} copy={FLOW[lang]} />
          <div className="site-wrap">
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
                          poster={<FloraPoster lang={lang} />}
                        />
                      </PhoneFrame>
                    ) : item.id === 'control' ? (
                      <LaptopFrame label="SHINOVARE Control">
                        <LiveEmbed
                          src="/control/login?embed=1"
                          title="SHINOVARE Control"
                          cta={c.showcase.loadLive}
                          poster={<ControlPoster lang={lang} />}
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
                              <strong>Welcome to Our Website!</strong>
                              <span>We are the best solution for your business.</span>
                              <button type="button" tabIndex={-1}>
                                Learn More
                              </button>
                            </div>
                          }
                          after={
                            <div className="site-signature-sample" data-play>
                              <MarkArt id="mk-sample" upper="polished" lower="brushed" className="site-signature-sample__mark" />
                              <strong>{lang === 'es' ? 'Materiales, luz y movimiento con intención.' : 'Materials, light and motion with intent.'}</strong>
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
        <section id={a.lab} className="site-section" data-play aria-labelledby="lab-title" data-cv="lab">
          <div className="site-wrap">
            <header className="site-section__head" data-reveal>
              <div>
                <SectionLabel index="05">EXPERIENCE LAB</SectionLabel>
                <h2 id="lab-title" className="site-section__title">
                  <Emph text={c.lab.title} />
                </h2>
              </div>
              <p className="site-section__lede">{c.lab.lede}</p>
            </header>
            <LabGrid lang={lang} />
          </div>
        </section>

        {/* 06 BUSINESS */}
        <section id={a.plans} className="site-section" data-play aria-labelledby="plans-title" data-cv="plans">
          <div className="site-wrap">
            <header className="site-section__head" data-reveal>
              <div>
                <SectionLabel index="06">BUSINESS</SectionLabel>
                <h2 id="plans-title" className="site-section__title">
                  <Emph text={c.business.title} />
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
        <section id={a.contact} className="site-section" data-play aria-labelledby="contact-title" data-cv="contact">
          <div className="site-wrap">
            <header className="site-section__head" data-reveal>
              <div>
                <SectionLabel index="07">CONNECTION</SectionLabel>
                <h2 id="contact-title" className="site-section__title">
                  <Emph text={c.connection.title} />
                </h2>
              </div>
              <p className="site-section__lede">{c.connection.lede}</p>
            </header>
            <ContactForm lang={lang} />
          </div>
        </section>

        {/* 08 EVOLUTION */}
        <section id={a.evolution} className="site-evolution" data-evolution aria-labelledby="evo-title" data-cv="evolution">
          <div className="site-evolution__sticky site-wrap">
            <SectionLabel index="08">EVOLUTION</SectionLabel>
            {/* Without 3D, the two facets are photographs (scripts/stills/mark.ts) that the scroll parts
                along the seam in CSS; with 3D the scene does it and these wait hidden. */}
            <div className="site-evolution__slot" data-mark-slot="evolution" aria-hidden="true">
              <div className="site-mark-poster site-evolution__art">
                <img className="site-evolution__facet site-evolution__facet--upper" src="/images/mark/upper-560.webp" srcSet="/images/mark/upper-560.webp 560w, /images/mark/upper.webp 960w" sizes="min(30vh, 250px)" width={960} height={1012} alt="" loading="lazy" decoding="async" />
                <img className="site-evolution__facet site-evolution__facet--lower" src="/images/mark/lower-560.webp" srcSet="/images/mark/lower-560.webp 560w, /images/mark/lower.webp 960w" sizes="min(30vh, 250px)" width={960} height={1012} alt="" loading="lazy" decoding="async" />
                <span className="site-evolution__seam" />
              </div>
            </div>
            {/* The mark fills 62 % of this slot, centred: its foot is at 81 % of the slot's height. */}
            <StudioLight slot="evolution" foot={0.81} floor={false} />
            <div className="site-evolution__foot">
              <h2 id="evo-title" className="site-evolution__title">
                <Words text={`${c.evolution.title[0]} *${c.evolution.title[1]}*`} />
              </h2>
              <p style={{ margin: 0, maxWidth: '52ch' }}>{c.evolution.body}</p>
              <a className="shv-btn" data-variant="primary" data-size="l" href={`#${a.contact}`}>
                <span className="shv-btn__face">{c.evolution.cta} →</span>
              </a>
            </div>
          </div>
        </section>
      </main>

      <SiteFooter lang={lang} />
    </>
  );
}
