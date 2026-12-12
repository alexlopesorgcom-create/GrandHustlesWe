/**
 * WCAG 2.x relative luminance and contrast ratio, computed from #rrggbb tokens.
 * Used by the tokens test and by the living guide (/signature), so the numbers people
 * read on the page are the same numbers the test suite checks.
 * A computed ratio is a property of two colours, not an accessibility audit of a product.
 */

const HEX = /^#[0-9a-f]{6}$/i;

export function relativeLuminance(hex: string): number {
  if (!HEX.test(hex)) throw new Error(`Expected #rrggbb, got "${hex}"`);
  const channel = (i: number) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(1) + 0.7152 * channel(3) + 0.0722 * channel(5);
}

export function contrastRatio(a: string, b: string): number {
  const la = relativeLuminance(a);
  const lb = relativeLuminance(b);
  const [hi, lo] = la > lb ? [la, lb] : [lb, la];
  return (hi + 0.05) / (lo + 0.05);
}

/** WCAG 2.x thresholds: 4.5 (AA text), 3 (AA large text and UI parts), 7 (AAA text). */
export interface ContrastGrade {
  ratio: number;
  aaText: boolean;
  aaLarge: boolean;
  aaaText: boolean;
}

export function gradeContrast(foreground: string, background: string): ContrastGrade {
  const ratio = contrastRatio(foreground, background);
  return { ratio, aaText: ratio >= 4.5, aaLarge: ratio >= 3, aaaText: ratio >= 7 };
}
