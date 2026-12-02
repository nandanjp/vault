import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import { Readable } from "node:stream";
import { Hono } from "hono";
import { db } from "../db/client.ts";
import { derivedPath, originalPath } from "../storage/store.ts";

type Row = { sha256: string; filename: string };

const find = (id: string) => db().prepare("SELECT sha256, filename FROM photos WHERE id = ?").get(id) as Row | undefined;

async function send(path: string, headers: Record<string, string>): Promise<Response> {
  const info = await stat(path).catch(() => undefined);
  // Not processed yet, or failed: the row exists and the file does not.
  if (info === undefined) return new Response("not found", { status: 404, headers: { "Cache-Control": "no-store" } });
  return new Response(Readable.toWeb(createReadStream(path)) as ReadableStream, {
    headers: { ...headers, "Content-Length": String(info.size) },
  });
}

// `private` keeps Cloudflare from caching the owner's photos (ADR-0009). The
// bytes behind a URL only change if derivatives are regenerated, and then the
// URL gains a new version parameter.
const PRIVATE_FOREVER = "private, max-age=31536000, immutable";

/** The only way image bytes leave the server. Owner-only until photos can be made public. */
export const mediaRoutes = new Hono()
  .get("/:id/:kind{thumb|display}", async (c) => {
    const photo = find(c.req.param("id"));
    if (photo === undefined) return c.notFound();
    return send(derivedPath(photo.sha256, c.req.param("kind") as "thumb" | "display"), {
      "Content-Type": "image/webp",
      "Cache-Control": PRIVATE_FOREVER,
    });
  })
  // The untouched file, as a download. Never embedded, never public (ADR-0008).
  .get("/:id/original", async (c) => {
    const photo = find(c.req.param("id"));
    if (photo === undefined) return c.notFound();
    return send(originalPath(photo.sha256), {
      "Content-Type": "image/jpeg",
      "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(photo.filename)}`,
      "Cache-Control": "private, no-store",
    });
  });
