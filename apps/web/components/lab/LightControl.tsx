'use client';

import { useId } from 'react';
import { Button } from '@shinovare/design-system/react';
import type { Lang } from '@/lib/content/site';

const COPY: Record<Lang, { label: string; at: (deg: number) => string; sweep: string; note: string }> = {
  es: {
    label: 'Luz',
    at: (deg) => (deg === 0 ? 'Como en el estudio' : `Girada ${deg}°`),
    sweep: 'Pasar la luz',
    note: 'Gira la luz del estudio alrededor del producto: los reflejos se mueven con ella.',
  },
  en: {
    label: 'Light',
    at: (deg) => (deg === 0 ? 'As in the studio' : `Turned ${deg}°`),
    sweep: 'Sweep the light',
    note: 'Turns the studio light around the product: the reflections move with it.',
  },
};

/**
 * The studio light of a 3D Lab stage, turned around the product (light.ts). Only shown while the 3D
 * is drawn: the still images keep the light they were taken with. "Sweep" turns it once around and
 * back; with reduced motion there is no sweep and the slider moves the light at once.
 */
export function LightControl({ lang, value, onChange, onSweep, reduced }: { lang: Lang; value: number; onChange: (deg: number) => void; onSweep: () => void; reduced: boolean }) {
  const t = COPY[lang];
  const id = useId();
  return (
    <div className="lab-group lab-light">
      <label className="lab-label" htmlFor={id}>
        <span id={id + '-label'}>{t.label}</span>
        <output htmlFor={id}>{t.at(value)}</output>
      </label>
      <input
        id={id}
        className="lab-range"
        type="range"
        min={0}
        max={359}
        step={1}
        value={value}
        aria-labelledby={id + '-label'}
        aria-valuetext={t.at(value)}
        aria-describedby={id + '-note'}
        style={{ ['--fill' as string]: `${(value / 359) * 100}%` }}
        onChange={(e) => onChange(Number(e.target.value))}
      />
      <div className="lab-light__foot">
        <p id={id + '-note'} className="lab-note">
          {t.note}
        </p>
        {reduced ? null : (
          <Button variant="ghost" size="m" onClick={onSweep}>
            {t.sweep}
          </Button>
        )}
      </div>
    </div>
  );
}
