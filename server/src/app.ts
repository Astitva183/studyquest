import cookieParser from "cookie-parser";
import express from "express";
import { config } from "./config";
import { dbKind } from "./db/client";
import { errorHandler, HttpError } from "./lib/http";
import { authRouter } from "./routes/auth";
import { gameRouter } from "./routes/game";

export function createApp() {
  const app = express();
  app.disable("x-powered-by");
  app.use(express.json({ limit: "1mb" }));
  app.use(cookieParser());

  // Same-origin in dev (Vite proxies /api). Allow the configured client origin for split deployments.
  app.use((req, res, next) => {
    const origin = req.headers.origin;
    if (origin && origin === config.clientOrigin) {
      res.setHeader("Access-Control-Allow-Origin", origin);
      res.setHeader("Vary", "Origin");
      res.setHeader("Access-Control-Allow-Credentials", "true");
      res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
      res.setHeader("Access-Control-Allow-Methods", "GET, POST, PATCH, DELETE, OPTIONS");
      if (req.method === "OPTIONS") return void res.sendStatus(204);
    }
    next();
  });

  app.get("/api/health", (_req, res) => res.json({ ok: true, db: dbKind() }));
  app.use("/api/auth", authRouter);
  app.use("/api", gameRouter);

  app.use("/api", (_req, _res, next) => next(new HttpError(404, "No such route", "not_found")));
  app.use(errorHandler);
  return app;
}
