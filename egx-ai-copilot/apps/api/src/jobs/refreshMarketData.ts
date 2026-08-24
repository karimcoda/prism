import { pool } from "../db";
import { marketDataProvider } from "../providers/marketData";
import { invalidate } from "../cache";

const INDEX_CODES = ["EGX30", "EGX70", "EGX100"];

// Background Refresh per 13-Cache-Engine.md: keep the most-requested data
// warm on a schedule instead of computing it on the request path. This is
// the only place that calls the external provider — everything else reads
// from Postgres/Redis.
export async function refreshMarketData(): Promise<void> {
  const companies = await pool.query<{ id: string; ticker: string }>(
    "SELECT id, ticker FROM companies WHERE is_active = true"
  );

  for (const company of companies.rows) {
    try {
      const quote = await marketDataProvider.getQuote(company.ticker);
      if (!quote) continue;
      await pool.query(
        `INSERT INTO price_history (company_id, ts, open, high, low, close, volume)
         VALUES ($1, $2, $3, $4, $5, $6, $7)
         ON CONFLICT (company_id, ts) DO NOTHING`,
        [company.id, quote.ts, quote.open, quote.high, quote.low, quote.close, quote.volume]
      );
      await invalidate(`price:${company.ticker}`);
    } catch (err) {
      // eslint-disable-next-line no-console
      console.error(`[refresh] failed to refresh ${company.ticker}:`, err);
    }
  }

  try {
    const indices = await marketDataProvider.getIndices(INDEX_CODES);
    for (const index of indices) {
      await pool.query(
        `INSERT INTO market_indices (index_code, ts, value, change_pct) VALUES ($1, $2, $3, $4)`,
        [index.indexCode, index.ts, index.value, index.changePct]
      );
    }
    if (indices.length > 0) await invalidate("indices:latest");
  } catch (err) {
    // eslint-disable-next-line no-console
    console.error("[refresh] failed to refresh indices:", err);
  }
}

const REFRESH_INTERVAL_MS = 5 * 60 * 1000; // 5 minutes, per Cache Engine doc

export function startMarketDataRefreshLoop(): NodeJS.Timeout {
  refreshMarketData().catch((err) => console.error("[refresh] initial run failed:", err));
  return setInterval(() => {
    refreshMarketData().catch((err) => console.error("[refresh] run failed:", err));
  }, REFRESH_INTERVAL_MS);
}
