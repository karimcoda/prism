import { config } from "../../config";
import { IndexQuote, MarketDataProvider, Quote } from "./types";

const BASE_URL = "https://eodhd.com/api";

// EODHD real-time endpoint. Exchange suffix and index symbol format are
// documented as best-effort here — verify against EODHD's own docs before
// relying on this for a real launch (03-Software-Architecture.md §5 flags
// EGX coverage as something to confirm directly with the provider, not
// assume from general documentation).
export class EodhdMarketDataProvider implements MarketDataProvider {
  readonly name = "eodhd";

  private async fetchJson(path: string): Promise<any> {
    const url = `${BASE_URL}${path}${path.includes("?") ? "&" : "?"}api_token=${config.marketData.eodhdApiKey}&fmt=json`;
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error(`EODHD request failed: ${response.status} ${response.statusText}`);
    }
    return response.json();
  }

  async getQuote(ticker: string): Promise<Quote | null> {
    const data = await this.fetchJson(`/real-time/${ticker}.EGX`);
    if (!data || data.close === undefined) return null;
    return {
      ticker,
      ts: new Date((data.timestamp ?? Date.now() / 1000) * 1000),
      open: Number(data.open),
      high: Number(data.high),
      low: Number(data.low),
      close: Number(data.close),
      volume: Number(data.volume ?? 0),
    };
  }

  async getIndices(indexCodes: string[]): Promise<IndexQuote[]> {
    const results: IndexQuote[] = [];
    for (const code of indexCodes) {
      try {
        const data = await this.fetchJson(`/real-time/${code}.INDX`);
        if (!data || data.close === undefined) continue;
        results.push({
          indexCode: code,
          ts: new Date((data.timestamp ?? Date.now() / 1000) * 1000),
          value: Number(data.close),
          changePct: Number(data.change_p ?? 0),
        });
      } catch {
        // One index failing shouldn't take the others down; the caller
        // falls back to the last DB snapshot for whatever is missing.
      }
    }
    return results;
  }
}
