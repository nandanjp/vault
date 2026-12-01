import { Hono } from "hono";
import { BUILD_VERSION } from "./config.ts";

export function createApp(): Hono {
  const app = new Hono();

  // The pipeline's acceptance test: proves which build is actually running.
  app.get("/health", (c) => c.json({ status: "ok", version: BUILD_VERSION }));

  return app;
}
