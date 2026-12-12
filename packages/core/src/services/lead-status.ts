/** Pure lead constants, safe for client components. */
export const LEAD_KINDS = ['demo', 'consulting', 'project', 'contact'] as const;
export const LEAD_STATUSES = ['new', 'contacted', 'qualified', 'proposal', 'won', 'lost'] as const;
export type LeadStatus = (typeof LEAD_STATUSES)[number];
