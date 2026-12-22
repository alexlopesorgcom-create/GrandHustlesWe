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

/** The industries that have their own Experience Lab page (Flora has its own store styles). */
export const EXPERIENCE_INDUSTRIES = ['luxury', 'automotive', 'beverage', 'food', 'fashion', 'beauty', 'architecture'] as const;
export type ExperienceIndustry = (typeof EXPERIENCE_INDUSTRIES)[number];

/**
 * Full role sets for each Experience Lab page, built on the industry's surface, ink and accent.
 * The roles are the same as the two themes', so every `.shv-*` component takes the industry's
 * colours unchanged. `tokens.test.ts` checks that each text role reaches 4.5:1 on every ground of
 * its set, that text on the accent fill reaches 4.5:1 and that focus and accent reach 3:1.
 * Where an accent is too light for small text on its ground, `accent-ink` is a darker step of it.
 */
const lines = (rgb: string, dark: boolean) => ({ line: `rgba(${rgb}, ${dark ? 0.1 : 0.12})`, 'line-strong': `rgba(${rgb}, ${dark ? 0.22 : 0.26})` });
export const industryRoles = {
  luxury: { scheme: 'dark', roles: { bg: '#0d0f14', 'bg-raised': '#12151b', surface: '#171a21', 'surface-2': '#1e222b', ink: '#efe9dd', 'ink-strong': '#fbf7ee', 'ink-muted': '#aca595', 'ink-faint': '#9c9586', ...lines('239, 233, 221', true), accent: '#c9a96b', 'accent-ink': '#d4b77d', 'accent-fill': '#c9a96b', focus: '#e2c88f', 'on-accent': '#15110a' } },
  automotive: { scheme: 'dark', roles: { bg: '#0b0c0e', 'bg-raised': '#101215', surface: '#15181c', 'surface-2': '#1c2025', ink: '#e9ebee', 'ink-strong': '#ffffff', 'ink-muted': '#a0a7b0', 'ink-faint': '#9199a3', ...lines('233, 235, 238', true), accent: '#d8dde3', 'accent-ink': '#d8dde3', 'accent-fill': '#e9ebee', focus: '#ffffff', 'on-accent': '#0b0c0e' } },
  beverage: { scheme: 'dark', roles: { bg: '#0f1a12', 'bg-raised': '#132016', surface: '#17261b', 'surface-2': '#1d2f22', ink: '#f2f5ea', 'ink-strong': '#ffffff', 'ink-muted': '#aab9a7', 'ink-faint': '#9aab97', ...lines('242, 245, 234', true), accent: '#9bd16b', 'accent-ink': '#a6d97a', 'accent-fill': '#9bd16b', focus: '#c3eb9f', 'on-accent': '#0f1a12' } },
  food: { scheme: 'light', roles: { bg: '#f6efe4', 'bg-raised': '#fbf7f0', surface: '#efe6d8', 'surface-2': '#e7dccb', ink: '#2a1d14', 'ink-strong': '#170f09', 'ink-muted': '#65503f', 'ink-faint': '#6c5747', ...lines('42, 29, 20', false), accent: '#c4552d', 'accent-ink': '#9c3f1c', 'accent-fill': '#a8461f', focus: '#9c3f1c', 'on-accent': '#ffffff' } },
  fashion: { scheme: 'light', roles: { bg: '#efeeea', 'bg-raised': '#f7f6f3', surface: '#e6e5e0', 'surface-2': '#dddcd6', ink: '#111111', 'ink-strong': '#000000', 'ink-muted': '#53514c', 'ink-faint': '#5d5b56', ...lines('17, 17, 17', false), accent: '#111111', 'accent-ink': '#111111', 'accent-fill': '#111111', focus: '#111111', 'on-accent': '#f7f6f3' } },
  beauty: { scheme: 'light', roles: { bg: '#f4ece8', 'bg-raised': '#faf6f3', surface: '#eee3dd', 'surface-2': '#e6d8d1', ink: '#2b1f1d', 'ink-strong': '#1a1210', 'ink-muted': '#6a544e', 'ink-faint': '#715b54', ...lines('43, 31, 29', false), accent: '#9c5b4e', 'accent-ink': '#854a3e', 'accent-fill': '#854a3e', focus: '#854a3e', 'on-accent': '#ffffff' } },
  architecture: { scheme: 'light', roles: { bg: '#e9e9e6', 'bg-raised': '#f3f3f1', surface: '#e1e1dd', 'surface-2': '#d8d8d3', ink: '#151617', 'ink-strong': '#000000', 'ink-muted': '#505358', 'ink-faint': '#5a5d62', ...lines('21, 22, 23', false), accent: '#3b6cff', 'accent-ink': '#1f45c9', 'accent-fill': '#2753e0', focus: '#1f45c9', 'on-accent': '#ffffff' } },
} as const satisfies Record<ExperienceIndustry, { scheme: 'dark' | 'light'; roles: Record<RoleName, string> }>;

/** Inline custom properties that put a page section in an industry's role set. */
export function industryStyle(id: ExperienceIndustry): Record<string, string> {
  const t = industryRoles[id];
  const out: Record<string, string> = { colorScheme: t.scheme };
  for (const role of ROLE_NAMES) out[`--${role}`] = t.roles[role];
  return out;
}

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
