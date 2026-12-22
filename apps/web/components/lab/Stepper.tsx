'use client';

/**
 * − count + for quantities. At a limit the button stays focusable and says it is unavailable
 * (aria-disabled), so pressing it again does not drop keyboard focus onto the page.
 */
export function Stepper({
  value,
  min,
  max,
  onChange,
  label,
  fewer,
  more,
}: {
  value: number;
  min: number;
  max: number;
  onChange: (next: number) => void;
  label: string;
  fewer: string;
  more: string;
}) {
  const atMin = value <= min;
  const atMax = value >= max;
  return (
    <div className="lab-stepper" role="group" aria-label={label}>
      <button type="button" className="lab-stepper__btn" aria-label={fewer} aria-disabled={atMin || undefined} onClick={() => !atMin && onChange(value - 1)}>
        <span aria-hidden="true">−</span>
      </button>
      <output className="lab-stepper__count" aria-live="polite">
        {value}
      </output>
      <button type="button" className="lab-stepper__btn" aria-label={more} aria-disabled={atMax || undefined} onClick={() => !atMax && onChange(value + 1)}>
        <span aria-hidden="true">+</span>
      </button>
    </div>
  );
}
