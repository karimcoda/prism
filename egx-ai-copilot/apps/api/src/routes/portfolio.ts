import { Router } from "express";
import { z } from "zod";
import { pool } from "../db";
import { asyncHandler, badRequest, notFound } from "../errors";
import { requireAuth } from "../middleware/auth";

export const portfolioRouter = Router();
portfolioRouter.use(requireAuth);

async function getOrCreatePortfolioId(userId: string): Promise<string> {
  const existing = await pool.query("SELECT id FROM portfolios WHERE user_id = $1 LIMIT 1", [userId]);
  if (existing.rows[0]) return existing.rows[0].id;
  const created = await pool.query("INSERT INTO portfolios (user_id) VALUES ($1) RETURNING id", [
    userId,
  ]);
  return created.rows[0].id;
}

portfolioRouter.get(
  "/",
  asyncHandler(async (req, res) => {
    const portfolioId = await getOrCreatePortfolioId(req.userId!);

    const result = await pool.query(
      `SELECT h.id, c.ticker, c.name_ar, h.quantity, h.avg_cost, h.purchase_date,
              latest_price.close AS current_price
       FROM portfolio_holdings h
       JOIN companies c ON c.id = h.company_id
       LEFT JOIN LATERAL (
         SELECT close FROM price_history WHERE company_id = h.company_id ORDER BY ts DESC LIMIT 1
       ) latest_price ON true
       WHERE h.portfolio_id = $1
       ORDER BY c.ticker`,
      [portfolioId]
    );

    let totalValue = 0;
    const holdings = result.rows.map((r) => {
      const quantity = Number(r.quantity);
      const avgCost = Number(r.avg_cost);
      const currentPrice = r.current_price !== null ? Number(r.current_price) : avgCost;
      const marketValue = quantity * currentPrice;
      totalValue += marketValue;
      return {
        id: r.id,
        ticker: r.ticker,
        name_ar: r.name_ar,
        quantity,
        avg_cost: avgCost,
        current_price: currentPrice,
        market_value: Math.round(marketValue * 100) / 100,
        change_pct: avgCost > 0 ? Math.round(((currentPrice - avgCost) / avgCost) * 10000) / 100 : 0,
        purchase_date: r.purchase_date,
      };
    });

    res.json({
      total_value: Math.round(totalValue * 100) / 100,
      holdings,
    });
  })
);

const addHoldingSchema = z.object({
  ticker: z.string().min(1),
  quantity: z.number().positive(),
  avg_cost: z.number().positive(),
  purchase_date: z.string().optional(),
});

portfolioRouter.post(
  "/holdings",
  asyncHandler(async (req, res) => {
    const parsed = addHoldingSchema.safeParse(req.body);
    if (!parsed.success) throw badRequest("بيانات السهم غير صحيحة");
    const { ticker, quantity, avg_cost, purchase_date } = parsed.data;

    const companyResult = await pool.query("SELECT id FROM companies WHERE ticker = $1", [
      ticker.toUpperCase(),
    ]);
    if (!companyResult.rows[0]) throw notFound("السهم مش موجود");

    const portfolioId = await getOrCreatePortfolioId(req.userId!);
    const result = await pool.query(
      `INSERT INTO portfolio_holdings (portfolio_id, company_id, quantity, avg_cost, purchase_date)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (portfolio_id, company_id)
       DO UPDATE SET quantity = EXCLUDED.quantity, avg_cost = EXCLUDED.avg_cost,
                     purchase_date = EXCLUDED.purchase_date
       RETURNING id`,
      [portfolioId, companyResult.rows[0].id, quantity, avg_cost, purchase_date ?? null]
    );
    res.status(201).json({ id: result.rows[0].id });
  })
);

const updateHoldingSchema = z.object({
  quantity: z.number().positive().optional(),
  avg_cost: z.number().positive().optional(),
});

portfolioRouter.patch(
  "/holdings/:id",
  asyncHandler(async (req, res) => {
    const parsed = updateHoldingSchema.safeParse(req.body);
    if (!parsed.success) throw badRequest("بيانات التعديل غير صحيحة");

    const portfolioId = await getOrCreatePortfolioId(req.userId!);
    const fields = parsed.data;
    const setClauses: string[] = [];
    const values: unknown[] = [];
    for (const [key, value] of Object.entries(fields)) {
      values.push(value);
      setClauses.push(`${key} = $${values.length}`);
    }
    if (setClauses.length === 0) {
      res.status(204).end();
      return;
    }
    values.push(req.params.id, portfolioId);
    const result = await pool.query(
      `UPDATE portfolio_holdings SET ${setClauses.join(", ")}
       WHERE id = $${values.length - 1} AND portfolio_id = $${values.length}`,
      values
    );
    if (result.rowCount === 0) throw notFound("العنصر غير موجود في محفظتك");
    res.status(204).end();
  })
);

portfolioRouter.delete(
  "/holdings/:id",
  asyncHandler(async (req, res) => {
    const portfolioId = await getOrCreatePortfolioId(req.userId!);
    const result = await pool.query(
      "DELETE FROM portfolio_holdings WHERE id = $1 AND portfolio_id = $2",
      [req.params.id, portfolioId]
    );
    if (result.rowCount === 0) throw notFound("العنصر غير موجود في محفظتك");
    res.status(204).end();
  })
);
