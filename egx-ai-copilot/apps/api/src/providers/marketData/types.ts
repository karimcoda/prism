export interface Quote {
  ticker: string;
  ts: Date;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export interface IndexQuote {
  indexCode: string;
  ts: Date;
  value: number;
  changePct: number;
}

// One provider, swappable, per 03-Software-Architecture.md §5 and the
// kickoff doc's "اربط مصدر بيانات واحد بس للبداية" instruction. Nothing
// in the rest of the app talks to EODHD/Twelve Data directly — everyone
// goes through this interface.
export interface MarketDataProvider {
  readonly name: string;
  getQuote(ticker: string): Promise<Quote | null>;
  getIndices(indexCodes: string[]): Promise<IndexQuote[]>;
}
