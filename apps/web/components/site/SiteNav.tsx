'use client';

import { useEffect, useRef, useState } from 'react';
import { Wordmark } from '@shinovare/design-system/react';
import type { SiteCopy } from '@/lib/content/site';

/** `cta` labels the one primary action in the bar: it opens the contact section. */
export function SiteNav({ copy, anchors, home, cta }: { copy: SiteCopy['nav']; anchors: { divisions: string; work: string; lab: string; plans: string; contact: string }; home: string; cta?: string }) {
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const [current, setCurrent] = useState<string | null>(null);
  const menuButton = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 24);
    on();
    window.addEventListener('scroll', on, { passive: true });
    return () => window.removeEventListener('scroll', on);
  }, []);

  // Which section is under the reading line (40 % from the top): its link reads as the current location.
  useEffect(() => {
    const ids = [anchors.divisions, anchors.work, anchors.lab, anchors.plans, anchors.contact];
    const sections = ids.map((id) => document.getElementById(id)).filter((el): el is HTMLElement => !!el);
    if (!sections.length) return;
    const visible = new Set<string>();
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) visible.add(e.target.id);
          else visible.delete(e.target.id);
        }
        setCurrent(ids.find((id) => visible.has(id)) ?? null);
      },
      { rootMargin: '-40% 0px -59% 0px' },
    );
    for (const s of sections) io.observe(s);
    return () => io.disconnect();
  }, [anchors.divisions, anchors.work, anchors.lab, anchors.plans, anchors.contact]);

  useEffect(() => {
    if (!open) return;
    // Escape closes the menu and returns focus to its button, so focus is never left on a hidden link.
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      setOpen(false);
      menuButton.current?.focus();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open]);

  const links: Array<[string, string, string]> = [
    [copy.divisions, `${home}#${anchors.divisions}`, anchors.divisions],
    [copy.work, `${home}#${anchors.work}`, anchors.work],
    [copy.lab, `${home}#${anchors.lab}`, anchors.lab],
    [copy.plans, `${home}#${anchors.plans}`, anchors.plans],
    [copy.contact, `${home}#${anchors.contact}`, anchors.contact],
  ];

  return (
    <header className="site-nav" data-scrolled={scrolled || open || undefined} data-open={open || undefined}>
      <a className="shv-skip-link" href="#contenido">
        {copy.skip}
      </a>
      <span className="site-nav__progress" aria-hidden="true" />
      <div className="site-wrap site-nav__inner">
        <a className="site-nav__brand" href={home} aria-label={copy.home}>
          <Wordmark size={13} />
        </a>
        <nav aria-label={copy.label}>
          <ul className="site-nav__links" id="site-menu">
            {links.map(([label, href, id]) => (
              <li key={href}>
                <a className="site-nav__link" href={href} aria-current={current === id ? 'location' : undefined} onClick={() => setOpen(false)}>
                  {label}
                </a>
              </li>
            ))}
          </ul>
        </nav>
        <div className="site-nav__actions">
          <a
            className="site-nav__link"
            href={copy.languageHref}
            hrefLang={copy.language === 'English' ? 'en' : 'es'}
            aria-label={`${copy.language === 'English' ? 'EN' : 'ES'} — ${copy.languageLabel}`}
          >
            {copy.language === 'English' ? 'EN' : 'ES'}
          </a>
          <a className="site-nav__link site-nav__control" href="/control" hrefLang="es">
            {copy.control}
          </a>
          {cta ? (
            <a className="shv-btn site-nav__cta" data-variant="primary" data-size="s" href={`${home}#${anchors.contact}`}>
              <span className="shv-btn__face">{cta}</span>
            </a>
          ) : null}
          <button
            ref={menuButton}
            type="button"
            className="shv-btn site-nav__menu"
            data-variant="ghost"
            data-size="s"
            aria-expanded={open}
            aria-controls="site-menu"
            onClick={() => setOpen((v) => !v)}
          >
            <span className="shv-btn__face">
              {open ? (
                <>
                  <span aria-hidden="true">✕</span>
                  <span className="shv-visually-hidden">{copy.menu}</span>
                </>
              ) : (
                copy.menu
              )}
            </span>
          </button>
        </div>
      </div>
    </header>
  );
}
