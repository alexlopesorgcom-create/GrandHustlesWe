import type { Lang } from '@/lib/content/site';

/**
 * Trazo, a fictional fashion studio for the Experience Lab. Garments, colours and prices are
 * invented; the page says so and sells nothing.
 */

export const LAYERS = ['outer', 'top', 'bottom', 'shoes'] as const;
export type LayerId = (typeof LAYERS)[number];

export const COLOURS = ['white', 'ecru', 'sand', 'camel', 'olive', 'rust', 'sky', 'navy', 'indigo', 'charcoal', 'black'] as const;
export type ColourId = (typeof COLOURS)[number];

export const COLOUR_HEX: Record<ColourId, string> = {
  white: '#f4f3ee',
  ecru: '#e6dcc8',
  sand: '#cbb592',
  camel: '#a9743f',
  olive: '#5f6741',
  rust: '#9b4a2c',
  sky: '#9fb6cb',
  navy: '#1f2a44',
  indigo: '#34476f',
  charcoal: '#3b3b3e',
  black: '#151515',
};

/** Colours that carry a look. Everything else is a neutral and goes with anything. */
export const ACCENTS: readonly ColourId[] = ['olive', 'rust', 'sky'];

/** The first garment of each layer is the default, so the page's first paint shows it. */
export const GARMENTS = {
  outer: ['trench', 'blazer', 'overshirt', 'none'],
  top: ['knit', 'shirt', 'tee'],
  bottom: ['trousers', 'jeans', 'skirt'],
  shoes: ['loafer', 'sneaker', 'boot'],
} as const;
export type GarmentId = (typeof GARMENTS)[LayerId][number];

export interface GarmentSpec {
  layer: LayerId;
  /** Demo price in cents; whole dollars. */
  price: number;
  /** The colours it is made in; the first is its default. Empty for "no outer layer". */
  colours: ColourId[];
  /** One letter for the look's code. */
  code: string;
}

export const GARMENT: Record<GarmentId, GarmentSpec> = {
  trench: { layer: 'outer', price: 34000, colours: ['camel', 'sand', 'olive', 'navy', 'black'], code: 'T' },
  blazer: { layer: 'outer', price: 26000, colours: ['charcoal', 'navy', 'camel', 'ecru', 'black'], code: 'B' },
  overshirt: { layer: 'outer', price: 14000, colours: ['olive', 'rust', 'camel', 'indigo', 'charcoal'], code: 'O' },
  none: { layer: 'outer', price: 0, colours: [], code: 'N' },
  knit: { layer: 'top', price: 12000, colours: ['ecru', 'camel', 'charcoal', 'navy', 'olive', 'rust'], code: 'K' },
  shirt: { layer: 'top', price: 8500, colours: ['white', 'sky', 'ecru', 'navy', 'black'], code: 'S' },
  tee: { layer: 'top', price: 4500, colours: ['white', 'ecru', 'black', 'navy', 'sky', 'olive'], code: 'E' },
  trousers: { layer: 'bottom', price: 11000, colours: ['charcoal', 'sand', 'black', 'navy', 'olive', 'ecru'], code: 'P' },
  jeans: { layer: 'bottom', price: 9500, colours: ['indigo', 'black', 'ecru'], code: 'J' },
  skirt: { layer: 'bottom', price: 10500, colours: ['black', 'camel', 'olive', 'rust', 'navy', 'sand'], code: 'F' },
  loafer: { layer: 'shoes', price: 16000, colours: ['black', 'camel'], code: 'L' },
  sneaker: { layer: 'shoes', price: 11000, colours: ['white', 'black', 'ecru'], code: 'Z' },
  boot: { layer: 'shoes', price: 19000, colours: ['black', 'camel', 'sand'], code: 'C' },
};

const COLOUR_CODE: Record<ColourId, string> = { white: 'WH', ecru: 'EC', sand: 'SA', camel: 'CA', olive: 'OL', rust: 'RU', sky: 'SK', navy: 'NV', indigo: 'IN', charcoal: 'CH', black: 'BK' };

export interface Piece {
  garment: GarmentId;
  /** Null only for "no outer layer". */
  colour: ColourId | null;
}
export type Look = Record<LayerId, Piece>;

export const DEFAULT_LOOK: Look = {
  outer: { garment: 'trench', colour: 'camel' },
  top: { garment: 'knit', colour: 'ecru' },
  bottom: { garment: 'trousers', colour: 'charcoal' },
  shoes: { garment: 'loafer', colour: 'black' },
};

/** A garment in the colour the look already has, when it is made in it; otherwise its own default. */
export function pieceWith(garment: GarmentId, colour: ColourId | null): Piece {
  const colours = GARMENT[garment].colours;
  if (!colours.length) return { garment, colour: null };
  return { garment, colour: colour && colours.includes(colour) ? colour : colours[0]! };
}

export const lookPrice = (look: Look) => LAYERS.reduce((sum, l) => sum + GARMENT[look[l].garment].price, 0);

/** "TRZ-TCA-KEC-PCH-LBK": a letter for each garment and two for its colour. */
export function lookCode(look: Look): string {
  return `TRZ-${LAYERS.map((l) => GARMENT[look[l].garment].code + (look[l].colour ? COLOUR_CODE[look[l].colour] : '00')).join('-')}`;
}

/** The accent colours a look uses, in the order of the layers. */
export function accentsOf(look: Look): ColourId[] {
  const out: ColourId[] = [];
  for (const l of LAYERS) {
    const c = look[l].colour;
    if (c && ACCENTS.includes(c) && !out.includes(c)) out.push(c);
  }
  return out;
}

/** The studio's rule: one accent colour at most; the rest are neutrals. */
export const isCompatible = (look: Look) => accentsOf(look).length <= 1;

const sameLook = (a: Look, b: Look) => LAYERS.every((l) => a[l].garment === b[l].garment && a[l].colour === b[l].colour);

/**
 * A random look that keeps the rule, uses at least two colours and is not the current one.
 * `random` returns numbers in [0, 1), so tests can pass a seeded one.
 */
export function randomLook(random: () => number, current?: Look): Look {
  const pick = <T,>(list: readonly T[]) => list[Math.floor(random() * list.length) % list.length]!;
  for (let attempt = 0; attempt < 400; attempt++) {
    const look = {} as Look;
    for (const l of LAYERS) {
      // "No outer layer" comes up less often than a coat.
      const garments = GARMENTS[l] as readonly GarmentId[];
      const garment = l === 'outer' && random() < 0.75 ? pick(garments.filter((g) => g !== 'none')) : pick(garments);
      const colours = GARMENT[garment].colours;
      look[l] = { garment, colour: colours.length ? pick(colours) : null };
    }
    const distinct = new Set(LAYERS.map((l) => look[l].colour).filter(Boolean));
    if (isCompatible(look) && distinct.size >= 2 && !(current && sameLook(look, current))) return look;
  }
  return DEFAULT_LOOK;
}

/** Reads a look from a link; anything unknown falls back to the default piece. */
export function parseLook(params: URLSearchParams): Look {
  const look = { ...DEFAULT_LOOK };
  for (const l of LAYERS) {
    const [g, c] = (params.get(l) ?? '').split('.');
    if (!g || !(GARMENTS[l] as readonly string[]).includes(g)) continue;
    const garment = g as GarmentId;
    look[l] = pieceWith(garment, (COLOURS as readonly string[]).includes(c ?? '') ? (c as ColourId) : null);
  }
  return look;
}

export function lookQuery(look: Look): Record<LayerId, string> {
  const out = {} as Record<LayerId, string>;
  for (const l of LAYERS) out[l] = look[l].colour ? `${look[l].garment}.${look[l].colour}` : look[l].garment;
  return out;
}

/** Tones of a garment colour for its drawing: seams, stitches, the inside, buttons. */
export function garmentTones(hex: string) {
  const n = parseInt(hex.slice(1), 16);
  const rgb = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  const lum = (0.2126 * rgb[0]! + 0.7152 * rgb[1]! + 0.0722 * rgb[2]!) / 255;
  const mix = (to: number, k: number) => `#${rgb.map((v) => Math.round(v + (to - v) * k).toString(16).padStart(2, '0')).join('')}`;
  const dark = lum < 0.25;
  return {
    fill: hex,
    line: dark ? mix(0, 0.55) : mix(0, 0.42),
    inside: mix(0, dark ? 0.35 : 0.22),
    stitch: dark ? mix(255, 0.32) : mix(0, 0.3),
    button: dark ? mix(255, 0.18) : mix(0, 0.5),
  };
}

/* Copy */

type Copy = {
  layers: Record<LayerId, string>;
  short: Record<LayerId, string>;
  edit: string;
  noColour: string;
  look: string;
  random: string;
  garments: Record<GarmentId, string>;
  colours: Record<ColourId, string>;
  colour: string;
  board: string;
  boardHint: string;
  swipeHint: string;
  previous: (layer: string) => string;
  next: (layer: string) => string;
  total: string;
  priceNote: string;
  code: string;
  randomDone: (summary: string) => string;
  copy: string;
  copied: string;
  copyFailed: string;
  advice: (a: string, b: string) => string;
  compatible: string;
  /** "gabardina camel" / "camel trench coat". */
  piece: (garment: GarmentId, colour: ColourId) => string;
  summary: (look: Look) => string;
};

const lowerFirst = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);

export const FASHION_COPY: Record<Lang, Copy> = {
  es: {
    layers: { outer: 'Capa exterior', top: 'Arriba', bottom: 'Abajo', shoes: 'Calzado' },
    short: { outer: 'Capa', top: 'Arriba', bottom: 'Abajo', shoes: 'Calzado' },
    edit: 'Prenda que editas',
    noColour: 'Sin capa exterior. Pasa a otra prenda con las flechas para darle color.',
    look: 'El look',
    random: 'Look al azar',
    garments: {
      trench: 'Gabardina',
      blazer: 'Americana',
      overshirt: 'Sobrecamisa',
      none: 'Sin capa',
      knit: 'Jersey de punto',
      shirt: 'Camisa',
      tee: 'Camiseta',
      trousers: 'Pantalón de pinzas',
      jeans: 'Vaquero recto',
      skirt: 'Falda midi',
      loafer: 'Mocasín',
      sneaker: 'Zapatilla',
      boot: 'Botín chelsea',
    },
    colours: { white: 'Blanco', ecru: 'Crudo', sand: 'Arena', camel: 'Camel', olive: 'Oliva', rust: 'Óxido', sky: 'Celeste', navy: 'Marino', indigo: 'Índigo', charcoal: 'Carbón', black: 'Negro' },
    colour: 'Color',
    board: 'El look en la mesa de patronaje',
    boardHint: 'Cambia cada prenda con las flechas o arrastrándola. Haz clic en una para elegir su color.',
    swipeHint: 'Desliza cada prenda para cambiarla. Tócala para elegir su color.',
    previous: (layer) => `${layer}: prenda anterior`,
    next: (layer) => `${layer}: prenda siguiente`,
    total: 'Total del look',
    priceNote: 'Marca, prendas y precios ficticios: no se vende nada.',
    code: 'Código',
    randomDone: (summary) => `Look al azar: ${summary}.`,
    copy: 'Copiar enlace',
    copied: 'Enlace copiado: abre este mismo look.',
    copyFailed: 'No se pudo copiar. Copia la dirección de la barra del navegador.',
    advice: (a, b) => `Consejo del estudio: ${a.toLowerCase()} y ${b.toLowerCase()} compiten. Deja un solo color de acento y el resto en neutros.`,
    compatible: 'Colores compatibles: un acento como mucho y el resto neutros.',
    piece: (garment, colour) => `${lowerFirst(FASHION_COPY.es.garments[garment])} ${FASHION_COPY.es.colours[colour].toLowerCase()}`,
    summary: (look) => {
      const t = FASHION_COPY.es;
      const parts = LAYERS.filter((l) => look[l].garment !== 'none').map((l) => t.piece(look[l].garment, look[l].colour!));
      return parts.length > 1 ? `${parts.slice(0, -1).join(', ')} y ${parts.at(-1)}` : parts.join('');
    },
  },
  en: {
    layers: { outer: 'Outer layer', top: 'Top', bottom: 'Bottom', shoes: 'Shoes' },
    short: { outer: 'Outer', top: 'Top', bottom: 'Bottom', shoes: 'Shoes' },
    edit: 'Piece you are editing',
    noColour: 'No outer layer. Move to another piece with the arrows to give it a colour.',
    look: 'The look',
    random: 'Random look',
    garments: {
      trench: 'Trench coat',
      blazer: 'Blazer',
      overshirt: 'Overshirt',
      none: 'No outer layer',
      knit: 'Knit sweater',
      shirt: 'Shirt',
      tee: 'T-shirt',
      trousers: 'Pleated trousers',
      jeans: 'Straight jeans',
      skirt: 'Midi skirt',
      loafer: 'Loafers',
      sneaker: 'Sneakers',
      boot: 'Chelsea boots',
    },
    colours: { white: 'White', ecru: 'Ecru', sand: 'Sand', camel: 'Camel', olive: 'Olive', rust: 'Rust', sky: 'Sky', navy: 'Navy', indigo: 'Indigo', charcoal: 'Charcoal', black: 'Black' },
    colour: 'Colour',
    board: 'The look on the pattern table',
    boardHint: 'Change each piece with the arrows or by dragging it. Click one to choose its colour.',
    swipeHint: 'Swipe a piece to change it. Tap it to choose its colour.',
    previous: (layer) => `${layer}: previous piece`,
    next: (layer) => `${layer}: next piece`,
    total: 'Look total',
    priceNote: 'Fictional brand, garments and prices: nothing is sold.',
    code: 'Code',
    randomDone: (summary) => `Random look: ${summary}.`,
    copy: 'Copy link',
    copied: 'Link copied: it opens this same look.',
    copyFailed: 'Could not copy. Copy the address from the browser bar.',
    advice: (a, b) => `Studio tip: ${a.toLowerCase()} and ${b.toLowerCase()} compete. Keep one accent colour and the rest neutral.`,
    compatible: 'Compatible colours: one accent at most, the rest neutral.',
    piece: (garment, colour) => `${FASHION_COPY.en.colours[colour].toLowerCase()} ${lowerFirst(FASHION_COPY.en.garments[garment])}`,
    summary: (look) => {
      const t = FASHION_COPY.en;
      const parts = LAYERS.filter((l) => look[l].garment !== 'none').map((l) => t.piece(look[l].garment, look[l].colour!));
      return parts.length > 1 ? `${parts.slice(0, -1).join(', ')} and ${parts.at(-1)}` : parts.join('');
    },
  },
};
