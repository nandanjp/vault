import { serveStatic } from "@hono/node-server/serve-static";
import { Hono } from "hono";
import { authRoutes } from "./auth/routes.ts";
import { ownerOnly, ownerOnlyMedia } from "./auth/session.ts";
import { collectionRoutes } from "./collections/routes.ts";
import { BUILD_VERSION } from "./config.ts";
import { mediaRoutes } from "./media/routes.ts";
import { eventRoutes } from "./photos/events.ts";
import { photoRoutes } from "./photos/routes.ts";
import { isReady } from "./readiness.ts";
import { uploadRoutes } from "./uploads/routes.ts";

export type AppOptions = {
  /** Where the built SPA lives, relative to cwd. Omitted when running from source. */
  staticRoot?: string;
};

// Chained, so the SPA's typed client can read the routes off this value.
const api = new Hono()
  .use("*", ownerOnly)
  .route("/auth", authRoutes)
  .route("/uploads", uploadRoutes)
  .route("/photos", photoRoutes)
  .route("/collections", collectionRoutes)
  .route("/events", eventRoutes);

export type Api = typeof api;

export function createApp(options: AppOptions = {}): Hono {
  const app = new Hono();

  // The pipeline's acceptance test: proves which build is actually running.
  app.get("/health", (c) => c.json({ status: "ok", version: BUILD_VERSION }));

  // Answers 200 even while draining. A draining pod is alive, and restarting
  // it would kill the in-flight requests shutdown is waiting on.
  app.get("/health/live", (c) => c.json({ status: "ok" }));

  app.get("/health/ready", (c) =>
    isReady() ? c.json({ status: "ready" }) : c.json({ status: "draining" }, 503),
  );

  app.route("/api", api);

  app.use("/media/*", ownerOnlyMedia);
  app.route("/media", mediaRoutes);
  app.all("/media/*", (c) => c.notFound());

  // Ahead of the static handler, so an unknown API path answers as an API
  // rather than being handed the SPA's index.html with a 200.
  app.all("/api/*", (c) => c.json({ error: "not found" }, 404));

  if (options.staticRoot !== undefined) {
    const root = options.staticRoot;

    // Vite names these by content hash, so a URL never changes meaning.
    app.use(
      "/assets/*",
      serveStatic({
        root,
        onFound: (_path, c) => c.header("Cache-Control", "public, max-age=31536000, immutable"),
      }),
    );
    // A missing asset is a 404, not the SPA: a stale tab asking for a chunk
    // from the previous build must not be handed HTML to run as JavaScript.
    // Never cached: Cloudflare would otherwise hold a 404 for a script path.
    app.all("/assets/*", (c) => {
      c.header("Cache-Control", "no-store");
      return c.notFound();
    });

    // Revalidated every time: index.html is the only pointer to the hashed
    // assets, and a cached copy would pin a browser to an old build.
    const index = serveStatic({
      path: `${root}/index.html`,
      onFound: (_path, c) => c.header("Cache-Control", "no-cache"),
    });

    app.get("/", index);
    app.use("/*", serveStatic({ root }));
    // Client-side routing: anything not matched above is the SPA's problem.
    app.get("*", index);
  }

  return app;
}
