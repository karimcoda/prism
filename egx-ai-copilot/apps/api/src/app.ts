import cors from "cors";
import express from "express";
import { authRouter } from "./routes/auth";
import { usersRouter } from "./routes/users";
import { marketRouter } from "./routes/market";
import { companiesRouter } from "./routes/companies";
import { screenerRouter } from "./routes/screener";
import { portfolioRouter } from "./routes/portfolio";
import { watchlistRouter } from "./routes/watchlist";
import { newsRouter } from "./routes/news";
import { errorHandler } from "./errors";

export function createApp() {
  const app = express();
  app.use(cors());
  app.use(express.json());

  const v1 = express.Router();
  v1.use("/auth", authRouter);
  v1.use("/users", usersRouter);
  v1.use("/market", marketRouter);
  v1.use("/companies", companiesRouter);
  v1.use("/screener", screenerRouter);
  v1.use("/portfolio", portfolioRouter);
  v1.use("/watchlist", watchlistRouter);
  v1.use("/news", newsRouter);
  app.use("/api/v1", v1);

  app.get("/health", (_req, res) => res.json({ status: "ok" }));

  app.use(errorHandler);
  return app;
}
