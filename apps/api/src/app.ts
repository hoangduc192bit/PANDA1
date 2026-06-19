import cors from "cors";
import express from "express";
import { config } from "./config.js";
import { contentRoutes } from "./routes/contentRoutes.js";
import { attemptRoutes } from "./routes/attemptRoutes.js";
import { reviewRoutes } from "./routes/reviewRoutes.js";
import { errorHandler } from "./http/errors.js";

export function createApp() {
  const app = express();

  app.use(cors({ origin: config.corsOrigin }));
  app.use(express.json({ limit: "2mb" }));

  app.get("/health", (_req, res) => {
    res.json({ ok: true });
  });

  app.use("/content", contentRoutes);
  app.use("/attempts", attemptRoutes);
  app.use("/review", reviewRoutes);

  app.use(errorHandler);

  return app;
}
