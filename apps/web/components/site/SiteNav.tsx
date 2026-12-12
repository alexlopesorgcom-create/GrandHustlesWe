'use client';

import { useEffect, useRef, useState } from 'react';
import { Wordmark } from '@shinovare/design-system/react';
import type { SiteCopy } from '@/lib/content/site';

export function SiteNav({ copy, anchors, home }: { copy: SiteCopy['nav']; anchors: { divisions: string; work: string; lab: string; plans: string; contact: string }; home: string }) {
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const menuButton = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 24);
    on();
    window.addEventListener('scroll', on, { passive: true });
    return () => window.removeEventListener('scroll', on);
  }, []);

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

  const links: Array<[string, string]> = [
    [copy.divisions, `${home}#${anchors.divisions}`],
    [copy.work, `${home}#${anchors.work}`],
    [copy.lab, `${home}#${anchors.lab}`],
    [copy.plans, `${home}#${anchors.plans}`],
    [copy.contact, `${home}#${anchors.contact}`],
  ];

  return (
    <header className="site-nav" data-scrolled={scrolled || open || undefined} data-open={open || undefined}>
      <a className="shv-skip-link" href="#contenido">
        {copy.skip}
      </a>
      <div className="site-wrap site-nav__inner">
        <a className="site-nav__brand" href={home} aria-label="SHINOVARE GROUP — inicio">
          <Wordmark size={13} />
        </a>
        <nav aria-label="Principal">
          <ul className="site-nav__links" id="site-menu">
            {links.map(([label, href]) => (
              <li key={href}>
                <a className="site-nav__link" href={href} onClick={() => setOpen(false)}>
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
          <a className="shv-btn site-nav__control" data-variant="secondary" data-size="s" href="/control">
            <span className="shv-btn__face">{copy.control}</span>
          </a>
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
