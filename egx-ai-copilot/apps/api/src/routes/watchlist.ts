import { Router } from "express";
import { z } from "zod";
import { pool } from "../db";
import { asyncHandler, badRequest, notFound } from "../errors";
import { requireAuth } from "../middleware/auth";

export const watchlistRouter = Router();
watchlistRouter.use(requireAuth);

async function getOrCreateWatchlistId(userId: string): Promise<string> {
  const existing = await pool.query("SELECT id FROM watchlists WHERE user_id = $1 LIMIT 1", [
    userId,
  ]);
  if (existing.rows[0]) return existing.rows[0].id;
  const created = await pool.query("INSERT INTO watchlists (user_id) VALUES ($1) RETURNING id", [
    userId,
  ]);
  return created.rows[0].id;
}

watchlistRouter.get(
  "/",
  asyncHandler(async (req, res) => {
    const watchlistId = await getOrCreateWatchlistId(req.userId!);
    const result = await pool.query(
      `SELECT DISTINCT ON (c.id) c.ticker, c.name_ar, sec.name_ar AS sector_ar, s.score AS smart_score
       FROM watchlist_items w
       JOIN companies c ON c.id = w.company_id
       LEFT JOIN sectors sec ON sec.id = c.sector_id
       LEFT JOIN smart_scores s ON s.company_id = c.id
       WHERE w.watchlist_id = $1
       ORDER BY c.id, s.computed_at DESC`,
      [watchlistId]
    );
    res.json({
      items: result.rows.map((r) => ({
        ticker: r.ticker,
        name_ar: r.name_ar,
        sector: r.sector_ar,
        smart_score: r.smart_score !== null ? Number(r.smart_score) : null,
      })),
    });
  })
);

const addItemSchema = z.object({ ticker: z.string().min(1) });

watchlistRouter.post(
  "/items",
  asyncHandler(async (req, res) => {
    const parsed = addItemSchema.safeParse(req.body);
    if (!parsed.success) throw badRequest("رمز السهم مطلوب");

    const companyResult = await pool.query("SELECT id FROM companies WHERE ticker = $1", [
      parsed.data.ticker.toUpperCase(),
    ]);
    if (!companyResult.rows[0]) throw notFound("السهم مش موجود");

    const watchlistId = await getOrCreateWatchlistId(req.userId!);
    await pool.query(
      `INSERT INTO watchlist_items (watchlist_id, company_id) VALUES ($1, $2)
       ON CONFLICT DO NOTHING`,
      [watchlistId, companyResult.rows[0].id]
    );
    res.status(201).end();
  })
);

watchlistRouter.delete(
  "/items/:ticker",
  asyncHandler(async (req, res) => {
    const watchlistId = await getOrCreateWatchlistId(req.userId!);
    const result = await pool.query(
      `DELETE FROM watchlist_items WHERE watchlist_id = $1
       AND company_id = (SELECT id FROM companies WHERE ticker = $2)`,
      [watchlistId, req.params.ticker.toUpperCase()]
    );
    if (result.rowCount === 0) throw notFound("السهم مش في قائمة المتابعة");
    res.status(204).end();
  })
);
