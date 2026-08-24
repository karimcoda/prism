import "dotenv/config";

function required(name: string, fallback?: string): string {
  const value = process.env[name] ?? fallback;
  if (value === undefined) {
    throw new Error(`Missing required env var: ${name}`);
  }
  return value;
}

export const config = {
  port: Number(process.env.PORT ?? 4000),
  databaseUrl: required(
    "DATABASE_URL",
    "postgres://egx:egx_dev_password@localhost:5433/egx_ai_copilot"
  ),
  redisUrl: process.env.REDIS_URL ?? "redis://localhost:6380",
  jwt: {
    accessSecret: required("JWT_ACCESS_SECRET", "change_me_dev_only"),
    refreshSecret: required("JWT_REFRESH_SECRET", "change_me_dev_only_too"),
    accessTtl: process.env.JWT_ACCESS_TTL ?? "15m",
    refreshTtl: process.env.JWT_REFRESH_TTL ?? "30d",
  },
  marketData: {
    provider: (process.env.MARKET_DATA_PROVIDER ?? "mock") as "mock" | "eodhd",
    eodhdApiKey: process.env.EODHD_API_KEY ?? "",
  },
  ai: {
    anthropicApiKey: process.env.ANTHROPIC_API_KEY ?? "",
    model: process.env.ANTHROPIC_MODEL ?? "claude-haiku-4-5-20251001",
  },
};
