import express from "express";
import cors from "cors";
import helmet from "helmet";
import { join } from "node:path";
import { env } from "./config/env";
import { pool } from "./db/pool";
import routes from "./routes";
import { errorHandler } from "./middleware/errorHandler";

export const app = express();

app.use(helmet());
app.use(cors({ origin: env.CLIENT_ORIGIN, credentials: true }));
app.use(express.json({ limit: "1mb" }));

app.get("/api/v1/health", async (_req, res) => {
  try {
    await pool.query("SELECT 1");
    res.json({ status: "ok", database: "connected" });
  } catch {
    res.status(503).json({ status: "error", database: "unreachable" });
  }
});

app.use("/api/v1", routes);
app.use("/api", (_req, res) => res.status(404).json({ error: "Not found" }));

// Serve the MyTurn frontend from the same domain.
const frontendPath = join(process.cwd(), "public");

app.use(express.static(frontendPath, { index: false }));

// React SPA fallback.
app.use((req, res, next) => {
  if (req.method !== "GET" || !req.accepts("html")) {
    return next();
  }

  res.sendFile(join(frontendPath, "index.html"), (error) => {
    if (error) next(error);
  });
});

app.use(errorHandler);
