import { STARTER_ELIGIBILITY_PROPOSAL, type PlanId } from './plans';

/**
 * Project configurator → orientative estimate. All figures are assumptions exposed in
 * ESTIMATOR_ASSUMPTIONS so the business can tune them; the UI always labels the result
 * as orientative and subject to a diagnosis.
 */
export const MODULES = {
  website: { es: 'Sitio web corporativo', en: 'Corporate website', hours: [20, 40] },
  storefront: { es: 'Tienda / pedidos en línea', en: 'Online store / ordering', hours: [40, 80] },
  booking: { es: 'Reservaciones y agenda', en: 'Bookings and calendar', hours: [40, 70] },
  control: { es: 'Panel administrativo (Control)', en: 'Admin panel (Control)', hours: [30, 60] },
  configurator3d: { es: 'Configurador 3D de producto', en: '3D product configurator', hours: [80, 200] },
  mobileApp: { es: 'App iOS + Android', en: 'iOS + Android app', hours: [160, 400] },
  payments: { es: 'Pagos en línea (Stripe / Square)', en: 'Online payments (Stripe / Square)', hours: [14, 30] },
  pos: { es: 'Sincronización con punto de venta', en: 'Point-of-sale sync', hours: [24, 60] },
  ai: { es: 'Asistente o automatización con IA', en: 'AI assistant or automation', hours: [40, 120] },
  branding: { es: 'Identidad visual', en: 'Visual identity', hours: [20, 50] },
  qrNfc: { es: 'QR / NFC (mesas, tarjetas, empaques)', en: 'QR / NFC (tables, cards, packaging)', hours: [6, 16] },
  migration: { es: 'Migración de datos o sitio existente', en: 'Data / existing site migration', hours: [12, 40] },
} as const;
export type ModuleId = keyof typeof MODULES;

export const INDUSTRIES = {
  florist: { es: 'Florería', en: 'Florist' },
  food: { es: 'Restaurante / cafetería', en: 'Restaurant / café' },
  beverage: { es: 'Bebidas', en: 'Beverages' },
  beauty: { es: 'Barbería / salón', en: 'Barber / salon' },
  fashion: { es: 'Moda', en: 'Fashion' },
  automotive: { es: 'Automotriz', en: 'Automotive' },
  luxury: { es: 'Relojería / joyería', en: 'Watches / jewellery' },
  architecture: { es: 'Inmobiliaria / arquitectura', en: 'Real estate / architecture' },
  services: { es: 'Servicios profesionales', en: 'Professional services' },
  other: { es: 'Otro', en: 'Other' },
} as const;
export type IndustryId = keyof typeof INDUSTRIES;

export const ESTIMATOR_ASSUMPTIONS = {
  hourlyRateUsd: 45,
  weeklyCapacityHours: 30,
  secondLanguageFactor: 1.15,
  extraLocationHours: 8,
  largeCatalogHours: 20,
  priorityFactor: 1.25,
};

export interface EstimateInput {
  industry: IndustryId;
  modules: ModuleId[];
  locations: number;
  languages: 1 | 2;
  products: number;
  urgency: 'standard' | 'priority';
}

export interface Estimate {
  hours: { low: number; high: number };
  setupUsd: { low: number; high: number };
  weeks: { low: number; high: number };
  plan: PlanId;
  starterEligible: boolean;
  notes: string[];
}

const round50 = (n: number) => Math.round(n / 50) * 50;

export function estimateProject(input: EstimateInput, a = ESTIMATOR_ASSUMPTIONS): Estimate {
  const modules = [...new Set(input.modules)].filter((m) => m in MODULES) as ModuleId[];
  const notes: string[] = [];
  let low = 0;
  let high = 0;
  for (const m of modules) {
    low += MODULES[m].hours[0];
    high += MODULES[m].hours[1];
  }
  if (input.languages === 2) {
    low *= a.secondLanguageFactor;
    high *= a.secondLanguageFactor;
  }
  const extraLocations = Math.max(0, Math.floor(input.locations) - 1);
  low += extraLocations * a.extraLocationHours;
  high += extraLocations * a.extraLocationHours;
  if (input.products > 250) {
    low += a.largeCatalogHours;
    high += a.largeCatalogHours * 2;
    notes.push('Catálogo amplio: incluye importación asistida.');
  }
  if (modules.includes('configurator3d')) notes.push('El rango del configurador 3D depende de si existen modelos 3D autorizados.');
  if (modules.includes('mobileApp')) notes.push('La publicación en App Store / Google Play requiere cuentas de desarrollador del cliente.');
  if (modules.includes('ai')) notes.push('Los costos de uso de modelos de IA se facturan aparte según consumo.');

  const rateFactor = input.urgency === 'priority' ? a.priorityFactor : 1;
  const weeksFactor = input.urgency === 'priority' ? 0.75 : 1;

  let plan: PlanId = 'starter';
  const has = (m: ModuleId) => modules.includes(m);
  if (has('storefront') || has('booking') || has('control') || has('payments') || input.locations > 1 || input.products > 25) plan = 'business';
  if (has('pos') || has('configurator3d') || input.locations > 2 || input.products > 250 || modules.filter((m) => m === 'payments' || m === 'pos').length >= 2) plan = 'professional';
  if (has('mobileApp') || has('ai')) plan = 'intelligence';

  const starterEligible =
    plan === 'starter' &&
    modules.length > 0 &&
    modules.every((m) => STARTER_ELIGIBILITY_PROPOSAL.allowedModules.includes(m)) &&
    input.products <= STARTER_ELIGIBILITY_PROPOSAL.maxProducts &&
    input.locations <= 1;

  const h = { low: Math.round(low), high: Math.round(high) };
  return {
    hours: h,
    setupUsd: starterEligible ? { low: 0, high: 0 } : { low: round50(h.low * a.hourlyRateUsd * rateFactor), high: round50(h.high * a.hourlyRateUsd * rateFactor) },
    weeks: {
      low: h.low ? Math.max(1, Math.ceil((h.low / a.weeklyCapacityHours) * weeksFactor)) : 0,
      high: h.high ? Math.max(1, Math.ceil((h.high / a.weeklyCapacityHours) * weeksFactor)) : 0,
    },
    plan,
    starterEligible,
    notes,
  };
}
