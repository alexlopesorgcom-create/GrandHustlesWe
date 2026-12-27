import type { Lang } from '../content/site';
import { tonicCode, tonicColour, type TonicColour, type TonicConfig } from './beverage';

/**
 * La línea Brote: five house tonics on a turntable at the top of the Brote page. Turn it and the
 * next bottle rides the arc into the light while its own drink bursts behind it and its ingredients
 * fly out, hover and fall. Fictional products, like Brote: each flavour carries the colours of its
 * drink and of its splash, and only ingredients it is made with. The bottles are stills of the 3D
 * scene (`node scripts/lab-posters.mjs <base URL> reel`). Pure data and functions, unit-tested.
 */
/** In the order of the wheel: from the house recipe, a swipe to the right brings the matcha. */
export const LINE = ['jamaica', 'mate', 'toronja', 'pepino', 'matcha'] as const;
export type LineId = (typeof LINE)[number];

export const INGREDIENTS = ['hibiscus', 'lime', 'ginger', 'ice', 'matcha', 'tealeaf', 'yerba', 'grapefruit', 'rosemary', 'lavender', 'cucumber'] as const;
export type IngredientId = (typeof INGREDIENTS)[number];

export interface SplashColours {
  /** The liquid where it is thick. */
  body: string;
  /** Thin sheets and droplet edges, where the light crosses it. */
  light: string;
  /** The core, deepest. */
  deep: string;
}

export interface LineFlavour {
  id: LineId;
  /** The configurator's recipe it is made from: the haze of the drink in the bottle, its code. */
  recipe: Pick<TonicConfig, 'base' | 'botanicals' | 'sweet' | 'fizz'>;
  /** The drink in the bottle: the recipe's colour, or the flavour's own when it has one. */
  drink: TonicColour;
  splash: SplashColours;
  /** The light on the stage behind the bottle, a deep tone of the drink. */
  stage: string;
  /** What flies out, in the order of the list on the page. */
  ingredients: IngredientId[];
  /** Printed on the bottle in Spanish in both languages, as the brand names its flavours. */
  label: { base: string; botanicals: string; code: string };
}

const recipe = (r: LineFlavour['recipe']) => ({ recipe: r, drink: tonicColour(r), code: tonicCode(r) });

const JAMAICA = recipe({ base: 'hibiscus', botanicals: ['lime', 'ginger'], sweet: 1, fizz: 2 });
const MATCHA = recipe({ base: 'greentea', botanicals: ['lime'], sweet: 1, fizz: 2 });
const MATE = recipe({ base: 'yerba', botanicals: ['rosemary', 'grapefruit'], sweet: 1, fizz: 2 });
const TORONJA = recipe({ base: 'spring', botanicals: ['grapefruit', 'lavender'], sweet: 1, fizz: 2 });
const PEPINO = recipe({ base: 'spring', botanicals: ['lime', 'cucumber'], sweet: 0, fizz: 2 });

export const LINE_FLAVOURS: Record<LineId, LineFlavour> = {
  jamaica: {
    id: 'jamaica',
    recipe: JAMAICA.recipe,
    drink: JAMAICA.drink,
    splash: { body: '#b3143f', light: '#f2647f', deep: '#5a0720' },
    stage: '#4a0a1c',
    ingredients: ['hibiscus', 'lime', 'ginger', 'ice'],
    label: { base: 'Flor de jamaica', botanicals: 'Lima · Jengibre', code: JAMAICA.code },
  },
  matcha: {
    id: 'matcha',
    recipe: MATCHA.recipe,
    // Whisked matcha is greener and denser than the configurator's iced green tea.
    drink: { hex: '#7aa83a', deep: '#4c7a1c', light: '#a9cf6e', opacity: 0.86 },
    splash: { body: '#7fb23b', light: '#c4e486', deep: '#3b6a14' },
    stage: '#183510',
    ingredients: ['matcha', 'tealeaf', 'lime', 'ice'],
    label: { base: 'Matcha', botanicals: 'Lima', code: 'BR-MA-LI-D1G2' },
  },
  mate: {
    id: 'mate',
    recipe: MATE.recipe,
    drink: MATE.drink,
    splash: { body: '#c98b2c', light: '#f4c875', deep: '#6b3f0e' },
    stage: '#3a2409',
    ingredients: ['yerba', 'grapefruit', 'rosemary', 'ice'],
    label: { base: 'Yerba mate', botanicals: 'Romero · Toronja', code: MATE.code },
  },
  toronja: {
    id: 'toronja',
    recipe: TORONJA.recipe,
    // Pink with the grapefruit's juice: mineral water alone would be clear.
    drink: { hex: '#f0948a', deep: '#c4505a', light: '#f9c4b8', opacity: 0.8 },
    splash: { body: '#ee8786', light: '#ffd2c6', deep: '#b9445e' },
    stage: '#451627',
    ingredients: ['grapefruit', 'lavender', 'ice'],
    label: { base: 'Agua mineral', botanicals: 'Toronja · Lavanda', code: TORONJA.code },
  },
  pepino: {
    id: 'pepino',
    recipe: PEPINO.recipe,
    // Pale green with the cucumber's juice.
    drink: { hex: '#b4dca6', deep: '#5f9e6a', light: '#dcf1d2', opacity: 0.74 },
    splash: { body: '#9bd6b4', light: '#e4f8ec', deep: '#3a8a67' },
    stage: '#0d3328',
    ingredients: ['cucumber', 'lime', 'ice'],
    label: { base: 'Agua mineral', botanicals: 'Lima · Pepino', code: PEPINO.code },
  },
};

export const bottleSrc = (id: LineId, width?: 300) => `/images/lab/brote-${id}${width ? `-${width}` : ''}.webp`;
/** The bottle stills' shape (width / height), as scripts/lab-posters.mjs crops them. */
export const BOTTLE_ASPECT = 0.34;

/* The turntable. Positions are fractional: 2.4 is four tenths of the way from the third flavour to the fourth. */

export const wrapIndex = (i: number, n: number) => ((Math.round(i) % n) + n) % n;

/** How far item i stands from the wheel's position p, wrapped around the wheel to [-n/2, n/2). */
export function wheelOffset(i: number, p: number, n: number): number {
  let o = (i - p) % n;
  if (o < -n / 2) o += n;
  if (o >= n / 2) o -= n;
  return o;
}

/**
 * Where a released drag comes to rest: the nearest flavour once the flick has carried the wheel
 * on (velocity in flavours a second), at most two from where the drag began.
 */
export function settleTarget(p: number, velocity: number, from: number): number {
  const carried = Math.round(p + velocity * 0.18);
  return Math.max(from - 2, Math.min(from + 2, carried));
}

export interface ArcPlace {
  x: number;
  y: number;
  /** Radians: each bottle leans with the wheel, as if standing on it. */
  rot: number;
  scale: number;
  opacity: number;
}

/**
 * A bottle at offset o on a wheel of the given radius, `step` radians apart: the one at 0 stands at
 * the top, the next ones lower and smaller on the arc, and past 1.8 they have left the stage.
 */
export function arcPlace(o: number, step: number, radius: number): ArcPlace {
  const a = o * step;
  const near = Math.min(1, Math.abs(o));
  return {
    x: radius * Math.sin(a),
    y: radius * (1 - Math.cos(a)),
    rot: a,
    scale: 1 - 0.5 * near,
    opacity: Math.abs(o) <= 1 ? 1 - 0.42 * near : Math.max(0, 0.58 * (1.8 - Math.abs(o)) / 0.8),
  };
}

/* Copy */

type LineCopy = {
  title: string;
  /** Read by screen readers as the kind of region, and of each item in it. */
  carousel: string;
  slide: string;
  hint: string;
  stage: string;
  prev: (name: string) => string;
  next: (name: string) => string;
  pick: string;
  build: string;
  made: string;
  count: (i: number, n: number) => string;
  announce: (name: string, i: number, n: number) => string;
  names: Record<LineId, string>;
  /** The word written large behind the bottle. */
  words: Record<LineId, string>;
  notes: Record<LineId, string>;
  ingredients: Record<IngredientId, string>;
  bottle: (name: string) => string;
};

export const LINE_COPY: Record<Lang, LineCopy> = {
  es: {
    title: 'La línea Brote',
    carousel: 'carrusel',
    slide: 'sabor',
    hint: 'Desliza, toca un sabor o usa las flechas.',
    stage: 'Sabores de la línea Brote',
    prev: (name) => `Sabor anterior: ${name}`,
    next: (name) => `Siguiente sabor: ${name}`,
    pick: 'Sabores',
    build: 'Arma el tuyo',
    made: 'Lleva',
    count: (i, n) => `${String(i).padStart(2, '0')} / ${String(n).padStart(2, '0')}`,
    announce: (name, i, n) => `${name}, sabor ${i} de ${n}`,
    names: { jamaica: 'Flor de jamaica', matcha: 'Matcha', mate: 'Yerba mate', toronja: 'Toronja y lavanda', pepino: 'Pepino y lima' },
    words: { jamaica: 'Jamaica', matcha: 'Matcha', mate: 'Mate', toronja: 'Toronja', pepino: 'Pepino' },
    notes: {
      jamaica: 'Flor de jamaica, lima y jengibre, con gas.',
      matcha: 'Matcha, lima y agua con gas, sobre hielo.',
      mate: 'Yerba mate tostada, romero y toronja.',
      toronja: 'Agua mineral con toronja y lavanda.',
      pepino: 'Agua mineral con pepino y lima, sin azúcar.',
    },
    ingredients: {
      hibiscus: 'Flor de jamaica',
      lime: 'Lima',
      ginger: 'Jengibre',
      ice: 'Hielo',
      matcha: 'Matcha',
      tealeaf: 'Hoja de té',
      yerba: 'Yerba mate',
      grapefruit: 'Toronja',
      rosemary: 'Romero',
      lavender: 'Lavanda',
      cucumber: 'Pepino',
    },
    bottle: (name) => `Botella de Brote ${name}`,
  },
  en: {
    title: 'The Brote line',
    carousel: 'carousel',
    slide: 'flavour',
    hint: 'Swipe, tap a flavour or use the arrow keys.',
    stage: 'Flavours of the Brote line',
    prev: (name) => `Previous flavour: ${name}`,
    next: (name) => `Next flavour: ${name}`,
    pick: 'Flavours',
    build: 'Build your own',
    made: 'Made with',
    count: (i, n) => `${String(i).padStart(2, '0')} / ${String(n).padStart(2, '0')}`,
    announce: (name, i, n) => `${name}, flavour ${i} of ${n}`,
    names: { jamaica: 'Hibiscus', matcha: 'Matcha', mate: 'Yerba mate', toronja: 'Grapefruit & lavender', pepino: 'Cucumber & lime' },
    words: { jamaica: 'Hibiscus', matcha: 'Matcha', mate: 'Mate', toronja: 'Grapefruit', pepino: 'Cucumber' },
    notes: {
      jamaica: 'Hibiscus, lime and ginger, sparkling.',
      matcha: 'Matcha, lime and sparkling water, over ice.',
      mate: 'Toasted yerba mate, rosemary and grapefruit.',
      toronja: 'Mineral water with grapefruit and lavender.',
      pepino: 'Mineral water with cucumber and lime, unsweetened.',
    },
    ingredients: {
      hibiscus: 'Hibiscus',
      lime: 'Lime',
      ginger: 'Ginger',
      ice: 'Ice',
      matcha: 'Matcha',
      tealeaf: 'Tea leaf',
      yerba: 'Yerba mate',
      grapefruit: 'Grapefruit',
      rosemary: 'Rosemary',
      lavender: 'Lavender',
      cucumber: 'Cucumber',
    },
    bottle: (name) => `Brote ${name} bottle`,
  },
};
