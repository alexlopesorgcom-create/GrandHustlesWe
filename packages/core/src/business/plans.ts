/**
 * SHINOVARE commercial plans. Prices are ORIENTATIVE (from the business directive) and every
 * plan has explicit limits: nothing is "unlimited" without a computed cost.
 */
export type PlanId = 'starter' | 'business' | 'professional' | 'intelligence';

export interface Plan {
  id: PlanId;
  name: string;
  priceMonthlyUsd: { min: number; max: number } | null;
  tagline: { es: string; en: string };
  includes: { es: string[]; en: string[] };
  limits: {
    supportHoursPerMonth: number | null;
    changeRequestsPerMonth: number | null;
    products: number | null;
    locations: number | null;
    storageGb: number | null;
    integrations: number | null;
  };
}

export const PLANS: Plan[] = [
  {
    id: 'starter',
    name: 'Starter',
    priceMonthlyUsd: { min: 25, max: 25 },
    tagline: {
      es: 'Presencia profesional para negocios que empiezan. Desarrollo obsequiado en proyectos elegibles.',
      en: 'Professional presence for new businesses. Development included for eligible projects.',
    },
    includes: {
      es: ['Sitio o catálogo de una página', 'Alojamiento, dominio conectado y SSL', 'Mantenimiento básico', 'Formulario de contacto'],
      en: ['One-page site or catalogue', 'Hosting, connected domain and SSL', 'Basic maintenance', 'Contact form'],
    },
    limits: { supportHoursPerMonth: 1, changeRequestsPerMonth: 2, products: 25, locations: 1, storageGb: 1, integrations: 0 },
  },
  {
    id: 'business',
    name: 'Business',
    priceMonthlyUsd: { min: 59, max: 99 },
    tagline: { es: 'Herramientas para vender y operar todos los días.', en: 'Tools to sell and operate every day.' },
    includes: {
      es: ['Catálogo y pedidos en línea', 'SHINOVARE Control (productos, inventario, pedidos)', 'Editor visual con historial', 'Reportes básicos y exportación'],
      en: ['Online catalogue and orders', 'SHINOVARE Control (products, inventory, orders)', 'Visual editor with history', 'Basic reports and export'],
    },
    limits: { supportHoursPerMonth: 3, changeRequestsPerMonth: 6, products: 250, locations: 2, storageGb: 5, integrations: 1 },
  },
  {
    id: 'professional',
    name: 'Professional',
    priceMonthlyUsd: { min: 149, max: 249 },
    tagline: { es: 'Sistemas avanzados, integraciones y soporte según contrato.', en: 'Advanced systems, integrations and contracted support.' },
    includes: {
      es: ['Todo lo de Business', 'Integraciones de pago y punto de venta', 'Varias sucursales y roles', 'Reportes avanzados', 'Soporte prioritario según contrato'],
      en: ['Everything in Business', 'Payment and point-of-sale integrations', 'Multiple locations and roles', 'Advanced reports', 'Priority support per contract'],
    },
    limits: { supportHoursPerMonth: 6, changeRequestsPerMonth: 12, products: 2000, locations: 5, storageGb: 20, integrations: 3 },
  },
  {
    id: 'intelligence',
    name: 'Intelligence',
    priceMonthlyUsd: null,
    tagline: { es: 'Software especializado, apps, IA y automatización. Cotización personalizada.', en: 'Specialised software, apps, AI and automation. Custom quote.' },
    includes: {
      es: ['Aplicaciones móviles', 'Configuradores 3D', 'Automatización e inteligencia artificial', 'Arquitectura dedicada'],
      en: ['Mobile apps', '3D configurators', 'Automation and AI', 'Dedicated architecture'],
    },
    limits: { supportHoursPerMonth: null, changeRequestsPerMonth: null, products: null, locations: null, storageGb: null, integrations: null },
  },
];

/**
 * PROPOSAL (requires business validation): criteria for "desarrollo obsequiado" on Starter.
 * Shown as a proposal in docs and in the estimator, never as a public commitment.
 */
export const STARTER_ELIGIBILITY_PROPOSAL = {
  minimumTermMonths: 12,
  maxPages: 1,
  maxProducts: 25,
  allowedModules: ['website', 'qrNfc'] as string[],
};
