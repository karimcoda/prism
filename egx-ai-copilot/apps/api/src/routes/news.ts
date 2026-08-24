import { Router } from "express";
import { pool } from "../db";
import { asyncHandler } from "../errors";

export const newsRouter = Router();

newsRouter.get(
  "/",
  asyncHandler(async (req, res) => {
    const limit = Math.min(Number(req.query.limit ?? 20), 100);
    const offset = Number(req.query.offset ?? 0);

    const result = await pool.query(
      `SELECT n.id, n.source_name, n.published_at, n.summary_ar, n.sentiment, n.impact_level,
              array_agg(c.ticker) FILTER (WHERE c.ticker IS NOT NULL) AS tickers
       FROM news_articles n
       LEFT JOIN news_stock_links l ON l.news_id = n.id
       LEFT JOIN companies c ON c.id = l.company_id
       GROUP BY n.id
       ORDER BY n.published_at DESC
       LIMIT $1 OFFSET $2`,
      [limit, offset]
    );
    res.json({
      items: result.rows.map((r) => ({
        id: r.id,
        source_name: r.source_name,
        published_at: r.published_at,
        summary_ar: r.summary_ar,
        sentiment: r.sentiment,
        impact_level: r.impact_level,
        tickers: r.tickers ?? [],
      })),
    });
  })
);
