/**
 * Internal profitability simulator. Expected-value model (fractional clients) over N months.
 * Every input is an editable assumption; defaults are documented in docs/BUSINESS-MODEL.md.
 */
export type SimPlan = 'starter' | 'business' | 'professional' | 'intelligence';
export const SIM_PLANS: SimPlan[] = ['starter', 'business', 'professional', 'intelligence'];

export interface PlanAssumptions {
  priceMonthly: number;
  startingClients: number;
  newClientsPerMonth: number;
  setupFee: number;
  /** Development / onboarding hours spent per new client (not billed when setupFee = 0). */
  onboardingHours: number;
  hostingPerClient: number;
  storagePerClient: number;
  apiPerClient: number;
  supportHoursPerClient: number;
  cac: number;
}

export interface SimulatorInput {
  months: number;
  monthlyChurnPct: number;
  paymentFeePct: number;
  paymentFeeFixed: number;
  supportHourlyCost: number;
  devHourlyCost: number;
  fixedMonthly: number;
  plans: Record<SimPlan, PlanAssumptions>;
}

export interface MonthResult {
  month: number;
  clients: number;
  mrr: number;
  setupRevenue: number;
  cogs: number;
  grossProfit: number;
  grossMarginPct: number;
  acquisition: number;
  fixed: number;
  net: number;
  cumulative: number;
}

export interface UnitEconomics {
  plan: SimPlan;
  contributionPerClient: number;
  contributionMarginPct: number;
  ltv: number;
  acquisitionCostPerClient: number;
  paybackMonths: number | null;
  ltvToCac: number | null;
  warnings: string[];
}

export interface SimulatorResult {
  months: MonthResult[];
  unit: UnitEconomics[];
  operationalBreakEvenMonth: number | null;
  cumulativeBreakEvenMonth: number | null;
  final: { clients: number; mrr: number; arr: number; grossMarginPct: number };
}

export const DEFAULT_SIMULATOR_INPUT: SimulatorInput = {
  months: 24,
  monthlyChurnPct: 3,
  paymentFeePct: 2.9,
  paymentFeeFixed: 0.3,
  supportHourlyCost: 25,
  devHourlyCost: 30,
  fixedMonthly: 450,
  plans: {
    starter: { priceMonthly: 25, startingClients: 0, newClientsPerMonth: 3, setupFee: 0, onboardingHours: 10, hostingPerClient: 1.5, storagePerClient: 0.1, apiPerClient: 0.2, supportHoursPerClient: 0.4, cac: 40 },
    business: { priceMonthly: 79, startingClients: 0, newClientsPerMonth: 2, setupFee: 600, onboardingHours: 24, hostingPerClient: 3, storagePerClient: 0.3, apiPerClient: 1.5, supportHoursPerClient: 1.2, cac: 120 },
    professional: { priceMonthly: 199, startingClients: 0, newClientsPerMonth: 0.5, setupFee: 1500, onboardingHours: 60, hostingPerClient: 6, storagePerClient: 1, apiPerClient: 5, supportHoursPerClient: 2.5, cac: 250 },
    intelligence: { priceMonthly: 450, startingClients: 0, newClientsPerMonth: 0.1, setupFee: 6000, onboardingHours: 180, hostingPerClient: 20, storagePerClient: 3, apiPerClient: 40, supportHoursPerClient: 5, cac: 600 },
  },
};

function perClientCost(p: PlanAssumptions, i: SimulatorInput): number {
  const fees = p.priceMonthly * (i.paymentFeePct / 100) + (p.priceMonthly > 0 ? i.paymentFeeFixed : 0);
  return p.hostingPerClient + p.storagePerClient + p.apiPerClient + p.supportHoursPerClient * i.supportHourlyCost + fees;
}

export function simulate(input: SimulatorInput): SimulatorResult {
  const churn = Math.min(Math.max(input.monthlyChurnPct, 0), 100) / 100;
  const counts: Record<SimPlan, number> = { starter: 0, business: 0, professional: 0, intelligence: 0 };
  for (const p of SIM_PLANS) counts[p] = Math.max(0, input.plans[p].startingClients);
  const months: MonthResult[] = [];
  let cumulative = 0;
  let operational: number | null = null;
  let cumulativeBE: number | null = null;

  for (let m = 1; m <= Math.min(Math.max(input.months, 1), 120); m++) {
    let mrr = 0, setupRevenue = 0, cogs = 0, acquisition = 0, clients = 0;
    for (const p of SIM_PLANS) {
      const a = input.plans[p];
      const added = Math.max(0, a.newClientsPerMonth);
      counts[p] = counts[p] * (1 - churn) + added;
      clients += counts[p];
      mrr += counts[p] * a.priceMonthly;
      cogs += counts[p] * perClientCost(a, input);
      setupRevenue += added * a.setupFee;
      acquisition += added * (a.cac + a.onboardingHours * input.devHourlyCost);
    }
    const grossProfit = mrr - cogs;
    const net = grossProfit + setupRevenue - acquisition - input.fixedMonthly;
    cumulative += net;
    if (operational === null && net >= 0) operational = m;
    if (cumulativeBE === null && cumulative >= 0 && m > 1) cumulativeBE = m;
    months.push({
      month: m, clients, mrr, setupRevenue, cogs, grossProfit,
      grossMarginPct: mrr > 0 ? (grossProfit / mrr) * 100 : 0,
      acquisition, fixed: input.fixedMonthly, net, cumulative,
    });
  }

  const unit: UnitEconomics[] = SIM_PLANS.map((plan) => {
    const a = input.plans[plan];
    const contribution = a.priceMonthly - perClientCost(a, input);
    const acq = a.cac + a.onboardingHours * input.devHourlyCost - a.setupFee;
    const ltv = churn > 0 ? contribution / churn : Number.POSITIVE_INFINITY;
    const warnings: string[] = [];
    if (contribution <= 0) warnings.push('Cada cliente de este plan genera pérdidas mensuales.');
    const payback = contribution > 0 ? Math.max(0, acq) / contribution : null;
    if (payback !== null && payback > 18) warnings.push(`Recuperar la adquisición tarda ${payback.toFixed(1)} meses (> 18).`);
    if (a.supportHoursPerClient * input.supportHourlyCost > a.priceMonthly * 0.4) warnings.push('El soporte consume más del 40 % del precio.');
    return {
      plan,
      contributionPerClient: contribution,
      contributionMarginPct: a.priceMonthly > 0 ? (contribution / a.priceMonthly) * 100 : 0,
      ltv,
      acquisitionCostPerClient: acq,
      paybackMonths: payback,
      ltvToCac: acq > 0 && Number.isFinite(ltv) ? ltv / acq : null,
      warnings,
    };
  });

  const last = months[months.length - 1]!;
  return {
    months,
    unit,
    operationalBreakEvenMonth: operational,
    cumulativeBreakEvenMonth: cumulativeBE,
    final: { clients: last.clients, mrr: last.mrr, arr: last.mrr * 12, grossMarginPct: last.grossMarginPct },
  };
}
