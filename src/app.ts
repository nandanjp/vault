import { serveStatic } from "@hono/node-server/serve-static";
import { readFileSync } from "node:fs";
import { Hono } from "hono";
import { authRoutes } from "./auth/routes.ts";
import { ownerOnly } from "./auth/session.ts";
import { collectionRoutes } from "./collections/routes.ts";
import { BUILD_VERSION, publicScheme } from "./config.ts";
import { db } from "./db/client.ts";
import { mediaRoutes } from "./media/routes.ts";
import { eventRoutes } from "./photos/events.ts";
import { photoRoutes } from "./photos/routes.ts";
import { REQUIRED_ONLY } from "./pipeline/required.ts";
import { publicRoutes, WALL_ORDER } from "./public/routes.ts";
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
  .route("/public", publicRoutes)
  .route("/events", eventRoutes);

export type Api = typeof api;

const escapeAttribute = (value: string): string =>
  value.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/**
 * Open Graph tags for the front page: the photo the link points at if it is
 * public, otherwise the newest public one, otherwise no picture at all. A
 * private photo's id in the link gets the same tags as no id, so the preview
 * gives nothing away.
 */
function previewTags(photoId: string | undefined, host: string | undefined): string {
  const ready = `p.public = 1 AND NOT EXISTS (SELECT 1 FROM photo_steps s WHERE s.photo_id = p.id AND s.status <> 'done' AND ${REQUIRED_ONLY})`;
  const pick =
    (photoId === undefined
      ? undefined
      : (db().prepare(`SELECT p.id, p.width, p.height FROM photos p WHERE p.id = ? AND ${ready}`).get(photoId) as PreviewRow | undefined)) ??
    (db().prepare(`SELECT p.id, p.width, p.height FROM photos p WHERE ${ready} ORDER BY ${WALL_ORDER} LIMIT 1`).get() as PreviewRow | undefined);

  const tags: [string, string][] = [
    ["og:type", "website"],
    ["og:title", "vault"],
    ["og:description", "Photographs by Nandan Patel."],
  ];
  if (pick !== undefined && host !== undefined) {
    // The scheme comes from configuration: behind Cloudflare the request
    // itself arrives as plain HTTP.
    tags.push(["og:image", `${publicScheme()}://${host}/media/${pick.id}/display`], ["twitter:card", "summary_large_image"]);
  }
  return tags
    .map(([name, content]) => `<meta ${name.startsWith("og:") ? "property" : "name"}="${name}" content="${escapeAttribute(content)}" />`)
    .join("");
}

type PreviewRow = { id: string; width: number; height: number };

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

  // Access is decided per photo inside, because some are public.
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

    // The front page is the one address that gets shared, so it alone is
    // sent with a preview: a link pasted into a chat shows a photograph, not a
    // blank card. A scraper never runs the SPA, so this has to be in the HTML.
    const template = readFileSync(`${root}/index.html`, "utf8");
    app.get("/", (c) => {
      c.header("Cache-Control", "no-cache");
      return c.html(template.replace("</head>", `${previewTags(c.req.query("photo"), c.req.header("host"))}</head>`));
    });
    app.use("/*", serveStatic({ root }));
    // Client-side routing: anything not matched above is the SPA's problem.
    app.get("*", index);
  }

  return app;
}
