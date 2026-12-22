import type { Lang } from '@/lib/content/site';

/**
 * Maison Oblique · Calibre 33 — a fictional watch. Options, demo prices (in cents) and the
 * configuration code that travels in the link. Pure functions, unit-tested.
 */
export const CASES = ['steel', 'titanium', 'ceramic', 'rose'] as const;
export const DIALS = ['midnight', 'onyx', 'forest', 'silver'] as const;
export const STRAPS = ['cognac', 'black', 'rubber'] as const;
export type CaseId = (typeof CASES)[number];
export type DialId = (typeof DIALS)[number];
export type StrapId = (typeof STRAPS)[number];
export interface WatchConfig {
  case: CaseId;
  dial: DialId;
  strap: StrapId;
}

export const DEFAULT_WATCH: WatchConfig = { case: 'steel', dial: 'midnight', strap: 'cognac' };

/** Demo prices: a fictional brand's numbers, labelled as such wherever they appear. */
export const BASE_PRICE = 840_000;
export const CASE_PRICE: Record<CaseId, number> = { steel: 0, titanium: 120_000, ceramic: 260_000, rose: 1_480_000 };
export const STRAP_PRICE: Record<StrapId, number> = { cognac: 0, black: 0, rubber: 18_000 };

export function watchPrice(c: WatchConfig): number {
  return BASE_PRICE + CASE_PRICE[c.case] + STRAP_PRICE[c.strap];
}

const CODE: { case: Record<CaseId, string>; dial: Record<DialId, string>; strap: Record<StrapId, string> } = {
  case: { steel: 'ST', titanium: 'TI', ceramic: 'CE', rose: 'RG' },
  dial: { midnight: 'MN', onyx: 'OX', forest: 'FO', silver: 'SV' },
  strap: { cognac: 'CG', black: 'BK', rubber: 'RB' },
};

/** Reference shown to the visitor, e.g. "OB33-ST-MN-CG". */
export function watchReference(c: WatchConfig): string {
  return `OB33-${CODE.case[c.case]}-${CODE.dial[c.dial]}-${CODE.strap[c.strap]}`;
}

const pick = <T extends string>(list: readonly T[], v: string | null | undefined, fallback: T): T => (v && (list as readonly string[]).includes(v) ? (v as T) : fallback);

/** Reads a configuration from URL search params; unknown values fall back to the default. */
export function parseWatch(params: URLSearchParams): WatchConfig {
  return {
    case: pick(CASES, params.get('case'), DEFAULT_WATCH.case),
    dial: pick(DIALS, params.get('dial'), DEFAULT_WATCH.dial),
    strap: pick(STRAPS, params.get('strap'), DEFAULT_WATCH.strap),
  };
}

export function watchQuery(c: WatchConfig): string {
  return new URLSearchParams({ case: c.case, dial: c.dial, strap: c.strap }).toString();
}

/** Parts in the order they stack when the watch opens, from the crystal down to the case back, then the strap. */
export const PARTS = ['crystal', 'bezel', 'hands', 'dial', 'balance', 'movement', 'case', 'rotor', 'back', 'strap'] as const;
export type PartId = (typeof PARTS)[number];

export const SWATCH: { case: Record<CaseId, string>; dial: Record<DialId, string>; strap: Record<StrapId, string> } = {
  case: { steel: '#c9ccd1', titanium: '#8f959b', ceramic: '#16171a', rose: '#e0a98b' },
  dial: { midnight: '#1b3768', onyx: '#0f1013', forest: '#1f4a3a', silver: '#cdd1d6' },
  strap: { cognac: '#8a5330', black: '#1c1917', rubber: '#26282b' },
};

export const LUXURY_COPY: Record<
  Lang,
  {
    stage: string;
    stageHint: string;
    explode: string;
    assembled: string;
    exploded: string;
    explodedAt: (p: number) => string;
    toggleOpen: string;
    toggleClose: string;
    turnLeft: string;
    turnRight: string;
    reset: string;
    caseLabel: string;
    dialLabel: string;
    strapLabel: string;
    cases: Record<CaseId, string>;
    dials: Record<DialId, string>;
    straps: Record<StrapId, string>;
    parts: string;
    partsHint: string;
    partsHintStill: string;
    part: Record<PartId, { name: string; text: string }>;
    price: string;
    priceNote: string;
    reference: string;
    copy: string;
    copied: string;
    copyFailed: string;
    still: string;
    loading: string;
    describe: (c: WatchConfig, explode: number) => string;
  }
> = {
  es: {
    stage: 'Reloj Calibre 33 en 3D',
    stageHint: 'Arrastra para girarlo. Con el teclado, usa las flechas.',
    explode: 'Separar piezas',
    assembled: 'Ensamblado',
    exploded: 'Despiece completo',
    explodedAt: (p) => (p <= 0 ? 'Ensamblado' : p >= 100 ? 'Despiece completo' : `Separado al ${p} %`),
    toggleOpen: 'Ver el despiece',
    toggleClose: 'Ensamblar',
    turnLeft: 'Girar a la izquierda',
    turnRight: 'Girar a la derecha',
    reset: 'Vista inicial',
    caseLabel: 'Caja',
    dialLabel: 'Esfera',
    strapLabel: 'Correa',
    cases: { steel: 'Acero', titanium: 'Titanio', ceramic: 'Cerámica', rose: 'Oro rosa' },
    dials: { midnight: 'Azul noche', onyx: 'Ónix', forest: 'Verde bosque', silver: 'Plata' },
    straps: { cognac: 'Piel coñac', black: 'Piel negra', rubber: 'Caucho' },
    parts: 'Las piezas',
    partsHint: 'Elige una pieza para señalarla en el reloj.',
    partsHintStill: 'Elige una pieza para saber qué hace.',
    part: {
      crystal: { name: 'Cristal', text: 'Protege la esfera. En la relojería de gama alta suele ser zafiro sintético, muy resistente a los arañazos.' },
      bezel: { name: 'Bisel', text: 'El anillo que sujeta el cristal. Aquí es estriado y pulido, para que la luz recorra cada arista.' },
      hands: { name: 'Agujas', text: 'Horas, minutos y segundos. Las de horas y minutos son facetadas: cada cara refleja la luz de forma distinta.' },
      dial: { name: 'Esfera', text: 'La cara del reloj, con índices aplicados y un acabado de rayos de sol que cambia de tono al girarla.' },
      movement: { name: 'Movimiento', text: 'El motor mecánico: el barrilete guarda la energía y las ruedas la llevan, paso a paso, hasta el escape.' },
      balance: { name: 'Volante', text: 'Oscila cuatro veces por segundo con su espiral: es el ritmo que cuenta el tiempo.' },
      case: { name: 'Caja', text: 'Aloja y protege el movimiento. La corona da cuerda y pone el reloj en hora.' },
      back: { name: 'Fondo', text: 'Fondo con ventana de cristal y seis tornillos, para ver el movimiento trabajar.' },
      rotor: { name: 'Rotor', text: 'Masa oscilante: con el movimiento de la muñeca da cuerda sola al reloj.' },
      strap: { name: 'Correa', text: 'Intercambiable, en piel o caucho, sujeta a la caja por las asas.' },
    },
    price: 'Precio de demostración',
    priceNote: 'Marca y precios ficticios: no es una oferta ni se puede comprar.',
    reference: 'Referencia',
    copy: 'Copiar enlace',
    copied: 'Enlace copiado: abre esta configuración.',
    copyFailed: 'No se pudo copiar. El enlace de la barra de direcciones ya tiene la configuración.',
    still: 'Este equipo muestra imágenes fijas en lugar del 3D: la configuración cambia el precio y la referencia, no la imagen.',
    loading: 'Preparando el 3D…',
    describe: (c, e) =>
      `Reloj Calibre 33 ${e > 0.05 ? 'separado en sus piezas' : 'ensamblado'}: caja de ${LUXURY_COPY.es.cases[c.case].toLowerCase()}, esfera ${LUXURY_COPY.es.dials[c.dial].toLowerCase()} y correa de ${LUXURY_COPY.es.straps[c.strap].toLowerCase()}.`,
  },
  en: {
    stage: 'Calibre 33 watch in 3D',
    stageHint: 'Drag to turn it. With the keyboard, use the arrow keys.',
    explode: 'Separate the parts',
    assembled: 'Assembled',
    exploded: 'Fully exploded',
    explodedAt: (p) => (p <= 0 ? 'Assembled' : p >= 100 ? 'Fully exploded' : `${p}% apart`),
    toggleOpen: 'Show the exploded view',
    toggleClose: 'Assemble',
    turnLeft: 'Turn left',
    turnRight: 'Turn right',
    reset: 'Initial view',
    caseLabel: 'Case',
    dialLabel: 'Dial',
    strapLabel: 'Strap',
    cases: { steel: 'Steel', titanium: 'Titanium', ceramic: 'Ceramic', rose: 'Rose gold' },
    dials: { midnight: 'Midnight blue', onyx: 'Onyx', forest: 'Forest green', silver: 'Silver' },
    straps: { cognac: 'Cognac leather', black: 'Black leather', rubber: 'Rubber' },
    parts: 'The parts',
    partsHint: 'Pick a part to point it out on the watch.',
    partsHintStill: 'Pick a part to see what it does.',
    part: {
      crystal: { name: 'Crystal', text: 'It protects the dial. In fine watchmaking it is usually synthetic sapphire, which resists scratches very well.' },
      bezel: { name: 'Bezel', text: 'The ring that holds the crystal. Here it is fluted and polished, so light runs along every edge.' },
      hands: { name: 'Hands', text: 'Hours, minutes and seconds. The hour and minute hands are faceted: each face catches the light differently.' },
      dial: { name: 'Dial', text: 'The face of the watch, with applied indices and a sunray finish that changes tone as it turns.' },
      movement: { name: 'Movement', text: 'The mechanical engine: the barrel stores the energy and the wheels carry it, step by step, to the escapement.' },
      balance: { name: 'Balance', text: 'It swings four times a second with its hairspring: the rhythm that counts the time.' },
      case: { name: 'Case', text: 'It houses and protects the movement. The crown winds the watch and sets the time.' },
      back: { name: 'Case back', text: 'A case back with a crystal window and six screws, to watch the movement at work.' },
      rotor: { name: 'Rotor', text: 'An oscillating weight: the movement of the wrist winds the watch by itself.' },
      strap: { name: 'Strap', text: 'Interchangeable, in leather or rubber, held to the case by the lugs.' },
    },
    price: 'Demo price',
    priceNote: 'Fictional brand and prices: not an offer, and it cannot be bought.',
    reference: 'Reference',
    copy: 'Copy link',
    copied: 'Link copied: it opens this configuration.',
    copyFailed: 'Could not copy. The link in the address bar already holds the configuration.',
    still: 'This device shows still images instead of 3D: the configuration changes the price and the reference, not the picture.',
    loading: 'Getting the 3D ready…',
    describe: (c, e) =>
      `Calibre 33 watch ${e > 0.05 ? 'taken apart into its parts' : 'assembled'}: ${LUXURY_COPY.en.cases[c.case].toLowerCase()} case, ${LUXURY_COPY.en.dials[c.dial].toLowerCase()} dial and ${LUXURY_COPY.en.straps[c.strap].toLowerCase()} strap.`,
  },
};
