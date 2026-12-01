import { serve } from "@hono/node-server";
import { createApp } from "./app.ts";
import { BUILD_VERSION, dataDir, PORT } from "./config.ts";
import { installShutdownHandlers } from "./shutdown.ts";
import { assertWritable } from "./storage.ts";

const data = dataDir();
if (data !== undefined) assertWritable(data);

const server = serve({ fetch: createApp().fetch, port: PORT }, (info) => {
  console.log(`vault ${BUILD_VERSION} listening on :${info.port}`);
});

installShutdownHandlers(server);
