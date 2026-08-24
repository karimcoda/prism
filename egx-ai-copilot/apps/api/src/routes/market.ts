import { Router } from "express";
import { pool } from "../db";
import { asyncHandler } from "../errors";
import { requireAuth } from "../middleware/auth";
import { getOrCompute, TTL } from "../cache";

export const marketRouter = Router();

marketRouter.get(
  "/indices",
  asyncHandler(async (_req, res) => {
    const indices = await getOrCompute("indices:latest", TTL.indices, async () => {
      const result = await pool.query(
        `SELECT DISTINCT ON (index_code) index_code, value, change_pct, ts
         FROM market_indices ORDER BY index_code, ts DESC`
      );
      return result.rows.map((r) => ({
        index_code: r.index_code,
        value: Number(r.value),
        change_pct: Number(r.change_pct),
        as_of: r.ts,
      }));
    });
    res.json({ items: indices });
  })
);

// Short reason shown on the "أهم الفرص اليوم" card: the first sentence of
// the already-compliant, already-generated explanation — never a fresh
// LLM call, this endpoint is public and can be hit hard.
function firstSentence(text: string | null): string {
  if (!text) return "";
  const [first] = text.split(/(?<=[.!؟])\s/);
  return first ?? text;
}

marketRouter.get(
  "/top-opportunities",
  asyncHandler(async (req, res) => {
    const limit = Math.min(Number(req.query.limit ?? 6), 20);
    const opportunities = await getOrCompute(
      `market:top-opportunities:${limit}`,
      TTL.technical,
      async () => {
        const result = await pool.query(
          `SELECT DISTINCT ON (c.id) c.ticker, s.score, s.explanation_ar
           FROM companies c
           JOIN smart_scores s ON s.company_id = c.id
           WHERE c.is_active = true
           ORDER BY c.id, s.computed_at DESC`
        );
        return result.rows
          .sort((a, b) => Number(b.score) - Number(a.score))
          .slice(0, limit)
          .map((r) => ({
            ticker: r.ticker,
            smart_score: Number(r.score),
            stars: Math.round(Number(r.score) / 20),
            reason_ar: firstSentence(r.explanation_ar),
          }));
      }
    );
    res.json({ items: opportunities });
  })
);

// Daily Brief is deliberately template-based, not LLM-generated: the MVP
// scope wires the AI layer to exactly one prompt (Smart Score explanation,
// per 10-LLM-Prompts.md #1) — see the kickoff doc's step 5.
marketRouter.get(
  "/daily-brief",
  requireAuth,
  asyncHandler(async (req, res) => {
    const indicesResult = await pool.query(
      `SELECT DISTINCT ON (index_code) index_code, change_pct FROM market_indices
       ORDER BY index_code, ts DESC`
    );
    const avgChange =
      indicesResult.rows.reduce((sum, r) => sum + Number(r.change_pct), 0) /
      (indicesResult.rows.length || 1);
    const marketTone = avgChange > 0.2 ? "إيجابي" : avgChange < -0.2 ? "سلبي" : "مستقر";

    const topResult = await pool.query(
      `SELECT DISTINCT ON (c.id) c.ticker, s.score
       FROM companies c JOIN smart_scores s ON s.company_id = c.id
       ORDER BY c.id, s.computed_at DESC`
    );
    const top = topResult.rows.sort((a, b) => Number(b.score) - Number(a.score))[0];

    const portfolioResult = await pool.query(
      `SELECT COUNT(*) AS holdings_count FROM portfolio_holdings h
       JOIN portfolios p ON p.id = h.portfolio_id WHERE p.user_id = $1`,
      [req.userId]
    );
    const holdingsCount = Number(portfolioResult.rows[0]?.holdings_count ?? 0);

    const parts = [`السوق افتتح ${marketTone} اليوم.`];
    if (top) parts.push(`${top.ticker} وصل لأعلى Smart Score حاليًا (${Number(top.score).toFixed(0)}/100).`);
    parts.push(
      holdingsCount > 0
        ? `محفظتك فيها ${holdingsCount} ${holdingsCount === 1 ? "سهم" : "أسهم"}، ومفيش تنبيهات جديدة.`
        : `لسه مفيش أسهم في محفظتك.`
    );

    res.json({ brief_ar: parts.join(" ") });
  })
);
