import type { Lang } from '@/lib/content/site';

/**
 * Brote — fictional botanical tonics. The recipe (base, botanicals, sweetness, fizz), the colour of
 * the drink mixed in OKLab from its ingredients, demo prices by the case (in cents) and the link that
 * carries the order. Pure functions, unit-tested.
 */
export const BASES = ['spring', 'greentea', 'hibiscus', 'yerba'] as const;
export const BOTANICALS = ['lime', 'cucumber', 'ginger', 'rosemary', 'grapefruit', 'lavender'] as const;
export const SWEETNESS = [0, 1, 2] as const;
export const FIZZ = [0, 1, 2] as const;
export const CASE_SIZES = [12, 24] as const;
export type BaseId = (typeof BASES)[number];
export type BotanicalId = (typeof BOTANICALS)[number];
export type Level = (typeof SWEETNESS)[number];
export type CaseSize = (typeof CASE_SIZES)[number];

export const MAX_BOTANICALS = 3;
export const LABEL_MAX = 18;
export const MAX_CASES = 20;

export interface TonicConfig {
  base: BaseId;
  /** Unique, in the order of BOTANICALS, at most MAX_BOTANICALS. */
  botanicals: BotanicalId[];
  sweet: Level;
  fizz: Level;
  /** Text printed on the bottle; empty prints the house name. */
  label: string;
  size: CaseSize;
  cases: number;
}

export const DEFAULT_TONIC: TonicConfig = { base: 'hibiscus', botanicals: ['lime', 'ginger'], sweet: 1, fizz: 2, label: '', size: 12, cases: 2 };

/* Colour: each ingredient has a colour and a weight; the drink is their mean in OKLab. */

type Vec3 = [number, number, number];

/** Weight: a clear base lets the botanicals' colour through, a dark one covers it. */
export const BASE_COLOR: Record<BaseId, { hex: string; opacity: number; weight: number }> = {
  spring: { hex: '#d6ecef', opacity: 0.16, weight: 0.5 },
  greentea: { hex: '#cdb95a', opacity: 0.62, weight: 1 },
  hibiscus: { hex: '#a3173c', opacity: 0.86, weight: 1.2 },
  yerba: { hex: '#a8782e', opacity: 0.74, weight: 1 },
};
export const BOTANICAL_TINT: Record<BotanicalId, { hex: string; weight: number }> = {
  lime: { hex: '#b8d64a', weight: 0.2 },
  cucumber: { hex: '#bfe0a0', weight: 0.14 },
  ginger: { hex: '#e9c466', weight: 0.16 },
  rosemary: { hex: '#6e8d58', weight: 0.08 },
  grapefruit: { hex: '#ef8c78', weight: 0.22 },
  lavender: { hex: '#9a84cc', weight: 0.18 },
};

const toLinear = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const toGamma = (c: number) => (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055);

export function hexToRgb(hex: string): Vec3 {
  const n = parseInt(hex.slice(1), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

export function rgbToHex([r, g, b]: Vec3): string {
  const c = (v: number) =>
    Math.round(Math.min(1, Math.max(0, v)) * 255)
      .toString(16)
      .padStart(2, '0');
  return `#${c(r)}${c(g)}${c(b)}`;
}

/** sRGB (0-1) to OKLab (Björn Ottosson's matrices). */
export function rgbToOklab(rgb: Vec3): Vec3 {
  const [r, g, b] = rgb.map(toLinear) as Vec3;
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
}

export function oklabToRgb([L, a, b]: Vec3): Vec3 {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    toGamma(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s),
    toGamma(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s),
    toGamma(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s),
  ];
}

/** Weighted mean of colours in OKLab: how pigments in water read to the eye, without grey midpoints. */
/**
 * Weighted mix in OKLab. Averaging opposite hues drifts towards grey, which reads as a muddy drink;
 * `keepChroma` (0 to 1) gives back that share of the parts' average colourfulness, keeping the
 * mixed hue.
 */
export function mixOklab(parts: Array<{ hex: string; weight: number }>, keepChroma = 0): string {
  let w = 0;
  let chroma = 0;
  const acc: Vec3 = [0, 0, 0];
  for (const p of parts) {
    const lab = rgbToOklab(hexToRgb(p.hex));
    for (let i = 0; i < 3; i++) acc[i]! += lab[i]! * p.weight;
    chroma += Math.hypot(lab[1]!, lab[2]!) * p.weight;
    w += p.weight;
  }
  if (w <= 0) return '#000000';
  const [L, a, b] = acc.map((v) => v / w) as Vec3;
  const mixed = Math.hypot(a, b);
  const target = chroma / w;
  const k = keepChroma > 0 && mixed > 1e-4 && target > mixed ? Math.min(3, 1 + keepChroma * (target / mixed - 1)) : 1;
  return rgbToHex(oklabToRgb([L, a * k, b * k]));
}

/** Lightness and chroma shifts in OKLab, for the deeper and lighter tones of the same drink. */
export function shade(hex: string, dL: number, chroma = 1): string {
  const [L, a, b] = rgbToOklab(hexToRgb(hex));
  return rgbToHex(oklabToRgb([Math.min(1, Math.max(0, L + dL)), a * chroma, b * chroma]));
}

export interface TonicColour {
  /** The drink itself. */
  hex: string;
  /** Near the bottom of the glass, where the light crosses more liquid. */
  deep: string;
  /** The surface seen from above. */
  light: string;
  opacity: number;
}

export function tonicColour(c: Pick<TonicConfig, 'base' | 'botanicals' | 'sweet'>): TonicColour {
  const base = BASE_COLOR[c.base];
  const hex = mixOklab([{ hex: base.hex, weight: base.weight }, ...c.botanicals.map((b) => BOTANICAL_TINT[b])], 0.75);
  // Sugar gives the drink body: a touch more colour and less transparency.
  const body = shade(hex, -0.015 * c.sweet, 1 + 0.07 * c.sweet);
  // A clear base stays clear: what goes in tints it less than it would a dark one.
  const opacity = Math.min(0.94, base.opacity + Math.min(1, base.weight) * ((0.04 * c.botanicals.length + 0.03 * c.sweet) * (1 - base.opacity)));
  return { hex: body, deep: shade(body, -0.14, 1.08), light: shade(body, 0.12, 0.85), opacity: Math.round(opacity * 1000) / 1000 };
}

/* Demo prices, per bottle and by the case. */

export const BOTTLE_PRICE: Record<BaseId, number> = { spring: 380, greentea: 420, hibiscus: 440, yerba: 420 };
export const BOTANICAL_PRICE = 40;
/** A case of 24 costs 8% less per bottle. */
export const LARGE_CASE_DISCOUNT = 0.08;

export function bottlePrice(c: Pick<TonicConfig, 'base' | 'botanicals'>): number {
  return BOTTLE_PRICE[c.base] + BOTANICAL_PRICE * c.botanicals.length;
}

export function casePrice(c: Pick<TonicConfig, 'base' | 'botanicals' | 'size'>): number {
  const each = bottlePrice(c);
  return c.size === 24 ? Math.round(each * 24 * (1 - LARGE_CASE_DISCOUNT)) : each * 12;
}

export function orderTotal(c: TonicConfig): number {
  return casePrice(c) * c.cases;
}

const CODE = {
  base: { spring: 'AM', greentea: 'TV', hibiscus: 'JM', yerba: 'YM' } satisfies Record<BaseId, string>,
  botanical: { lime: 'LI', cucumber: 'PE', ginger: 'JE', rosemary: 'RO', grapefruit: 'TO', lavender: 'LA' } satisfies Record<BotanicalId, string>,
};

/** Recipe code printed on the bottle and the ticket, e.g. "BR-JM-LIJE-D1G2". */
export function tonicCode(c: Pick<TonicConfig, 'base' | 'botanicals' | 'sweet' | 'fizz'>): string {
  const bots = c.botanicals.map((b) => CODE.botanical[b]).join('') || 'SOLO';
  return `BR-${CODE.base[c.base]}-${bots}-D${c.sweet}G${c.fizz}`;
}

/** Letters, digits, spaces and a little punctuation; no markup, at most LABEL_MAX characters. */
export function sanitizeLabel(text: string): string {
  const clean = text
    .normalize('NFC')
    .replace(/[^\p{L}\p{M}\p{N} .,'&!?·-]/gu, '')
    .replace(/\s+/g, ' ')
    .trimStart();
  return Array.from(clean).slice(0, LABEL_MAX).join('');
}

/** Toggles a botanical, keeping the canonical order and the limit. */
export function toggleBotanical(list: BotanicalId[], id: BotanicalId): BotanicalId[] {
  if (list.includes(id)) return list.filter((b) => b !== id);
  if (list.length >= MAX_BOTANICALS) return list;
  return BOTANICALS.filter((b) => b === id || list.includes(b));
}

const pick = <T extends string>(list: readonly T[], v: string | null | undefined, fallback: T): T => (v && (list as readonly string[]).includes(v) ? (v as T) : fallback);
const level = (v: string | null, fallback: Level): Level => (v === '0' || v === '1' || v === '2' ? (Number(v) as Level) : fallback);

/** Reads an order from URL search params; unknown values fall back to the default. */
export function parseTonic(params: URLSearchParams): TonicConfig {
  const bot = params.get('bot');
  let botanicals = DEFAULT_TONIC.botanicals;
  if (bot === 'none') botanicals = [];
  else if (bot) {
    const asked = new Set(bot.split('.'));
    const valid = BOTANICALS.filter((b) => asked.has(b));
    if (valid.length) botanicals = valid.slice(0, MAX_BOTANICALS);
  }
  const cases = Number(params.get('cases'));
  return {
    base: pick(BASES, params.get('base'), DEFAULT_TONIC.base),
    botanicals,
    sweet: level(params.get('sweet'), DEFAULT_TONIC.sweet),
    fizz: level(params.get('fizz'), DEFAULT_TONIC.fizz),
    label: sanitizeLabel(params.get('label') ?? '').trim(),
    size: params.get('size') === '24' ? 24 : params.get('size') === '12' ? 12 : DEFAULT_TONIC.size,
    cases: Number.isInteger(cases) && cases >= 1 && cases <= MAX_CASES ? cases : DEFAULT_TONIC.cases,
  };
}

export function tonicQuery(c: TonicConfig): string {
  const q = new URLSearchParams({ base: c.base, bot: c.botanicals.join('.') || 'none', sweet: String(c.sweet), fizz: String(c.fizz) });
  const label = c.label.trim();
  if (label) q.set('label', label);
  q.set('size', String(c.size));
  q.set('cases', String(c.cases));
  return q.toString();
}

type Copy = {
  stage: string;
  stageHint: string;
  base: string;
  bases: Record<BaseId, string>;
  baseNotes: Record<BaseId, string>;
  botanicals: string;
  botanicalNames: Record<BotanicalId, string>;
  botanicalHint: string;
  botanicalFull: string;
  count: (n: number) => string;
  sweet: string;
  sweets: [string, string, string];
  fizz: string;
  fizzes: [string, string, string];
  label: string;
  labelHint: string;
  labelPlaceholder: string;
  houseLabel: string;
  bottleLine: string;
  order: string;
  size: string;
  sizes: Record<CaseSize, string>;
  cases: string;
  fewer: string;
  more: string;
  perBottle: string;
  perCase: string;
  total: string;
  priceNote: string;
  prepare: string;
  prepared: (bottles: number) => string;
  ticket: string;
  ticketNote: string;
  code: string;
  copy: string;
  copied: string;
  copyFailed: string;
  describe: (c: TonicConfig) => string;
  list: (items: string[]) => string;
};

const listEs = (items: string[]) => (items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} y ${items[items.length - 1]}`);
const listEn = (items: string[]) => (items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`);

export const BEVERAGE_COPY: Record<Lang, Copy> = {
  es: {
    stage: 'El tónico en el vaso y en su botella',
    stageHint: 'Cada cambio se ve en el vaso: el color se mezcla, el nivel sube con cada botánico y las burbujas siguen al gas.',
    base: 'Base',
    bases: { spring: 'Agua mineral', greentea: 'Té verde frío', hibiscus: 'Flor de jamaica', yerba: 'Yerba mate' },
    baseNotes: {
      spring: 'Ligera y casi transparente: los botánicos ponen el color.',
      greentea: 'Vegetal y suave, de un dorado pálido.',
      hibiscus: 'Ácida y profunda, de color rubí.',
      yerba: 'Tostada y con cuerpo.',
    },
    botanicals: 'Botánicos',
    botanicalNames: { lime: 'Lima', cucumber: 'Pepino', ginger: 'Jengibre', rosemary: 'Romero', grapefruit: 'Toronja', lavender: 'Lavanda' },
    botanicalHint: 'Hasta tres. Cada uno añade su color a la mezcla.',
    botanicalFull: 'Ya hay tres: quita uno para cambiarlo por otro.',
    count: (n) => `${n} de 3`,
    sweet: 'Dulzor',
    sweets: ['Sin azúcar', 'Ligero', 'Medio'],
    fizz: 'Gas',
    fizzes: ['Sin gas', 'Suave', 'Intenso'],
    label: 'Nombre en la etiqueta',
    labelHint: 'Se imprime en la botella. Hasta 18 caracteres.',
    labelPlaceholder: 'Ej.: Edición verano',
    houseLabel: 'Receta de la casa',
    bottleLine: 'Tónico botánico · 330 ml',
    order: 'Pedido por cajas',
    size: 'Caja',
    sizes: { 12: '12 botellas', 24: '24 botellas, −8 %' },
    cases: 'Cajas',
    fewer: 'Una caja menos',
    more: 'Una caja más',
    perBottle: 'por botella',
    perCase: 'por caja',
    total: 'Total de demostración',
    priceNote: 'Marca, bebidas y precios ficticios: no se vende ni se envía nada.',
    prepare: 'Preparar pedido',
    prepared: (n) => `Pedido de demostración preparado: ${n} botellas. No se ha enviado ni cobrado.`,
    ticket: 'Pedido de demostración',
    ticketNote: 'Así lo recibiría la marca. En esta demostración no sale de tu navegador.',
    code: 'Receta',
    copy: 'Copiar enlace',
    copied: 'Enlace copiado: abre el pedido tal como está.',
    copyFailed: 'No se pudo copiar. Copia la dirección de la barra del navegador.',
    list: listEs,
    describe: (c) => {
      const t = BEVERAGE_COPY.es;
      const bots = c.botanicals.map((b) => t.botanicalNames[b].toLowerCase());
      const sweet = ['sin azúcar', 'ligeramente dulce', 'de dulzor medio'][c.sweet];
      const fizz = ['sin gas', 'con gas suave', 'con gas intenso'][c.fizz];
      return `Vaso de tónico de ${t.bases[c.base].toLowerCase()}${bots.length ? ` con ${listEs(bots)}` : ''}, ${sweet} y ${fizz}. Al lado, la botella con su etiqueta.`;
    },
  },
  en: {
    stage: 'The tonic in the glass and in its bottle',
    stageHint: 'Every change shows in the glass: the colour mixes, the level rises with each botanical and the bubbles follow the fizz.',
    base: 'Base',
    bases: { spring: 'Mineral water', greentea: 'Cold green tea', hibiscus: 'Hibiscus', yerba: 'Yerba mate' },
    baseNotes: {
      spring: 'Light and almost clear: the botanicals bring the colour.',
      greentea: 'Green and gentle, a pale gold.',
      hibiscus: 'Tart and deep, ruby red.',
      yerba: 'Toasty, with body.',
    },
    botanicals: 'Botanicals',
    botanicalNames: { lime: 'Lime', cucumber: 'Cucumber', ginger: 'Ginger', rosemary: 'Rosemary', grapefruit: 'Grapefruit', lavender: 'Lavender' },
    botanicalHint: 'Up to three. Each adds its colour to the mix.',
    botanicalFull: 'Three already: remove one to swap it for another.',
    count: (n) => `${n} of 3`,
    sweet: 'Sweetness',
    sweets: ['No sugar', 'Light', 'Medium'],
    fizz: 'Fizz',
    fizzes: ['Still', 'Soft', 'Lively'],
    label: 'Name on the label',
    labelHint: 'Printed on the bottle. Up to 18 characters.',
    labelPlaceholder: 'E.g. Summer edition',
    houseLabel: 'House recipe',
    bottleLine: 'Botanical tonic · 330 ml',
    order: 'Order by the case',
    size: 'Case',
    sizes: { 12: '12 bottles', 24: '24 bottles, −8%' },
    cases: 'Cases',
    fewer: 'One case fewer',
    more: 'One case more',
    perBottle: 'per bottle',
    perCase: 'per case',
    total: 'Demo total',
    priceNote: 'Fictional brand, drinks and prices: nothing is sold or shipped.',
    prepare: 'Prepare order',
    prepared: (n) => `Demo order prepared: ${n} bottles. Nothing was sent or charged.`,
    ticket: 'Demo order',
    ticketNote: 'This is how the brand would receive it. In this demo it never leaves your browser.',
    code: 'Recipe',
    copy: 'Copy link',
    copied: 'Link copied: it opens the order as it is.',
    copyFailed: 'Could not copy. Copy the address from the browser bar.',
    list: listEn,
    describe: (c) => {
      const t = BEVERAGE_COPY.en;
      const bots = c.botanicals.map((b) => t.botanicalNames[b].toLowerCase());
      const sweet = ['unsweetened', 'lightly sweet', 'medium sweet'][c.sweet];
      const fizz = ['still', 'gently sparkling', 'very sparkling'][c.fizz];
      return `A glass of ${t.bases[c.base].toLowerCase()} tonic${bots.length ? ` with ${listEn(bots)}` : ''}, ${sweet} and ${fizz}. Beside it, the bottle with its label.`;
    },
  },
};
