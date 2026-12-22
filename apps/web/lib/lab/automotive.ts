import type { Lang } from '@/lib/content/site';

/**
 * Boreal GT — a fictional electric coupé. Options, demo prices (in cents) and the configuration
 * code that travels in the link. Pure functions, unit-tested.
 */
export const PAINTS = ['pearl', 'graphite', 'fjord', 'copper', 'glacier'] as const;
export const WHEELS = ['aero', 'blade', 'forged'] as const;
export const CALIPERS = ['graphite', 'copper', 'ice'] as const;
export const ROOFS = ['glass', 'body'] as const;
export const VIEWS = ['front', 'side', 'rear', 'top'] as const;
export type PaintId = (typeof PAINTS)[number];
export type WheelId = (typeof WHEELS)[number];
export type CaliperId = (typeof CALIPERS)[number];
export type RoofId = (typeof ROOFS)[number];
export type ViewId = (typeof VIEWS)[number];

export interface CarConfig {
  paint: PaintId;
  wheels: WheelId;
  caliper: CaliperId;
  roof: RoofId;
}

export const DEFAULT_CAR: CarConfig = { paint: 'fjord', wheels: 'aero', caliper: 'graphite', roof: 'glass' };

/** Demo prices: a fictional brand's numbers, labelled as such wherever they appear. */
export const CAR_BASE_PRICE = 6_890_000;
export const PAINT_PRICE: Record<PaintId, number> = { pearl: 240_000, graphite: 0, fjord: 120_000, copper: 180_000, glacier: 120_000 };
export const WHEEL_PRICE: Record<WheelId, number> = { aero: 0, blade: 220_000, forged: 450_000 };
export const CALIPER_PRICE: Record<CaliperId, number> = { graphite: 0, copper: 90_000, ice: 90_000 };
export const ROOF_PRICE: Record<RoofId, number> = { glass: 0, body: 0 };

export function carPrice(c: CarConfig): number {
  return CAR_BASE_PRICE + PAINT_PRICE[c.paint] + WHEEL_PRICE[c.wheels] + CALIPER_PRICE[c.caliper] + ROOF_PRICE[c.roof];
}

const CODE = {
  paint: { pearl: 'PW', graphite: 'GR', fjord: 'FJ', copper: 'CU', glacier: 'GL' } satisfies Record<PaintId, string>,
  wheels: { aero: 'A21', blade: 'B21', forged: 'F22' } satisfies Record<WheelId, string>,
  caliper: { graphite: 'G', copper: 'C', ice: 'I' } satisfies Record<CaliperId, string>,
  roof: { glass: 'V', body: 'P' } satisfies Record<RoofId, string>,
};

/** Build code shown to the visitor, e.g. "BGT-FJ-A21-GV". */
export function carCode(c: CarConfig): string {
  return `BGT-${CODE.paint[c.paint]}-${CODE.wheels[c.wheels]}-${CODE.caliper[c.caliper]}${CODE.roof[c.roof]}`;
}

const pick = <T extends string>(list: readonly T[], v: string | null | undefined, fallback: T): T => (v && (list as readonly string[]).includes(v) ? (v as T) : fallback);

/** Reads a configuration from URL search params; unknown values fall back to the default. */
export function parseCar(params: URLSearchParams): CarConfig {
  return {
    paint: pick(PAINTS, params.get('paint'), DEFAULT_CAR.paint),
    wheels: pick(WHEELS, params.get('wheels'), DEFAULT_CAR.wheels),
    caliper: pick(CALIPERS, params.get('caliper'), DEFAULT_CAR.caliper),
    roof: pick(ROOFS, params.get('roof'), DEFAULT_CAR.roof),
  };
}

export function parseView(params: URLSearchParams): ViewId {
  return pick(VIEWS, params.get('view'), 'front');
}

export function carQuery(c: CarConfig): string {
  return new URLSearchParams({ paint: c.paint, wheels: c.wheels, caliper: c.caliper, roof: c.roof }).toString();
}

/** Swatches for the option buttons; the 3D paint is set in the scene. */
export const CAR_SWATCH = {
  paint: { pearl: '#ecebe6', graphite: '#3a3d42', fjord: '#1d3550', copper: '#8a4b2e', glacier: '#9fb7b4' } satisfies Record<PaintId, string>,
  wheels: { aero: '#b9bec5', blade: '#d7dade', forged: '#1b1c1f' } satisfies Record<WheelId, string>,
  caliper: { graphite: '#3b3e44', copper: '#c07a4c', ice: '#b8d3e6' } satisfies Record<CaliperId, string>,
  roof: { glass: '#101215', body: '#1d3550' } satisfies Record<RoofId, string>,
};

export const AUTOMOTIVE_COPY: Record<
  Lang,
  {
    stage: string;
    stageHint: string;
    still: string;
    loading: string;
    view: string;
    views: Record<ViewId, string>;
    turn: string;
    paint: string;
    paints: Record<PaintId, string>;
    paintNotes: Record<PaintId, string>;
    wheels: string;
    wheelNames: Record<WheelId, string>;
    caliper: string;
    calipers: Record<CaliperId, string>;
    roof: string;
    roofs: Record<RoofId, string>;
    price: string;
    priceNote: string;
    code: string;
    copy: string;
    copied: string;
    copyFailed: string;
    included: string;
    specs: string;
    specList: Array<[string, string]>;
    describe: (c: CarConfig, view: ViewId) => string;
  }
> = {
  es: {
    stage: 'Boreal GT en 3D',
    stageHint: 'Arrastra para rodearlo. Con el teclado, usa las flechas.',
    still: 'Este equipo muestra una imagen fija en lugar del 3D: la configuración cambia el precio y el código, no la imagen.',
    loading: 'Preparando el estudio…',
    view: 'Vista',
    views: { front: 'Tres cuartos', side: 'Perfil', rear: 'Trasera', top: 'Cenital' },
    turn: 'Girar',
    paint: 'Pintura',
    paints: { pearl: 'Blanco perla', graphite: 'Grafito', fjord: 'Azul fiordo', copper: 'Cobre', glacier: 'Verde glaciar' },
    paintNotes: {
      pearl: 'Perlado: cambia de tono con el ángulo de la luz.',
      graphite: 'Metalizado de serie.',
      fjord: 'Metalizado profundo con barniz brillante.',
      copper: 'Metalizado cálido de grano fino.',
      glacier: 'Metalizado frío, casi gris con poca luz.',
    },
    wheels: 'Llantas',
    wheelNames: { aero: 'Aero 21″', blade: 'Láminas 21″', forged: 'Forjadas 22″' },
    caliper: 'Pinzas de freno',
    calipers: { graphite: 'Grafito', copper: 'Cobre', ice: 'Hielo' },
    roof: 'Techo',
    roofs: { glass: 'Cristal', body: 'Color carrocería' },
    price: 'Precio de demostración',
    priceNote: 'Marca, vehículo y precios ficticios: no es una oferta ni se puede comprar.',
    code: 'Código',
    copy: 'Copiar enlace',
    copied: 'Enlace copiado: abre el Boreal con esta configuración.',
    copyFailed: 'No se pudo copiar. Copia la dirección de la barra del navegador.',
    included: 'Incluido',
    specs: 'Ficha de la demostración',
    specList: [
      ['Carrocería', 'Coupé de 4 plazas, 4,6 m'],
      ['Modelo 3D', 'Generado en el navegador, sin archivos descargados'],
      ['Datos técnicos', 'No se muestran: el vehículo no existe'],
    ],
    describe: (c, v) => `Boreal GT, vista ${AUTOMOTIVE_COPY.es.views[v].toLowerCase()}: pintura ${AUTOMOTIVE_COPY.es.paints[c.paint]}, llantas ${AUTOMOTIVE_COPY.es.wheelNames[c.wheels]}, pinzas ${AUTOMOTIVE_COPY.es.calipers[c.caliper].toLowerCase()}, techo ${AUTOMOTIVE_COPY.es.roofs[c.roof].toLowerCase()}.`,
  },
  en: {
    stage: 'Boreal GT in 3D',
    stageHint: 'Drag to walk around it. With the keyboard, use the arrow keys.',
    still: 'This device shows a still image instead of 3D: the configuration changes the price and the code, not the picture.',
    loading: 'Getting the studio ready…',
    view: 'View',
    views: { front: 'Three-quarter', side: 'Profile', rear: 'Rear', top: 'Top' },
    turn: 'Turn',
    paint: 'Paint',
    paints: { pearl: 'Pearl white', graphite: 'Graphite', fjord: 'Fjord blue', copper: 'Copper', glacier: 'Glacier green' },
    paintNotes: {
      pearl: 'Pearlescent: its tone shifts with the angle of the light.',
      graphite: 'Standard metallic.',
      fjord: 'Deep metallic under a gloss clear coat.',
      copper: 'Warm, fine-grained metallic.',
      glacier: 'Cool metallic, close to grey in low light.',
    },
    wheels: 'Wheels',
    wheelNames: { aero: 'Aero 21″', blade: 'Blade 21″', forged: 'Forged 22″' },
    caliper: 'Brake calipers',
    calipers: { graphite: 'Graphite', copper: 'Copper', ice: 'Ice' },
    roof: 'Roof',
    roofs: { glass: 'Glass', body: 'Body colour' },
    price: 'Demo price',
    priceNote: 'Fictional brand, vehicle and prices: not an offer and not for sale.',
    code: 'Build code',
    copy: 'Copy link',
    copied: 'Link copied: it opens the Boreal with this configuration.',
    copyFailed: 'Could not copy. Copy the address from the browser bar.',
    included: 'Included',
    specs: 'About this demo',
    specList: [
      ['Body', 'Four-seat coupé, 4.6 m'],
      ['3D model', 'Generated in the browser, no files downloaded'],
      ['Technical data', 'Not shown: the vehicle does not exist'],
    ],
    describe: (c, v) => `Boreal GT, ${AUTOMOTIVE_COPY.en.views[v].toLowerCase()} view: ${AUTOMOTIVE_COPY.en.paints[c.paint]} paint, ${AUTOMOTIVE_COPY.en.wheelNames[c.wheels]} wheels, ${AUTOMOTIVE_COPY.en.calipers[c.caliper].toLowerCase()} calipers, ${AUTOMOTIVE_COPY.en.roofs[c.roof].toLowerCase()} roof.`,
  },
};
