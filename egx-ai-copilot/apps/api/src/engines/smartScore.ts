// Smart Score Calculator — pure functions, no LLM involved anywhere here.
// Every band mirrors 09-Smart-Score-Formulas.md exactly. This module is the
// "حساب" half of the Architecture doc's "افصل الحساب عن الشرح" principle;
// the LLM (see src/ai/) only narrates numbers this module already produced.

export interface FinancialInputs {
  netProfitMarginPct: number; // e.g. 24 for 24%
  debtToEquity: number; // e.g. 0.3
  ocfToNetProfit: number; // e.g. 1.15
  revenueGrowthYoyPct: number; // e.g. 22 for 22%
}

export interface FinancialSubScores {
  profitability: number;
  debt: number;
  cashFlow: number;
  growth: number;
}

export function profitabilityScore(netProfitMarginPct: number): number {
  const p = netProfitMarginPct;
  if (p < 0) return 0;
  if (p < 1) return 2;
  if (p < 3) return 3;
  if (p < 5) return 4;
  if (p < 7) return 5;
  if (p < 10) return 6;
  if (p < 15) return 7;
  if (p < 20) return 8;
  if (p < 25) return 9;
  return 10;
}

export function debtScore(debtToEquity: number): number {
  const d = debtToEquity;
  if (d <= 0.2) return 10;
  if (d <= 0.4) return 9;
  if (d <= 0.6) return 8;
  if (d <= 0.8) return 7;
  if (d <= 1.0) return 6;
  if (d <= 1.5) return 5;
  if (d <= 2.0) return 3;
  if (d <= 3.0) return 2;
  return 0;
}

export function cashFlowScore(ocfToNetProfit: number): number {
  const c = ocfToNetProfit;
  if (c < 0.3) return 0;
  if (c < 0.5) return 2;
  if (c < 0.7) return 4;
  if (c < 0.9) return 6;
  if (c < 1.1) return 8;
  if (c < 1.3) return 9;
  return 10;
}

export function growthScore(revenueGrowthYoyPct: number): number {
  const g = revenueGrowthYoyPct;
  if (g < -10) return 0;
  if (g < 0) return 2;
  if (g < 5) return 4;
  if (g < 10) return 6;
  if (g < 15) return 7;
  if (g < 20) return 8;
  if (g < 30) return 9;
  return 10;
}

export function financialSubScores(inputs: FinancialInputs): FinancialSubScores {
  return {
    profitability: profitabilityScore(inputs.netProfitMarginPct),
    debt: debtScore(inputs.debtToEquity),
    cashFlow: cashFlowScore(inputs.ocfToNetProfit),
    growth: growthScore(inputs.revenueGrowthYoyPct),
  };
}

/** 0-100 */
export function financialComponent(sub: FinancialSubScores): number {
  return ((sub.profitability + sub.debt + sub.cashFlow + sub.growth) / 4) * 10;
}

// --- Management Quality (20%) ---------------------------------------
// MVP note in 09-Smart-Score-Formulas.md: insider activity and executive
// stability need historical tracking we don't have yet, so both default
// to the neutral midpoint (5) until that data accumulates. Only capital
// allocation quality is computed now, approximated from free cash flow
// sign relative to net profit (the closest proxy available from
// financial_statements without a dividends table).
const NEUTRAL_SUB_SCORE = 5;

export function capitalAllocationScore(freeCashFlow: number, netProfit: number): number {
  if (netProfit <= 0) return freeCashFlow > 0 ? 5 : 1;
  const fcfRatio = freeCashFlow / netProfit;
  if (fcfRatio >= 0.8) return 9;
  if (fcfRatio >= 0.4) return 7;
  if (fcfRatio >= 0) return 5;
  return 2;
}

/** 0-100 */
export function managementComponent(capitalAllocation: number): number {
  const insider = NEUTRAL_SUB_SCORE;
  const stability = NEUTRAL_SUB_SCORE;
  return (insider * 0.4 + stability * 0.3 + capitalAllocation * 0.3) * 10;
}

// --- Valuation (15%) --------------------------------------------------

/** 0-100. gapPct = (fair_value - current_price) / current_price * 100 */
export function valuationComponent(gapPct: number): number {
  let score: number;
  if (Math.abs(gapPct) <= 3) score = 5;
  else if (gapPct >= 30) score = 10;
  else if (gapPct >= 20) score = 9;
  else if (gapPct >= 15) score = 8;
  else if (gapPct >= 10) score = 7;
  else if (gapPct >= 0) score = 6;
  else if (gapPct >= -10) score = 4;
  else if (gapPct >= -20) score = 2.5;
  else score = 0.5;
  return score * 10;
}

// --- Technical Analysis (15%) -----------------------------------------

export type Trend = "uptrend" | "downtrend" | "sideways";

/** 0-100. momentumProbabilityPct in [0,100]. */
export function technicalComponent(trend: Trend, momentumProbabilityPct: number): number {
  const trendPoints = trend === "uptrend" ? 6 : trend === "sideways" ? 3 : 0;
  const momentumPoints = (momentumProbabilityPct / 100) * 4;
  return (trendPoints + momentumPoints) * 10;
}

// --- News & Disclosures (10%) ------------------------------------------

export type Sentiment = "positive" | "neutral" | "negative";
export type ImpactLevel = "high" | "medium" | "low";

const SENTIMENT_VALUE: Record<Sentiment, number> = { positive: 1, neutral: 0, negative: -1 };
const IMPACT_WEIGHT: Record<ImpactLevel, number> = { high: 3, medium: 2, low: 1 };

export interface NewsSignal {
  sentiment: Sentiment;
  impactLevel: ImpactLevel;
}

/** 0-100. Falls back to a neutral 50 when there's no news in the window,
 * per the same "declare it, don't guess" principle as Confidence Score. */
export function newsComponent(signals: NewsSignal[]): number {
  if (signals.length === 0) return 50;
  let weightedSum = 0;
  let weightTotal = 0;
  for (const s of signals) {
    const weight = IMPACT_WEIGHT[s.impactLevel];
    weightedSum += SENTIMENT_VALUE[s.sentiment] * weight;
    weightTotal += weight;
  }
  const newsRaw = weightTotal === 0 ? 0 : weightedSum / weightTotal;
  const newsScore = (newsRaw + 1) * 5;
  return newsScore * 10;
}

// --- Market Sentiment (10%) ---------------------------------------------
// Social media / forum listening isn't wired up in the MVP data ingestion
// (03-Software-Architecture.md §5 flags it as needing extra legal review),
// so this defaults to neutral until that pipeline exists.
export function sentimentComponent(): number {
  return 50;
}

// --- Final weighted Smart Score -----------------------------------------

export interface SmartScoreComponents {
  financial: number;
  management: number;
  valuation: number;
  technical: number;
  news: number;
  sentiment: number;
}

export const SMART_SCORE_WEIGHTS = {
  financial: 0.3,
  management: 0.2,
  valuation: 0.15,
  technical: 0.15,
  news: 0.1,
  sentiment: 0.1,
} as const;

export function computeSmartScore(components: SmartScoreComponents): number {
  const w = SMART_SCORE_WEIGHTS;
  const raw =
    components.financial * w.financial +
    components.management * w.management +
    components.valuation * w.valuation +
    components.technical * w.technical +
    components.news * w.news +
    components.sentiment * w.sentiment;
  return Math.round(raw * 100) / 100;
}

// --- Risk Score (bonus, independent of Smart Score) ----------------------
// Higher = riskier — the opposite direction of Smart Score. Not wired to
// an MVP endpoint yet (risk_scores isn't in the trimmed MVP schema), kept
// here since it shares the same band logic and 09 documents it alongside
// Smart Score.

export type SectorRiskTier = "defensive" | "medium" | "cyclical";

function volatilityScore(annualizedVolatilityPct: number): number {
  const v = annualizedVolatilityPct;
  if (v < 15) return 2;
  if (v < 25) return 4;
  if (v < 35) return 6;
  if (v < 50) return 8;
  return 10;
}

function leverageScore(debtToEquity: number): number {
  const d = debtToEquity;
  if (d < 0.3) return 2;
  if (d < 0.6) return 4;
  if (d < 1.0) return 6;
  if (d < 2.0) return 8;
  return 10;
}

const SECTOR_RISK_SCORE: Record<SectorRiskTier, number> = {
  defensive: 3,
  medium: 6,
  cyclical: 9,
};

export function computeRiskScore(
  annualizedVolatilityPct: number,
  debtToEquity: number,
  sectorTier: SectorRiskTier
): number {
  const volatility = volatilityScore(annualizedVolatilityPct);
  const leverage = leverageScore(debtToEquity);
  const sector = SECTOR_RISK_SCORE[sectorTier];
  return Math.round((volatility * 0.4 + leverage * 0.35 + sector * 0.25) * 10 * 100) / 100;
}
