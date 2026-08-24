import { Router } from "express";
import { pool } from "../db";
import { asyncHandler, notFound } from "../errors";
import { getCompanyAnalysis } from "../engines/companyAnalysis";

export const companiesRouter = Router();

async function findCompanyByTicker(ticker: string) {
  const result = await pool.query(
    `SELECT c.id, c.ticker, c.name_ar, c.name_en, c.summary_ar, s.name_ar AS sector_ar
     FROM companies c LEFT JOIN sectors s ON s.id = c.sector_id
     WHERE c.ticker = $1 AND c.is_active = true`,
    [ticker.toUpperCase()]
  );
  return result.rows[0] ?? null;
}

companiesRouter.get(
  "/",
  asyncHandler(async (req, res) => {
    const search = typeof req.query.search === "string" ? `%${req.query.search}%` : "%";
    const limit = Math.min(Number(req.query.limit ?? 20), 100);
    const offset = Number(req.query.offset ?? 0);

    const result = await pool.query(
      `SELECT c.ticker, c.name_ar, s.name_ar AS sector_ar, latest.close AS last_price,
              CASE WHEN prev.close IS NOT NULL AND prev.close <> 0
                   THEN ROUND(((latest.close - prev.close) / prev.close) * 100, 2)
                   ELSE NULL END AS change_pct
       FROM companies c
       LEFT JOIN sectors s ON s.id = c.sector_id
       LEFT JOIN LATERAL (
         SELECT close FROM price_history WHERE company_id = c.id ORDER BY ts DESC LIMIT 1
       ) latest ON true
       LEFT JOIN LATERAL (
         SELECT close FROM price_history WHERE company_id = c.id ORDER BY ts DESC OFFSET 1 LIMIT 1
       ) prev ON true
       WHERE c.is_active = true AND (c.ticker ILIKE $1 OR c.name_ar ILIKE $1)
       ORDER BY c.ticker LIMIT $2 OFFSET $3`,
      [search, limit, offset]
    );
    res.json({
      items: result.rows.map((r) => ({
        ticker: r.ticker,
        name_ar: r.name_ar,
        sector: r.sector_ar,
        last_price: r.last_price !== null ? Number(r.last_price) : null,
        change_pct: r.change_pct !== null ? Number(r.change_pct) : null,
      })),
    });
  })
);

companiesRouter.get(
  "/:ticker",
  asyncHandler(async (req, res) => {
    const company = await findCompanyByTicker(req.params.ticker);
    if (!company) throw notFound("السهم مش موجود");

    const analysis = await getCompanyAnalysis(company.id);
    if (!analysis) throw notFound("لسه مفيش بيانات مالية كافية عن السهم ده");

    res.json({
      ticker: company.ticker,
      name_ar: company.name_ar,
      sector: company.sector_ar,
      summary_ar: company.summary_ar,
      smart_score: analysis.smartScore,
      smart_score_explanation_ar: analysis.explanationAr,
      company_health: {
        profitability: analysis.companyHealth.profitability,
        debt: analysis.companyHealth.debt,
        cash_flow: analysis.companyHealth.cashFlow,
        growth: analysis.companyHealth.growth,
      },
      valuation: analysis.valuation
        ? {
            current_price: analysis.valuation.currentPrice,
            fair_value: analysis.valuation.fairValue,
            gap_pct: analysis.valuation.gapPct,
          }
        : null,
      technical: analysis.technical
        ? {
            trend: analysis.technical.trend,
            support: analysis.technical.support,
            resistance: analysis.technical.resistance,
          }
        : null,
    });
  })
);

companiesRouter.get(
  "/:ticker/financials",
  asyncHandler(async (req, res) => {
    const company = await findCompanyByTicker(req.params.ticker);
    if (!company) throw notFound("السهم مش موجود");

    const result = await pool.query(
      `SELECT fs.period_type, fs.period_end, fs.revenue, fs.net_profit, fs.operating_profit,
              fs.total_debt, fs.total_equity, fs.operating_cash_flow, fs.free_cash_flow,
              fr.pe_ratio, fr.roe, fr.debt_to_equity, fr.profit_margin, fr.revenue_growth_yoy
       FROM financial_statements fs
       LEFT JOIN financial_ratios fr ON fr.financial_statement_id = fs.id
       WHERE fs.company_id = $1
       ORDER BY fs.period_end DESC LIMIT 8`,
      [company.id]
    );
    res.json({ ticker: company.ticker, statements: result.rows });
  })
);

companiesRouter.get(
  "/:ticker/smart-score",
  asyncHandler(async (req, res) => {
    const company = await findCompanyByTicker(req.params.ticker);
    if (!company) throw notFound("السهم مش موجود");

    const analysis = await getCompanyAnalysis(company.id);
    if (!analysis) throw notFound("لسه مفيش بيانات مالية كافية عن السهم ده");

    res.json({
      ticker: company.ticker,
      smart_score: analysis.smartScore,
      explanation_ar: analysis.explanationAr,
      components: {
        financial: analysis.companyHealth,
      },
    });
  })
);

companiesRouter.get(
  "/:ticker/smart-score/history",
  asyncHandler(async (req, res) => {
    const company = await findCompanyByTicker(req.params.ticker);
    if (!company) throw notFound("السهم مش موجود");

    const result = await pool.query(
      `SELECT score, computed_at FROM smart_scores WHERE company_id = $1
       ORDER BY computed_at DESC LIMIT 90`,
      [company.id]
    );
    res.json({
      ticker: company.ticker,
      history: result.rows.map((r) => ({ score: Number(r.score), computed_at: r.computed_at })),
    });
  })
);

companiesRouter.get(
  "/:ticker/valuation",
  asyncHandler(async (req, res) => {
    const company = await findCompanyByTicker(req.params.ticker);
    if (!company) throw notFound("السهم مش موجود");

    const result = await pool.query(
      `SELECT current_price, fair_value, valuation_gap_pct, method, assumptions_ar, computed_at
       FROM valuations WHERE company_id = $1 ORDER BY computed_at DESC LIMIT 1`,
      [company.id]
    );
    const row = result.rows[0];
    if (!row) throw notFound("لسه مفيش تقييم متاح للسهم ده");

    res.json({
      ticker: company.ticker,
      current_price: Number(row.current_price),
      fair_value: Number(row.fair_value),
      gap_pct: Number(row.valuation_gap_pct),
      method: row.method,
      assumptions_ar: row.assumptions_ar,
    });
  })
);

companiesRouter.get(
  "/:ticker/price-history",
  asyncHandler(async (req, res) => {
    const company = await findCompanyByTicker(req.params.ticker);
    if (!company) throw notFound("السهم مش موجود");

    const limit = Math.min(Number(req.query.limit ?? 90), 500);
    const result = await pool.query(
      `SELECT ts, open, high, low, close, volume FROM price_history
       WHERE company_id = $1 ORDER BY ts DESC LIMIT $2`,
      [company.id, limit]
    );
    res.json({ ticker: company.ticker, candles: result.rows.reverse() });
  })
);

companiesRouter.get(
  "/:ticker/news",
  asyncHandler(async (req, res) => {
    const company = await findCompanyByTicker(req.params.ticker);
    if (!company) throw notFound("السهم مش موجود");

    const limit = Math.min(Number(req.query.limit ?? 20), 100);
    const result = await pool.query(
      `SELECT n.id, n.source_name, n.published_at, n.summary_ar, n.sentiment, n.impact_level
       FROM news_articles n
       JOIN news_stock_links l ON l.news_id = n.id
       WHERE l.company_id = $1
       ORDER BY n.published_at DESC LIMIT $2`,
      [company.id, limit]
    );
    res.json({ ticker: company.ticker, items: result.rows });
  })
);
