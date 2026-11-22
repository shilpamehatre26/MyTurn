
import { app } from "./app";
import { env } from "./config/env";
import { pool } from "./db/pool";
import { startJobs } from "./jobs";
import { cloudwatchLog } from "./services/cloudwatch";

async function start() {
  try {
    await pool.query("SELECT 1");

    console.log("Database connected");
    void cloudwatchLog("INFO", "Database connected successfully");

    startJobs();

    void cloudwatchLog("INFO", "Background jobs started");
  } catch (e) {
    const error = e as Error;

    console.error(
      "DATABASE CONNECTION FAILED. Check DATABASE_URL in server/.env and make sure PostgreSQL is running.\n  Reason:",
      error.message
    );

    void cloudwatchLog("ERROR", "Database connection failed", {
      error: error.message,
    });
  }

  const server = app.listen(env.PORT, () => {
    console.log(`MyTurn API on http://localhost:${env.PORT}`);

    void cloudwatchLog("INFO", "MyTurn backend started", {
      port: env.PORT,
      environment: process.env.NODE_ENV || "development",
    });
  });

  server.on("error", (e) => {
    const error = e as Error;

    console.error("Server failed to start:", error.message);

    void cloudwatchLog("ERROR", "MyTurn server failed to start", {
      error: error.message,
    });

    process.exit(1);
  });
}

process.on("unhandledRejection", (reason) => {
  console.error("Unhandled rejection:", reason);

  void cloudwatchLog("ERROR", "Unhandled promise rejection", {
    error: String(reason),
  });
});

start();
