import { Router } from "express";
import { pool } from "../db";
import { asyncHandler } from "../errors";

export const screenerRouter = Router();

screenerRouter.get(
  "/filter",
  asyncHandler(async (req, res) => {
    const peMax = req.query.pe_max !== undefined ? Number(req.query.pe_max) : null;
    const roeMin = req.query.roe_min !== undefined ? Number(req.query.roe_min) : null;
    const growthMin = req.query.growth_min !== undefined ? Number(req.query.growth_min) : null;
    const sector = typeof req.query.sector === "string" ? req.query.sector : null;
    const limit = Math.min(Number(req.query.limit ?? 20), 100);
    const offset = Number(req.query.offset ?? 0);

    const result = await pool.query(
      `SELECT DISTINCT ON (c.id)
              c.ticker, c.name_ar, sec.name_ar AS sector_ar,
              fr.pe_ratio, fr.roe, fr.revenue_growth_yoy,
              s.score AS smart_score
       FROM companies c
       LEFT JOIN sectors sec ON sec.id = c.sector_id
       JOIN financial_statements fs ON fs.company_id = c.id
       JOIN financial_ratios fr ON fr.financial_statement_id = fs.id
       LEFT JOIN smart_scores s ON s.company_id = c.id
       WHERE c.is_active = true
         AND ($1::numeric IS NULL OR fr.pe_ratio <= $1)
         AND ($2::numeric IS NULL OR fr.roe >= $2)
         AND ($3::numeric IS NULL OR fr.revenue_growth_yoy >= $3)
         AND ($4::text IS NULL OR sec.name_ar = $4)
       ORDER BY c.id, fs.period_end DESC, s.computed_at DESC`,
      [peMax, roeMin !== null ? roeMin / 100 : null, growthMin !== null ? growthMin / 100 : null, sector]
    );

    const items = result.rows
      .sort((a, b) => Number(b.smart_score ?? 0) - Number(a.smart_score ?? 0))
      .slice(offset, offset + limit)
      .map((r) => ({
        ticker: r.ticker,
        name_ar: r.name_ar,
        sector: r.sector_ar,
        smart_score: r.smart_score !== null ? Number(r.smart_score) : null,
        pe_ratio: r.pe_ratio !== null ? Number(r.pe_ratio) : null,
        roe: r.roe !== null ? Number(r.roe) : null,
        revenue_growth_yoy: r.revenue_growth_yoy !== null ? Number(r.revenue_growth_yoy) : null,
      }));

    res.json({ items, total: result.rowCount ?? 0 });
  })
);
