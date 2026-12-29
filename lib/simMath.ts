// Pure simulator maths, shared by the numbers, loan, surprise and verdict screens.

export const DEFAULT_COST_PER_SQFT = 120; // $ per sqft construction cost
export const HOLDING_RATE_PER_MONTH = 0.01; // 1% of construction cost per month
export const DEFAULT_CLOSING_PCT = 5; // percent of sale price
export const LOAN_ANNUAL_RATE = 0.12; // 12% annual hard money rate
export const LOAN_POINTS = 0.02; // 2% origination points on financed amount

interface DealInputs {
  price: number;
  expert_build_sqft: number | null;
  expert_cost_per_sqft: number | null;
  expert_closing_pct: number | null;
  expert_holding_months: number | null;
  expert_sale_price: number | null;
}

/** sim_deals.expert_closing_pct is stored as a percentage: 5 means 5%. */
export function closingPct(deal: Pick<DealInputs, 'expert_closing_pct'>): number {
  return deal.expert_closing_pct ?? DEFAULT_CLOSING_PCT;
}

export function calcNumbers(deal: DealInputs, buildSqft: number, holdingMonths: number, salePrice: number) {
  const costPerSqft = deal.expert_cost_per_sqft ?? DEFAULT_COST_PER_SQFT;
  const constructionCost = buildSqft * costPerSqft;
  const holdingCost = Math.round(constructionCost * HOLDING_RATE_PER_MONTH * holdingMonths);
  const closingCost = Math.round((salePrice * closingPct(deal)) / 100);
  const profit = salePrice - deal.price - constructionCost - holdingCost - closingCost;
  return { constructionCost, holdingCost, closingCost, profit };
}

export function calcExpertProfit(deal: DealInputs): number {
  return calcNumbers(
    deal,
    deal.expert_build_sqft ?? 0,
    deal.expert_holding_months ?? 0,
    deal.expert_sale_price ?? 0,
  ).profit;
}

export function calcLoan(numbers: Record<string, number>, downPct: number) {
  const loanBase = (numbers.purchase_price ?? 0) + (numbers.construction_cost ?? 0);
  const loanAmount = loanBase * (1 - downPct);
  const downPayment = loanBase * downPct;
  const points = loanAmount * LOAN_POINTS;
  const interest = loanAmount * (LOAN_ANNUAL_RATE / 12) * (numbers.holding_months ?? 12);
  const netProfit =
    (numbers.sale_price ?? 0) -
    loanBase -
    (numbers.holding_cost ?? 0) -
    (numbers.closing_cost ?? 0) -
    points -
    interest;
  return { loanBase, loanAmount, downPayment, points, interest, outOfPocket: downPayment + points + interest, netProfit };
}

/**
 * Numbers saved after the player adjusts them from the surprise stage. The loan
 * chosen earlier is re-priced on the new figures, and a surprise that was
 * already applied stays applied.
 */
export function mergeAdjustedNumbers(
  previous: Record<string, number>,
  edited: Record<string, number>,
): Record<string, number> {
  const merged = { ...previous, ...edited };
  if (previous.down_pct == null) return merged;
  const loan = calcLoan(merged, previous.down_pct);
  return {
    ...merged,
    loan_amount: loan.loanAmount,
    loan_points: loan.points,
    loan_interest: loan.interest,
    out_of_pocket: loan.outOfPocket,
    net_profit: loan.netProfit,
    final_profit: loan.netProfit + (previous.surprise_applied ? (previous.surprise_impact ?? 0) : 0),
  };
}

export const IMPACT_TYPES = ['cost_increase', 'value_change', 'info'] as const;

/** Signed effect of a surprise card on profit. */
export function surpriseDelta(card: { impact_type: string | null; impact_amount: number | null } | null): number {
  const amount = card?.impact_amount ?? 0;
  if (!amount || card?.impact_type === 'info') return 0;
  return card?.impact_type === 'cost_increase' ? -Math.abs(amount) : amount;
}
