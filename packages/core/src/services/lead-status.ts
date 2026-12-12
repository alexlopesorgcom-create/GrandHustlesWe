/** Pure lead constants, safe for client components. */
export const LEAD_KINDS = ['demo', 'consulting', 'project', 'contact'] as const;
export const LEAD_STATUSES = ['new', 'contacted', 'qualified', 'proposal', 'won', 'lost'] as const;
export type LeadStatus = (typeof LEAD_STATUSES)[number];

export const LEAD_STATUS_LABELS: Record<LeadStatus, string> = {
  new: 'Nuevo',
  contacted: 'Contactado',
  qualified: 'Calificado',
  proposal: 'Propuesta enviada',
  won: 'Ganado',
  lost: 'Perdido',
};

export const LEAD_KIND_LABELS: Record<(typeof LEAD_KINDS)[number], string> = {
  demo: 'Demostración',
  consulting: 'Consultoría',
  project: 'Proyecto',
  contact: 'Contacto',
};
