import type { CSSProperties } from 'react';
import * as tokens from '@shinovare/design-system';
import { SectionLabel, StatusBadge, Tone } from '@shinovare/design-system/react';
import { HOME, ANCHORS, SITE, type Lang } from '@/lib/content/site';
import { SiteNav } from '@/components/site/SiteNav';
import { SiteFooter } from '@/components/site/SiteFooter';
import { Reveal } from '@/components/site/Reveal';
import { GUIDE } from './copy';
import { ComponentsPlayground } from './Playground';
import { MotionLab } from './MotionLab';
import './guide.css';

const SECTION_IDS = ['color', 'contrast', 'type', 'space', 'materials', 'motion', 'components', 'industries'] as const;

const MATERIALS = ['brushed', 'polished', 'glass', 'carbon', 'ceramic', 'matte'] as const;

/** Families whose step keys are numeric are shown light → dark. */
function ramp(family: keyof typeof tokens.color): Array<[string, string]> {
  const entries = Object.entries(tokens.color[family] as Record<string, string>);
  const numeric = entries.every(([k]) => /^\d+$/.test(k));
  return numeric ? entries.sort((a, b) => Number(a[0]) - Number(b[0])) : entries;
}

function Grade({ fg, bg, lang }: { fg: string; bg: string; lang: Lang }) {
  const t = GUIDE[lang].contrast;
  const g = tokens.gradeContrast(fg, bg);
  const tone = g.aaText ? 'success' : g.aaLarge ? 'warning' : 'danger';
  const label = g.aaaText ? t.aaa : g.aaText ? t.aa : g.aaLarge ? t.large : t.fail;
  return (
    <>
      <td className="sg-num">{g.ratio.toFixed(2).replace('.', lang === 'es' ? ',' : '.')}:1</td>
      <td>
        <Tone tone={tone}>{label}</Tone>
      </td>
    </>
  );
}

export function SignatureGuide({ lang }: { lang: Lang }) {
  const c = SITE[lang];
  const t = GUIDE[lang];
  const home = HOME[lang];
  const nav = { ...c.nav, languageHref: lang === 'es' ? '/en/signature' : '/signature' };
  const dark = tokens.themes.obsidian.roles;
  const light = tokens.themes.porcelain.roles;
  const r = tokens.resolveRole;

  const contrastRows: Array<{ use: keyof typeof t.contrast.uses; fg: string; bg: string; fgName: string; bgName: string }> = [
    { use: 'body', fg: r(dark.ink), bg: r(dark.bg), fgName: dark.ink, bgName: dark.bg },
    { use: 'strong', fg: r(dark['ink-strong']), bg: r(dark.bg), fgName: dark['ink-strong'], bgName: dark.bg },
    { use: 'muted', fg: r(dark['ink-muted']), bg: r(dark.bg), fgName: dark['ink-muted'], bgName: dark.bg },
    { use: 'faint', fg: r(dark['ink-faint']), bg: r(dark.bg), fgName: dark['ink-faint'], bgName: dark.bg },
    { use: 'surface', fg: r(dark['ink-muted']), bg: r(dark['surface-2']), fgName: dark['ink-muted'], bgName: dark['surface-2'] },
    { use: 'accent', fg: r(dark['accent-ink']), bg: r(dark.bg), fgName: dark['accent-ink'], bgName: dark.bg },
    { use: 'focus', fg: r(dark.focus), bg: r(dark.bg), fgName: dark.focus, bgName: dark.bg },
    { use: 'button', fg: r(dark['on-accent']), bg: r(dark['accent-fill']), fgName: dark['on-accent'], bgName: dark['accent-fill'] },
    { use: 'buttonHover', fg: tokens.color.porcelain[0], bg: tokens.color.electric[700], fgName: 'porcelain-0', bgName: 'electric-700' },
    { use: 'success', fg: tokens.color.signal.success, bg: r(dark.bg), fgName: 'signal-success', bgName: dark.bg },
    { use: 'warning', fg: tokens.color.signal.warning, bg: r(dark.bg), fgName: 'signal-warning', bgName: dark.bg },
    { use: 'danger', fg: tokens.color.signal.danger, bg: r(dark.bg), fgName: 'signal-danger', bgName: dark.bg },
    { use: 'info', fg: tokens.color.signal.info, bg: r(dark.bg), fgName: 'signal-info', bgName: dark.bg },
    { use: 'lightBody', fg: r(light.ink), bg: r(light.bg), fgName: light.ink, bgName: light.bg },
    { use: 'lightMuted', fg: r(light['ink-muted']), bg: r(light.bg), fgName: light['ink-muted'], bgName: light.bg },
    { use: 'lightFaint', fg: r(light['ink-faint']), bg: r(light.bg), fgName: light['ink-faint'], bgName: light.bg },
    { use: 'lightAccent', fg: r(light['accent-ink']), bg: r(light.bg), fgName: light['accent-ink'], bgName: light.bg },
  ];

  const seamDeg = tokens.SEAM_ANGLE_DEG.toFixed(2).replace('.', lang === 'es' ? ',' : '.');
  const [s1, s2] = tokens.ISOTIPO_SEAM;
  // Arc from the downward axis to the downward seam direction, centred on the seam's upper end.
  const seamLen = Math.hypot(s2[0] - s1[0], s2[1] - s1[1]);
  const dir = [(s2[0] - s1[0]) / seamLen, (s2[1] - s1[1]) / seamLen] as const;
  const R = 22;
  const arc = `M${s1[0]} ${s1[1] + R} A${R} ${R} 0 0 1 ${(s1[0] + dir[0] * R).toFixed(2)} ${(s1[1] + dir[1] * R).toFixed(2)}`;
  const bis = [dir[0] / 2, (1 + dir[1]) / 2];
  const bisLen = Math.hypot(bis[0]!, bis[1]!);
  const label = [(s1[0] + (bis[0]! / bisLen) * 36 + 2.5).toFixed(2), (s1[1] + (bis[1]! / bisLen) * 36 + 2).toFixed(2)];

  return (
    <>
      <SiteNav copy={nav} anchors={ANCHORS[lang]} home={home} cta={SITE[lang].identity.ctas.find((x) => x.num === '04')?.label} />
      <Reveal />
      <main id="contenido" className="site-main site-page sg" tabIndex={-1}>
        {/* Hero */}
        <section className="site-section site-page__first" data-play aria-labelledby="sg-title">
          <div className="site-wrap sg-hero">
            <div className="sg-hero__copy">
              <SectionLabel index="SIGNATURE">{t.eyebrow}</SectionLabel>
              <h1 id="sg-title" className="sg-hero__title">
                {t.title[0]} <em>{t.title[1]}</em>
              </h1>
              <p className="site-section__lede">{t.lede}</p>
              <p className="sg-hero__meta">
                <StatusBadge status="prototype" lang={lang} />
                <span>{t.version}</span>
              </p>
              <p className="shv-small sg-hero__source">{t.source}</p>
              <nav aria-label={t.toc} className="sg-toc">
                <p className="sg-toc__label">{t.toc}</p>
                <ol>
                  {SECTION_IDS.map((id, i) => (
                    <li key={id}>
                      <a href={`#${id}`}>
                        <span aria-hidden="true">{String(i + 1).padStart(2, '0')}</span>
                        {t.sections[id]}
                      </a>
                    </li>
                  ))}
                </ol>
              </nav>
            </div>
            <figure className="sg-mark" aria-labelledby="sg-mark-title">
              <svg viewBox="-30 -20 160 160" className="sg-mark__svg" role="img" aria-labelledby="sg-mark-svg-title">
                <title id="sg-mark-svg-title">{`${t.mark.title}: ${seamDeg}°`}</title>
                <defs>
                  <pattern id="sg-grid" width="6" height="6" patternUnits="userSpaceOnUse">
                    <path d="M6 0H0V6" fill="none" stroke="currentColor" strokeWidth="0.25" opacity="0.35" />
                  </pattern>
                </defs>
                <rect x="0" y="0" width={tokens.ISOTIPO_BOX.width} height={tokens.ISOTIPO_BOX.height} fill="url(#sg-grid)" className="sg-mark__grid" />
                <path d={tokens.ISOTIPO_PATHS.upper} className="sg-mark__facet" />
                <path d={tokens.ISOTIPO_PATHS.lower} className="sg-mark__facet sg-mark__facet--lower" />
                <line x1={s1[0] + (s1[0] - s2[0]) * 2.2} y1={s1[1] + (s1[1] - s2[1]) * 2.2} x2={s2[0] - (s1[0] - s2[0]) * 2.2} y2={s2[1] - (s1[1] - s2[1]) * 2.2} className="sg-mark__seam" />
                <line x1={s1[0]} y1={s1[1] - 40} x2={s1[0]} y2={s2[1] + 40} className="sg-mark__axis" />
                {/* Angle between the vertical axis and the seam, drawn below the pivot where the counter is empty. */}
                <path d={arc} className="sg-mark__arc" />
                <text x={label[0]} y={label[1]} textAnchor="middle" className="sg-mark__label">
                  {seamDeg}°
                </text>
              </svg>
              <figcaption>
                <p id="sg-mark-title" className="sg-mark__title">
                  {t.mark.title}
                </p>
                <p>{t.mark.body}</p>
                <p className="sg-mark__note">{t.mark.provisional}</p>
              </figcaption>
            </figure>
          </div>
        </section>

        {/* 01 Colour */}
        <section id="color" className="site-section" data-play aria-labelledby="sg-color">
          <div className="site-wrap">
            <header className="sg-head">
              <SectionLabel index="01 / 08">SIGNATURE</SectionLabel>
              <h2 id="sg-color" className="sg-head__title">
                {t.sections.color}
              </h2>
              <p className="sg-head__lede">{t.color.lede}</p>
            </header>
            <div className="sg-ramps">
              {(Object.keys(tokens.color) as Array<keyof typeof tokens.color>).map((family) => (
                <div className="sg-ramp" key={family} data-reveal>
                  <h3 className="sg-ramp__name">{family}</h3>
                  <ul className="sg-ramp__list">
                    {ramp(family).map(([step, hex]) => (
                      <li key={step} className="sg-swatch">
                        <span className="sg-swatch__chip" style={{ background: hex }} aria-hidden="true" />
                        <span className="sg-swatch__name">
                          {family}-{step}
                        </span>
                        <code className="sg-swatch__hex">{hex}</code>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>

            <h3 id="sg-semantic" className="sg-sub">{t.color.semantic}</h3>
            <p className="sg-sub__lede">{t.color.semanticLede}</p>
            <div className="sg-table-wrap" role="region" aria-labelledby="sg-semantic" tabIndex={0}>
              <table className="sg-table">
                <thead>
                  <tr>
                    <th scope="col">{t.color.role}</th>
                    <th scope="col">{t.color.dark}</th>
                    <th scope="col">{t.color.light}</th>
                  </tr>
                </thead>
                <tbody>
                  {tokens.ROLE_NAMES.map((role) => (
                    <tr key={role}>
                      <th scope="row">
                        <code>--{role}</code>
                      </th>
                      {([dark[role], light[role]] as string[]).map((v, i) => (
                        <td key={i}>
                          <span className="sg-role">
                            <span className="sg-role__chip" style={{ background: r(v) }} aria-hidden="true" />
                            <code>{v}</code>
                          </span>
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>

        {/* 02 Contrast */}
        <section id="contrast" className="site-section" data-play aria-labelledby="sg-contrast">
          <div className="site-wrap">
            <header className="sg-head">
              <SectionLabel index="02 / 08">SIGNATURE</SectionLabel>
              <h2 id="sg-contrast" className="sg-head__title">
                {t.sections.contrast}
              </h2>
              <p className="sg-head__lede">{t.contrast.lede}</p>
            </header>
            <div className="sg-table-wrap" role="region" aria-labelledby="sg-contrast" tabIndex={0}>
              <table className="sg-table">
                <thead>
                  <tr>
                    <th scope="col">{t.contrast.use}</th>
                    <th scope="col">{t.contrast.pair}</th>
                    <th scope="col" className="sg-num">
                      {t.contrast.ratio}
                    </th>
                    <th scope="col">{t.contrast.result}</th>
                  </tr>
                </thead>
                <tbody>
                  {contrastRows.map((row) => (
                    <tr key={row.use}>
                      <th scope="row">{t.contrast.uses[row.use]}</th>
                      <td>
                        <span className="sg-pair" style={{ background: row.bg, color: row.fg } as CSSProperties} aria-hidden="true">
                          Aa
                        </span>
                        <code className="sg-pair__names">
                          {row.fgName} / {row.bgName}
                        </code>
                      </td>
                      <Grade fg={row.fg} bg={row.bg} lang={lang} />
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="shv-small sg-note">{t.contrast.disclaimer}</p>
          </div>
        </section>

        {/* 03 Type */}
        <section id="type" className="site-section" data-play aria-labelledby="sg-type">
          <div className="site-wrap">
            <header className="sg-head">
              <SectionLabel index="03 / 08">SIGNATURE</SectionLabel>
              <h2 id="sg-type" className="sg-head__title">
                {t.sections.type}
              </h2>
              <p className="sg-head__lede">{t.type.lede}</p>
            </header>
            <div className="sg-families">
              {(['display', 'editorial', 'mono'] as const).map((f) => (
                <figure key={f} className="sg-family" data-reveal>
                  <p className="sg-family__specimen" style={{ fontFamily: `var(--shv-font-${f})` }}>
                    Aa
                  </p>
                  <figcaption>{t.type[f]}</figcaption>
                </figure>
              ))}
            </div>
            <h3 className="sg-sub">{t.type.scale}</h3>
            <ol className="sg-scale">
              {Object.entries(tokens.type).map(([name, value]) => (
                <li key={name}>
                  <code className="sg-scale__name">{name}</code>
                  <code className="sg-scale__value">{value}</code>
                  <span className="sg-scale__sample" style={{ fontSize: `var(--shv-type-${name})` }}>
                    {t.type.sample}
                  </span>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* 04 Space & chamfers */}
        <section id="space" className="site-section" data-play aria-labelledby="sg-space">
          <div className="site-wrap">
            <header className="sg-head">
              <SectionLabel index="04 / 08">SIGNATURE</SectionLabel>
              <h2 id="sg-space" className="sg-head__title">
                {t.sections.space}
              </h2>
              <p className="sg-head__lede">{t.space.lede}</p>
            </header>
            <div className="sg-space">
              <div>
                <h3 className="sg-sub">{t.space.spacing}</h3>
                <ol className="sg-spacing">
                  {Object.entries(tokens.space).map(([k, v]) => (
                    <li key={k}>
                      <code>space-{k}</code>
                      <span className="sg-spacing__bar" style={{ width: v }} aria-hidden="true" />
                      <code className="sg-spacing__value">{v}</code>
                    </li>
                  ))}
                </ol>
              </div>
              <div>
                <h3 className="sg-sub">{t.space.chamfers}</h3>
                <ul className="sg-chamfers">
                  {Object.entries(tokens.chamfer).map(([k, v]) => (
                    <li key={k}>
                      <span className="sg-chamfer" style={{ ['--c' as string]: v }} aria-hidden="true" />
                      <code>
                        chamfer-{k} · {v}
                      </code>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </section>

        {/* 05 Materials */}
        <section id="materials" className="site-section" data-play aria-labelledby="sg-materials">
          <div className="site-wrap">
            <header className="sg-head">
              <SectionLabel index="05 / 08">SIGNATURE</SectionLabel>
              <h2 id="sg-materials" className="sg-head__title">
                {t.sections.materials}
              </h2>
              <p className="sg-head__lede">{t.materials.lede}</p>
            </header>
            <ul className="sg-materials">
              {MATERIALS.map((m, i) => (
                <li key={m} data-reveal style={{ ['--d' as string]: i % 3 }}>
                  {/* The CSS plate next to the same material rendered by the 3D engine (the photograph
                      of the specimen bench, scripts/render-stills.mjs), as the lede says. */}
                  <div className="sg-material-pair">
                    <div className={`sg-material${m === 'glass' ? ' sg-material--glass' : ''}`}>
                      <div className={`sg-material__plate shv-mat-${m}`} aria-hidden="true" />
                      <span className="sg-material__tag">CSS</span>
                    </div>
                    <div className="sg-material__render">
                      <img src={`/images/materials/${m}-360.webp`} srcSet={`/images/materials/${m}-360.webp 360w, /images/materials/${m}.webp 640w`} sizes="(max-width: 760px) 40vw, 180px" width={640} height={768} alt="" loading="lazy" decoding="async" />
                      <span className="sg-material__tag">WebGL</span>
                    </div>
                  </div>
                  <p className="sg-material__name">{t.materials.items[m][0]}</p>
                  <p className="sg-material__use">{t.materials.items[m][1]}</p>
                  <code className="sg-material__class">.shv-mat-{m}</code>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* 06 Motion */}
        <section id="motion" className="site-section" data-play aria-labelledby="sg-motion">
          <div className="site-wrap">
            <header className="sg-head">
              <SectionLabel index="06 / 08">SIGNATURE</SectionLabel>
              <h2 id="sg-motion" className="sg-head__title">
                {t.sections.motion}
              </h2>
              <p className="sg-head__lede">{t.motion.lede}</p>
            </header>
            <MotionLab copy={t.motion} durations={tokens.duration} />
            <ul className="sg-principles">
              {t.motion.principles.map((p) => (
                <li key={p}>{p}</li>
              ))}
            </ul>
          </div>
        </section>

        {/* 07 Components */}
        <section id="components" className="site-section" data-play aria-labelledby="sg-components">
          <div className="site-wrap">
            <header className="sg-head">
              <SectionLabel index="07 / 08">SIGNATURE</SectionLabel>
              <h2 id="sg-components" className="sg-head__title">
                {t.sections.components}
              </h2>
              <p className="sg-head__lede">{t.components.lede}</p>
            </header>
            <ComponentsPlayground lang={lang} />
          </div>
        </section>

        {/* 08 Industries */}
        <section id="industries" className="site-section" data-play aria-labelledby="sg-industries">
          <div className="site-wrap">
            <header className="sg-head">
              <SectionLabel index="08 / 08">SIGNATURE</SectionLabel>
              <h2 id="sg-industries" className="sg-head__title">
                {t.sections.industries}
              </h2>
              <p className="sg-head__lede">{t.industries.lede}</p>
            </header>
            <div className="sg-table-wrap" role="region" aria-labelledby="sg-industries" tabIndex={0}>
              <table className="sg-table">
                <thead>
                  <tr>
                    <th scope="col">{t.industries.industry}</th>
                    <th scope="col">{t.industries.palette}</th>
                    <th scope="col">{t.industries.material}</th>
                    <th scope="col" className="sg-num">
                      {t.industries.ink}
                    </th>
                    <th scope="col">{t.contrast.result}</th>
                    <th scope="col" className="sg-num">
                      {t.industries.accent}
                    </th>
                    <th scope="col">{t.contrast.result}</th>
                  </tr>
                </thead>
                <tbody>
                  {Object.entries(tokens.industries).map(([id, ind]) => (
                    <tr key={id}>
                      <th scope="row">{ind.label}</th>
                      <td>
                        <span className="sg-industry" style={{ background: ind.surface, color: ind.ink }}>
                          <span style={{ fontFamily: ind.type === 'editorial' ? 'var(--shv-font-editorial)' : undefined }}>Aa</span>
                          <i style={{ background: ind.accent }} aria-hidden="true" />
                        </span>
                        <code className="sg-pair__names">
                          {ind.surface} · {ind.ink} · {ind.accent}
                        </code>
                      </td>
                      <td>
                        <code>{ind.material}</code>
                      </td>
                      <Grade fg={ind.ink} bg={ind.surface} lang={lang} />
                      <Grade fg={ind.accent} bg={ind.surface} lang={lang} />
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="shv-small sg-note">{t.industries.accentNote}</p>
            <a className="shv-btn" data-variant="ghost" data-size="s" href={home} style={{ marginTop: 40 }}>
              <span className="shv-btn__face">← {t.back}</span>
            </a>
          </div>
        </section>
      </main>
      <SiteFooter lang={lang} languageHref={nav.languageHref} />
    </>
  );
}
