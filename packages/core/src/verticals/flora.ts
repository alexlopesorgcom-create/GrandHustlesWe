import { z } from 'zod';

/**
 * ATELIER FLORA — domain model shared by the storefront (browser) and the server.
 * The same quote function runs on both sides: the browser for instant feedback, the server
 * as the source of truth when the order is created (client prices are never trusted).
 */
export const FLORA_SPECIES = [
  'rose', 'peony', 'tulip', 'ranunculus', 'calla', 'lisianthus', 'hydrangea',
  'gerbera', 'orchid', 'lavender', 'eucalyptus', 'fern', 'gypsophila',
] as const;
export type FloraSpecies = (typeof FLORA_SPECIES)[number];
export type FloraRole = 'focal' | 'secondary' | 'filler' | 'greenery';
export type FloraKind = 'stem' | 'wrap' | 'ribbon' | 'card';

export interface FloraPalette {
  petal: string;
  shade: string;
  center: string;
}

export interface FloraStemAttributes {
  species: FloraSpecies;
  role: FloraRole;
  palette: FloraPalette;
  /** Relative head size (1 = standard rose head). */
  scale: number;
  family: string;
  colorName: string;
}

export interface FloraWrapAttributes {
  color: string;
  edge: string;
  texture: 'linen' | 'tissue' | 'kraft' | 'cellophane' | 'silk';
  colorName: string;
}

export interface FloraRibbonAttributes {
  color: string;
  texture: 'satin' | 'velvet' | 'silk' | 'jute';
  colorName: string;
}

export interface FloraCatalogItem {
  id: string;
  name: string;
  kind: FloraKind;
  priceCents: number;
  stock: number;
  trackInventory: boolean;
  description: string;
  /** Merchant photo (uploaded in Control); the bouquet itself is always drawn procedurally. */
  imageUrl?: string | null;
  attributes: FloraStemAttributes | FloraWrapAttributes | FloraRibbonAttributes | Record<string, unknown>;
}

export const FLORA_LIMITS = { minStems: 3, maxStems: 60, maxLines: 30 } as const;

const hex = z.string().regex(/^#[0-9a-f]{6}$/i, 'Color no válido');
/** Attributes a stem needs to be drawn in the bouquet; checked when a merchant creates one. */
export const floraStemAttributesSchema = z.object({
  species: z.enum(FLORA_SPECIES),
  role: z.enum(['focal', 'secondary', 'filler', 'greenery']),
  palette: z.object({ petal: hex, shade: hex, center: hex }),
  scale: z.number().min(0.5).max(1.8),
  family: z.string().trim().min(1).max(40),
  colorName: z.string().trim().min(1).max(40),
});
export const floraWrapAttributesSchema = z.object({
  color: hex,
  edge: hex,
  texture: z.enum(['linen', 'tissue', 'kraft', 'cellophane', 'silk']),
  colorName: z.string().trim().min(1).max(40),
});
export const floraRibbonAttributesSchema = z.object({
  color: hex,
  texture: z.enum(['satin', 'velvet', 'silk', 'jute']),
  colorName: z.string().trim().min(1).max(40),
});
/** Natural defaults per species (role and head size) for the Control product form. */
export const FLORA_SPECIES_DEFAULTS: Record<FloraSpecies, { label: string; role: FloraRole; scale: number }> = {
  rose: { label: 'Rosa', role: 'focal', scale: 1 },
  peony: { label: 'Peonía', role: 'focal', scale: 1.45 },
  tulip: { label: 'Tulipán', role: 'secondary', scale: 0.85 },
  ranunculus: { label: 'Ranúnculo', role: 'secondary', scale: 0.82 },
  calla: { label: 'Cala', role: 'secondary', scale: 0.95 },
  lisianthus: { label: 'Lisianthus', role: 'secondary', scale: 0.8 },
  hydrangea: { label: 'Hortensia', role: 'focal', scale: 1.55 },
  gerbera: { label: 'Gerbera', role: 'secondary', scale: 0.95 },
  orchid: { label: 'Orquídea', role: 'focal', scale: 1.2 },
  lavender: { label: 'Lavanda', role: 'filler', scale: 0.9 },
  eucalyptus: { label: 'Eucalipto', role: 'greenery', scale: 1 },
  fern: { label: 'Helecho', role: 'greenery', scale: 1.1 },
  gypsophila: { label: 'Gypsophila', role: 'filler', scale: 1 },
};

const uuid = z.string().regex(/^[0-9a-f-]{36}$/i);
export const floraCompositionSchema = z.object({
  stems: z.array(z.object({ productId: uuid, quantity: z.number().int().min(1).max(FLORA_LIMITS.maxStems) })).max(FLORA_LIMITS.maxLines),
  wrapId: uuid.nullable(),
  ribbonId: uuid.nullable(),
  card: z
    .object({
      to: z.string().max(60).default(''),
      message: z.string().max(300).default(''),
      from: z.string().max(60).default(''),
    })
    .nullable(),
});
export type FloraComposition = z.infer<typeof floraCompositionSchema>;

export type FloraIssueCode = 'unknown_item' | 'wrong_kind' | 'insufficient_stock' | 'too_few_stems' | 'too_many_stems' | 'missing_wrap';

export interface FloraQuoteLine {
  productId: string | null;
  name: string;
  kind: FloraKind | 'service';
  unitPriceCents: number;
  quantity: number;
}

export interface FloraQuote {
  lines: FloraQuoteLine[];
  stemCount: number;
  subtotalCents: number;
  issues: Array<{ code: FloraIssueCode; message: string; productId?: string }>;
  ok: boolean;
}

export function quoteFlora(
  catalog: FloraCatalogItem[],
  composition: FloraComposition,
  settings: { designFeeCents: number },
): FloraQuote {
  const byId = new Map(catalog.map((c) => [c.id, c]));
  const issues: FloraQuote['issues'] = [];
  const lines: FloraQuoteLine[] = [];
  const merged = new Map<string, number>();
  for (const s of composition.stems) merged.set(s.productId, (merged.get(s.productId) ?? 0) + s.quantity);

  let stemCount = 0;
  for (const [productId, quantity] of merged) {
    const item = byId.get(productId);
    if (!item) {
      issues.push({ code: 'unknown_item', message: 'Una flor ya no está disponible.', productId });
      continue;
    }
    if (item.kind !== 'stem') {
      issues.push({ code: 'wrong_kind', message: `«${item.name}» no es una flor.`, productId });
      continue;
    }
    if (item.trackInventory && item.stock < quantity)
      issues.push({ code: 'insufficient_stock', message: `Solo quedan ${item.stock} de «${item.name}».`, productId });
    stemCount += quantity;
    lines.push({ productId, name: item.name, kind: 'stem', unitPriceCents: item.priceCents, quantity });
  }
  if (stemCount < FLORA_LIMITS.minStems)
    issues.push({ code: 'too_few_stems', message: `Un ramo necesita al menos ${FLORA_LIMITS.minStems} tallos.` });
  if (stemCount > FLORA_LIMITS.maxStems)
    issues.push({ code: 'too_many_stems', message: `El máximo por ramo es de ${FLORA_LIMITS.maxStems} tallos.` });

  const addSingle = (id: string | null, kind: 'wrap' | 'ribbon' | 'card') => {
    if (!id) return;
    const item = byId.get(id);
    if (!item || item.kind !== kind) {
      issues.push({ code: item ? 'wrong_kind' : 'unknown_item', message: 'Un complemento seleccionado no es válido.', productId: id });
      return;
    }
    if (item.trackInventory && item.stock < 1) issues.push({ code: 'insufficient_stock', message: `«${item.name}» está agotado.`, productId: id });
    lines.push({ productId: id, name: item.name, kind, unitPriceCents: item.priceCents, quantity: 1 });
  };
  if (!composition.wrapId) issues.push({ code: 'missing_wrap', message: 'Elige una envoltura.' });
  addSingle(composition.wrapId, 'wrap');
  addSingle(composition.ribbonId, 'ribbon');
  if (composition.card && (composition.card.message.trim() || composition.card.to.trim())) {
    const card = catalog.find((c) => c.kind === 'card');
    if (card) addSingle(card.id, 'card');
  }
  if (settings.designFeeCents > 0 && stemCount > 0)
    lines.push({ productId: null, name: 'Diseño y armado artesanal', kind: 'service', unitPriceCents: settings.designFeeCents, quantity: 1 });

  const subtotalCents = lines.reduce((s, l) => s + l.unitPriceCents * l.quantity, 0);
  return { lines, stemCount, subtotalCents, issues, ok: issues.length === 0 };
}

/** The house suggestion a first-time visitor starts from (species and stem counts). */
export const FLORA_HOUSE_RECIPE: ReadonlyArray<readonly [FloraSpecies, number]> = [
  ['rose', 3],
  ['peony', 2],
  ['ranunculus', 3],
  ['lisianthus', 2],
  ['gypsophila', 3],
  ['eucalyptus', 4],
];

/**
 * Resolves a recipe against the live catalog: for each species, the first product that still has
 * stock, capped at what is available. Species the shop does not carry (or that are sold out) are
 * skipped, so the suggestion never offers something that cannot be ordered.
 */
export function suggestFloraComposition(catalog: FloraCatalogItem[], recipe: ReadonlyArray<readonly [FloraSpecies, number]> = FLORA_HOUSE_RECIPE): FloraComposition {
  const available = (c: FloraCatalogItem) => !c.trackInventory || c.stock > 0;
  const stems: FloraComposition['stems'] = [];
  for (const [species, want] of recipe) {
    const item = catalog.find((c) => c.kind === 'stem' && (c.attributes as FloraStemAttributes).species === species && available(c));
    if (!item) continue;
    const quantity = item.trackInventory ? Math.min(want, item.stock) : want;
    if (quantity > 0) stems.push({ productId: item.id, quantity });
  }
  const wrap = catalog.find((c) => c.kind === 'wrap' && available(c));
  const ribbon = catalog.find((c) => c.kind === 'ribbon' && available(c));
  return { stems, wrapId: wrap?.id ?? null, ribbonId: ribbon?.id ?? null, card: null };
}

/** Content the merchant edits in SHINOVARE Control → Editor visual. */
export const floraPageSchema = z.object({
  announcement: z.string().trim().max(140, 'Máximo 140 caracteres'),
  heroEyebrow: z.string().trim().max(60, 'Máximo 60 caracteres'),
  heroTitle: z.string().trim().min(1, 'El título es obligatorio').max(90, 'Máximo 90 caracteres'),
  heroSubtitle: z.string().trim().max(260, 'Máximo 260 caracteres'),
  ctaLabel: z.string().trim().min(1, 'Obligatorio').max(40, 'Máximo 40 caracteres'),
  accent: z.string().regex(/^#[0-9a-fA-F]{6}$/, 'Usa un color hexadecimal, p. ej. #3f5d4a'),
  background: z.enum(['porcelain', 'linen', 'blush', 'sage', 'night']),
  footerNote: z.string().trim().max(200, 'Máximo 200 caracteres'),
});
export type FloraPageContent = z.infer<typeof floraPageSchema>;

export const defaultFloraPage: FloraPageContent = {
  announcement: 'Negocio ficticio de demostración — los pedidos no se entregan.',
  heroEyebrow: 'Atelier Flora · Taller floral',
  heroTitle: 'Compón tu ramo, tallo a tallo.',
  heroSubtitle:
    'Elige cada flor, su color y su cantidad. El ramo se arma frente a ti, el precio se calcula al instante y el inventario es real.',
  ctaLabel: 'Empezar mi ramo',
  accent: '#3f5d4a',
  background: 'porcelain',
  footerNote: 'Atelier Flora es una tienda ficticia creada por SHINOVARE para demostrar la plataforma.',
};

export const FLORA_BACKGROUNDS: Record<FloraPageContent['background'], { bg: string; ink: string; label: string }> = {
  porcelain: { bg: '#f5f1ea', ink: '#1f2a24', label: 'Porcelana' },
  linen: { bg: '#ece4d6', ink: '#2b2620', label: 'Lino' },
  blush: { bg: '#f3e3df', ink: '#3a2326', label: 'Rubor' },
  sage: { bg: '#dfe6dc', ink: '#1d2a22', label: 'Salvia' },
  night: { bg: '#141714', ink: '#efe9df', label: 'Noche' },
};
