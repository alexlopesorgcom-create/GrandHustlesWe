/**
 * SHINOVARE SIGNATURE — design tokens (single source of truth).
 * `npm run tokens` regenerates src/css/tokens.css from this file; a unit test fails if the
 * CSS drifts from these values.
 */
export const color = {
  obsidian: { 950: '#060709', 900: '#0a0c0f', 850: '#0e1115' },
  graphite: { 800: '#14171c', 700: '#1b1f26', 600: '#252a33', 500: '#323844', 400: '#4b5361', 300: '#6c7482' },
  titanium: { 500: '#808896', 400: '#8a919b', 300: '#a3a9b2' },
  platinum: { 200: '#c7cbd1', 100: '#e1e3e6', 50: '#eef0f2' },
  porcelain: { 100: '#f1eee8', 50: '#f7f5f1', 0: '#fcfbf9' },
  electric: { 700: '#1d3fb0', 600: '#2753e0', 500: '#3b6cff', 400: '#6b8fff', 300: '#a3b8ff' },
  signal: { success: '#3fb98a', warning: '#e3a63c', danger: '#ec5a5f', info: '#6b8fff' },
} as const;

export const font = {
  display: `var(--font-archivo), 'Archivo', system-ui, sans-serif`,
  editorial: `var(--font-instrument), 'Instrument Serif', Georgia, serif`,
  mono: `var(--font-plex-mono), 'IBM Plex Mono', ui-monospace, monospace`,
} as const;

/** Fluid type scale (min, preferred, max). */
export const type = {
  'display-xl': 'clamp(3.1rem, 8.4vw, 9.25rem)',
  'display-l': 'clamp(2.5rem, 6vw, 6rem)',
  'display-m': 'clamp(2rem, 4.2vw, 3.9rem)',
  'heading-l': 'clamp(1.55rem, 2.5vw, 2.4rem)',
  'heading-m': '1.45rem',
  'heading-s': '1.125rem',
  'body-l': '1.125rem',
  body: '1rem',
  small: '0.875rem',
  micro: '0.6875rem',
} as const;

export const space = { 1: '4px', 2: '8px', 3: '12px', 4: '16px', 5: '24px', 6: '32px', 7: '48px', 8: '64px', 9: '96px', 10: '128px', 11: '192px' } as const;

/** Chamfers replace rounded corners: they echo the 45° cuts of the isotipo. */
export const chamfer = { s: '6px', m: '10px', l: '16px', xl: '28px' } as const;

export const duration = { instant: '90ms', fast: '160ms', base: '260ms', slow: '520ms', cinematic: '1200ms' } as const;

export const curve = {
  glide: 'cubic-bezier(0.16, 1, 0.3, 1)',
  precise: 'cubic-bezier(0.65, 0, 0.35, 1)',
  enter: 'cubic-bezier(0.22, 1, 0.36, 1)',
  exit: 'cubic-bezier(0.55, 0, 1, 0.45)',
  seam: 'cubic-bezier(0.83, 0, 0.17, 1)',
} as const;

export const z = { base: '0', raised: '10', sticky: '100', overlay: '1000', modal: '1100', toast: '1200', intro: '2000' } as const;

export const breakpoint = { sm: 640, md: 900, lg: 1200, xl: 1600 } as const;

/** The seam: angle of the diagonal cut that splits the isotipo (atan(12/18)). */
export const SEAM_ANGLE_DEG = 33.69;

/**
 * Industry variants: each Digital Experience has its own art direction while sharing
 * the same components and accessibility guarantees.
 */
export const industries = {
  corporate: { label: 'SHINOVARE', surface: color.obsidian[950], ink: color.platinum[100], accent: color.electric[500], material: 'polished-titanium', type: 'display' },
  flora: { label: 'Atelier Flora', surface: '#f5f1ea', ink: '#1f2a24', accent: '#3f5d4a', material: 'paper-linen', type: 'editorial' },
  automotive: { label: 'Automotive', surface: '#0b0c0e', ink: '#e9ebee', accent: '#d8dde3', material: 'clearcoat-paint', type: 'display' },
  luxury: { label: 'Horology', surface: '#0d0f14', ink: '#efe9dd', accent: '#c9a96b', material: 'brushed-steel', type: 'editorial' },
  beverage: { label: 'Beverage', surface: '#0f1a12', ink: '#f2f5ea', accent: '#9bd16b', material: 'glass-liquid', type: 'display' },
  food: { label: 'Food', surface: '#f6efe4', ink: '#2a1d14', accent: '#c4552d', material: 'ceramic', type: 'editorial' },
  fashion: { label: 'Fashion', surface: '#efeeea', ink: '#111111', accent: '#111111', material: 'matte', type: 'display' },
  beauty: { label: 'Beauty', surface: '#f4ece8', ink: '#2b1f1d', accent: '#9c5b4e', material: 'ceramic', type: 'editorial' },
  architecture: { label: 'Architecture', surface: '#e9e9e6', ink: '#151617', accent: '#3b6cff', material: 'concrete', type: 'display' },
} as const;
export type IndustryId = keyof typeof industries;

/**
 * Semantic roles per theme. Components use roles (--ink, --surface…), never palette steps.
 * A value is either a palette reference ("obsidian-950") or a literal colour.
 */
type PaletteRef = { [F in keyof typeof color]: `${F}-${keyof (typeof color)[F] & (string | number)}` }[keyof typeof color];
type RoleValue = PaletteRef | `#${string}` | `rgba(${string})`;
export const ROLE_NAMES = ['bg', 'bg-raised', 'surface', 'surface-2', 'ink', 'ink-strong', 'ink-muted', 'ink-faint', 'line', 'line-strong', 'accent', 'accent-ink', 'accent-fill', 'focus', 'on-accent'] as const;
export type RoleName = (typeof ROLE_NAMES)[number];

export const themes = {
  obsidian: {
    scheme: 'dark',
    roles: {
      bg: 'obsidian-950',
      'bg-raised': 'obsidian-900',
      surface: 'graphite-800',
      'surface-2': 'graphite-700',
      ink: 'platinum-100',
      'ink-strong': 'porcelain-0',
      'ink-muted': 'titanium-400',
      // Lowest-emphasis text, still ≥ 4.5:1 on every dark surface (graphite-300 was 4.28:1).
      'ink-faint': 'titanium-500',
      line: 'rgba(225, 227, 230, 0.1)',
      'line-strong': 'rgba(225, 227, 230, 0.22)',
      accent: 'electric-500',
      'accent-ink': 'electric-400',
      'accent-fill': 'electric-600',
      focus: 'electric-300',
      'on-accent': 'porcelain-0',
    },
  },
  porcelain: {
    scheme: 'light',
    roles: {
      bg: 'porcelain-50',
      'bg-raised': 'porcelain-0',
      surface: 'porcelain-100',
      'surface-2': '#e8e4dc',
      ink: '#16181c',
      'ink-strong': '#0a0b0d',
      'ink-muted': '#545b66',
      'ink-faint': '#60666f',
      line: 'rgba(22, 24, 28, 0.12)',
      'line-strong': 'rgba(22, 24, 28, 0.26)',
      accent: 'electric-600',
      'accent-ink': 'electric-700',
      'accent-fill': 'electric-600',
      focus: 'electric-600',
      'on-accent': 'porcelain-0',
    },
  },
} as const satisfies Record<string, { scheme: 'dark' | 'light'; roles: Record<RoleName, RoleValue> }>;
export type ThemeName = keyof typeof themes;

const isLiteral = (v: string) => v.startsWith('#') || v.startsWith('rgba(');

/** The concrete colour of a role value: a #rrggbb for palette refs and hex literals, the literal otherwise. */
export function resolveRole(value: RoleValue | string): string {
  if (isLiteral(value)) return value;
  const cut = value.lastIndexOf('-');
  const family = value.slice(0, cut) as keyof typeof color;
  const step = value.slice(cut + 1);
  const hex = (color[family] as Record<string, string> | undefined)?.[step];
  if (!hex) throw new Error(`Unknown palette reference "${value}"`);
  return hex;
}

export function tokensToCss(): string {
  const out: string[] = [];
  const v = (name: string, value: string | number) => out.push(`  --shv-${name}: ${value};`);
  for (const [group, shades] of Object.entries(color)) for (const [k, val] of Object.entries(shades)) v(`${group}-${k}`, val);
  for (const [k, val] of Object.entries(font)) v(`font-${k}`, val);
  for (const [k, val] of Object.entries(type)) v(`type-${k}`, val);
  for (const [k, val] of Object.entries(space)) v(`space-${k}`, val);
  for (const [k, val] of Object.entries(chamfer)) v(`chamfer-${k}`, val);
  for (const [k, val] of Object.entries(duration)) v(`duration-${k}`, val);
  for (const [k, val] of Object.entries(curve)) v(`curve-${k}`, val);
  for (const [k, val] of Object.entries(z)) v(`z-${k}`, val);
  v('seam-angle', `${SEAM_ANGLE_DEG}deg`);
  const themeBlock = (name: ThemeName) => {
    const t = themes[name];
    const lines = [`  color-scheme: ${t.scheme};`];
    for (const role of ROLE_NAMES) {
      const value = t.roles[role];
      lines.push(`  --${role}: ${isLiteral(value) ? value : `var(--shv-${value})`};`);
    }
    return lines.join('\n');
  };
  return (
    `/* GENERATED by \`npm run tokens\` from src/tokens.ts — do not edit by hand. */\n:root {\n${out.join('\n')}\n}\n\n` +
    `:root,\n[data-theme='obsidian'] {\n${themeBlock('obsidian')}\n}\n\n` +
    `[data-theme='porcelain'] {\n${themeBlock('porcelain')}\n}\n`
  );
}
