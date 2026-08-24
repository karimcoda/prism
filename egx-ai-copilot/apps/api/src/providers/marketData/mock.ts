import { pool } from "../../db";
import { IndexQuote, MarketDataProvider, Quote } from "./types";

// Dev-only stand-in for a real subscription (Twelve Data / EODHD). Walks
// the last known price by a small random delta so Background Refresh has
// something real to write, without pretending to be a live market feed.
// See the kickoff doc's pre-launch checklist: a real provider key is a
// prerequisite for production, not something code can substitute for.
export class MockMarketDataProvider implements MarketDataProvider {
  readonly name = "mock";

  async getQuote(ticker: string): Promise<Quote | null> {
    const result = await pool.query(
      `SELECT ph.open, ph.high, ph.low, ph.close, ph.volume
       FROM price_history ph
       JOIN companies c ON c.id = ph.company_id
       WHERE c.ticker = $1
       ORDER BY ph.ts DESC LIMIT 1`,
      [ticker]
    );
    const last = result.rows[0];
    if (!last) return null;

    const drift = 1 + (Math.random() - 0.5) * 0.01; // ±0.5%
    const close = Number(last.close) * drift;
    const high = Math.max(close, Number(last.high));
    const low = Math.min(close, Number(last.low));

    return {
      ticker,
      ts: new Date(),
      open: Number(last.close),
      high,
      low,
      close: Math.round(close * 1000) / 1000,
      volume: Math.round(Number(last.volume) * (0.8 + Math.random() * 0.4)),
    };
  }

  async getIndices(indexCodes: string[]): Promise<IndexQuote[]> {
    const result = await pool.query(
      `SELECT DISTINCT ON (index_code) index_code, value, change_pct
       FROM market_indices
       WHERE index_code = ANY($1)
       ORDER BY index_code, ts DESC`,
      [indexCodes]
    );
    return result.rows.map((row) => {
      const drift = 1 + (Math.random() - 0.5) * 0.004;
      const value = Number(row.value) * drift;
      return {
        indexCode: row.index_code,
        ts: new Date(),
        value: Math.round(value * 1000) / 1000,
        changePct: Number(row.change_pct) + (Math.random() - 0.5) * 0.2,
      };
    });
  }
}
