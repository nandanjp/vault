import { serve } from "@hono/node-server";
import { createApp } from "./app.ts";
import { BUILD_VERSION, dataDir, PORT } from "./config.ts";
import { closeDatabase, openDatabase } from "./db/client.ts";
import { closeStreams } from "./events.ts";
import { startPipeline, stopPipeline } from "./pipeline/runner.ts";
import { installShutdownHandlers } from "./shutdown.ts";
import { openStore } from "./storage/store.ts";

// Before listening: a volume that cannot be written, or a migration that
// fails, should stop the rollout and not surface at the first request.
openStore(dataDir());
openDatabase(dataDir());
startPipeline();

// Present in the image, absent when running from source.
const staticRoot = process.env.NODE_ENV === "production" ? "./dist/public" : undefined;

const server = serve({ fetch: createApp({ staticRoot }).fetch, port: PORT }, (info) => {
  console.log(`vault ${BUILD_VERSION} listening on :${info.port}`);
});

installShutdownHandlers(server, {
  // Event streams never end on their own and would hold the listener open.
  beforeClose: closeStreams,
  afterClose: () => {
    stopPipeline();
    closeDatabase();
  },
});
