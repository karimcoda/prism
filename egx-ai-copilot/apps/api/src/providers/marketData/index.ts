import { config } from "../../config";
import { EodhdMarketDataProvider } from "./eodhd";
import { MockMarketDataProvider } from "./mock";
import { MarketDataProvider } from "./types";

export * from "./types";

function build(): MarketDataProvider {
  if (config.marketData.provider === "eodhd") {
    if (!config.marketData.eodhdApiKey) {
      // eslint-disable-next-line no-console
      console.warn(
        "[market-data] MARKET_DATA_PROVIDER=eodhd but EODHD_API_KEY is empty — " +
          "falling back to the mock provider. Set a real key before launch " +
          "(see the kickoff doc's pre-launch checklist)."
      );
      return new MockMarketDataProvider();
    }
    return new EodhdMarketDataProvider();
  }
  return new MockMarketDataProvider();
}

export const marketDataProvider: MarketDataProvider = build();
