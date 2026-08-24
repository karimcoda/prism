import { pool } from "../db";
import { explainSmartScore } from "../ai/claude";
import {
  FinancialInputs,
  Trend,
  capitalAllocationScore,
  computeSmartScore,
  financialComponent,
  financialSubScores,
  managementComponent,
  newsComponent,
  sentimentComponent,
  technicalComponent,
  valuationComponent,
} from "./smartScore";

// How long a persisted Smart Score stays valid before we recompute (and
// re-call the LLM for a fresh explanation). Real cadence should follow
// 13-Cache-Engine.md's event-driven invalidation (earnings, price moves);
// this fixed window is the MVP stand-in until that's wired up.
const ANALYSIS_STALE_AFTER_MS = 6 * 60 * 60 * 1000; // 6 hours

export interface CompanyAnalysis {
  smartScore: number;
  companyHealth: {
    profitability: number;
    debt: number;
    cashFlow: number;
    growth: number;
  };
  valuation: {
    currentPrice: number | null;
    fairValue: number | null;
    gapPct: number | null;
  } | null;
  technical: {
    trend: Trend | null;
    support: number | null;
    resistance: number | null;
  } | null;
  explanationAr: string;
}

/**
 * Recomputes the Smart Score for one company from its latest stored
 * fundamentals/valuation/technical/news rows, persists the result (score
 * history + a fresh AI explanation), and returns it. This is the single
 * place that ties the "حساب" (smartScore.ts) to the "شرح" (ai/claude.ts) —
 * see 03-Software-Architecture.md §4.
 */
export async function computeAndPersistCompanyAnalysis(
  companyId: string
): Promise<CompanyAnalysis | null> {
  const financialsResult = await pool.query(
    `SELECT fs.net_profit, fs.operating_cash_flow, fs.free_cash_flow, fr.debt_to_equity,
            fr.profit_margin, fr.revenue_growth_yoy
     FROM financial_statements fs
     JOIN financial_ratios fr ON fr.financial_statement_id = fs.id
     WHERE fs.company_id = $1
     ORDER BY fs.period_end DESC LIMIT 1`,
    [companyId]
  );
  const financials = financialsResult.rows[0];
  if (!financials) return null;

  const financialInputs: FinancialInputs = {
    netProfitMarginPct: Number(financials.profit_margin) * 100,
    debtToEquity: Number(financials.debt_to_equity),
    // 09-Smart-Score-Formulas.md: this checks earnings quality (does
    // operating cash back up the accounting profit) — deliberately OCF,
    // not FCF (that's used separately for the capital allocation factor
    // below, per its own methodology).
    ocfToNetProfit: Number(financials.operating_cash_flow) / Number(financials.net_profit) || 0,
    revenueGrowthYoyPct: Number(financials.revenue_growth_yoy) * 100,
  };
  const healthSub = financialSubScores(financialInputs);
  const financialComp = financialComponent(healthSub);

  const capitalAllocation = capitalAllocationScore(
    Number(financials.free_cash_flow),
    Number(financials.net_profit)
  );
  const managementComp = managementComponent(capitalAllocation);

  const valuationResult = await pool.query(
    `SELECT current_price, fair_value, valuation_gap_pct
     FROM valuations WHERE company_id = $1 ORDER BY computed_at DESC LIMIT 1`,
    [companyId]
  );
  const valuationRow = valuationResult.rows[0];
  const valuationComp = valuationRow ? valuationComponent(Number(valuationRow.valuation_gap_pct)) : 50;

  const technicalResult = await pool.query(
    `SELECT trend, support_level, resistance_level, momentum_probability
     FROM technical_indicators WHERE company_id = $1 ORDER BY computed_at DESC LIMIT 1`,
    [companyId]
  );
  const technicalRow = technicalResult.rows[0];
  const technicalComp = technicalRow
    ? technicalComponent(technicalRow.trend as Trend, Number(technicalRow.momentum_probability))
    : 50;

  const newsResult = await pool.query(
    `SELECT n.sentiment, n.impact_level
     FROM news_articles n
     JOIN news_stock_links l ON l.news_id = n.id
     WHERE l.company_id = $1 AND n.published_at >= now() - interval '30 days'`,
    [companyId]
  );
  const newsComp = newsComponent(
    newsResult.rows.map((r) => ({ sentiment: r.sentiment, impactLevel: r.impact_level }))
  );

  const sentimentComp = sentimentComponent();

  const smartScore = computeSmartScore({
    financial: financialComp,
    management: managementComp,
    valuation: valuationComp,
    technical: technicalComp,
    news: newsComp,
    sentiment: sentimentComp,
  });

  const insertResult = await pool.query(
    `INSERT INTO smart_scores (company_id, score, financial_component, management_component,
        valuation_component, technical_component, news_component, sentiment_component)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING id`,
    [companyId, smartScore, financialComp, managementComp, valuationComp, technicalComp, newsComp, sentimentComp]
  );
  const smartScoreId = insertResult.rows[0].id as string;

  await pool.query(
    `INSERT INTO company_health_scores (company_id, profitability_score, debt_score, cash_flow_score, growth_score)
     VALUES ($1, $2, $3, $4, $5)`,
    [companyId, healthSub.profitability, healthSub.debt, healthSub.cashFlow, healthSub.growth]
  );

  const explanationAr = await explainSmartScore(
    {
      smartScore,
      financialComponent: financialComp,
      managementComponent: managementComp,
      valuationComponent: valuationComp,
      technicalComponent: technicalComp,
      newsComponent: newsComp,
      sentimentComponent: sentimentComp,
    },
    smartScoreId
  );

  await pool.query(`UPDATE smart_scores SET explanation_ar = $1 WHERE id = $2`, [
    explanationAr,
    smartScoreId,
  ]);

  return {
    smartScore,
    companyHealth: healthSub,
    valuation: valuationRow
      ? {
          currentPrice: Number(valuationRow.current_price),
          fairValue: Number(valuationRow.fair_value),
          gapPct: Number(valuationRow.valuation_gap_pct),
        }
      : null,
    technical: technicalRow
      ? {
          trend: technicalRow.trend as Trend,
          support: Number(technicalRow.support_level),
          resistance: Number(technicalRow.resistance_level),
        }
      : null,
    explanationAr,
  };
}

/**
 * Cache-aware entry point for the rest of the API: reuses the latest
 * persisted analysis if it's still fresh, otherwise recomputes it.
 */
export async function getCompanyAnalysis(companyId: string): Promise<CompanyAnalysis | null> {
  const latest = await pool.query(
    `SELECT id, score, financial_component, management_component, valuation_component,
            technical_component, news_component, sentiment_component, explanation_ar, computed_at
     FROM smart_scores WHERE company_id = $1 ORDER BY computed_at DESC LIMIT 1`,
    [companyId]
  );
  const latestRow = latest.rows[0];
  const isStale =
    !latestRow || Date.now() - new Date(latestRow.computed_at).getTime() > ANALYSIS_STALE_AFTER_MS;

  if (isStale) {
    return computeAndPersistCompanyAnalysis(companyId);
  }

  const [healthResult, valuationResult, technicalResult] = await Promise.all([
    pool.query(
      `SELECT profitability_score, debt_score, cash_flow_score, growth_score
       FROM company_health_scores WHERE company_id = $1 ORDER BY computed_at DESC LIMIT 1`,
      [companyId]
    ),
    pool.query(
      `SELECT current_price, fair_value, valuation_gap_pct
       FROM valuations WHERE company_id = $1 ORDER BY computed_at DESC LIMIT 1`,
      [companyId]
    ),
    pool.query(
      `SELECT trend, support_level, resistance_level
       FROM technical_indicators WHERE company_id = $1 ORDER BY computed_at DESC LIMIT 1`,
      [companyId]
    ),
  ]);
  const healthRow = healthResult.rows[0];
  const valuationRow = valuationResult.rows[0];
  const technicalRow = technicalResult.rows[0];

  return {
    smartScore: Number(latestRow.score),
    companyHealth: {
      profitability: Number(healthRow?.profitability_score ?? 0),
      debt: Number(healthRow?.debt_score ?? 0),
      cashFlow: Number(healthRow?.cash_flow_score ?? 0),
      growth: Number(healthRow?.growth_score ?? 0),
    },
    valuation: valuationRow
      ? {
          currentPrice: Number(valuationRow.current_price),
          fairValue: Number(valuationRow.fair_value),
          gapPct: Number(valuationRow.valuation_gap_pct),
        }
      : null,
    technical: technicalRow
      ? {
          trend: technicalRow.trend as Trend,
          support: Number(technicalRow.support_level),
          resistance: Number(technicalRow.resistance_level),
        }
      : null,
    explanationAr: latestRow.explanation_ar,
  };
}
