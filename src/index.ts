import { serve } from "@hono/node-server";
import { createApp } from "./app.ts";
import { BUILD_VERSION, PORT } from "./config.ts";

serve({ fetch: createApp().fetch, port: PORT }, (info) => {
  console.log(`vault ${BUILD_VERSION} listening on :${info.port}`);
});
