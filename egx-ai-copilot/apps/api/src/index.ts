import { createApp } from "./app";
import { config } from "./config";
import { startMarketDataRefreshLoop } from "./jobs/refreshMarketData";

const app = createApp();

app.listen(config.port, () => {
  // eslint-disable-next-line no-console
  console.log(`EGX AI Copilot API listening on port ${config.port}`);
  startMarketDataRefreshLoop();
});
