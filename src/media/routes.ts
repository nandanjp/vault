import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import { Readable } from "node:stream";
import { Hono } from "hono";
import { isOwner } from "../auth/session.ts";
import { db } from "../db/client.ts";
import { derivedPath, originalPath } from "../storage/store.ts";

type Row = { sha256: string; filename: string; public: number };

const find = (id: string) =>
  db().prepare("SELECT sha256, filename, public FROM photos WHERE id = ?").get(id) as Row | undefined;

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
// A public photo may be cached by anyone, Cloudflare included, but not for
// long: this is how soon a photo made private again stops being served.
const PUBLIC_BRIEFLY = "public, max-age=300";

/**
 * The only way image bytes leave the server. The owner may have anything.
 * A visitor may have the thumbnail, medium and display copies of a public photo,
 * and is told everything else does not exist — the same answer whether the
 * id is private or made up, so ids cannot be probed.
 */
export const mediaRoutes = new Hono()
  .get("/:id/:kind{thumb|medium|display}", async (c) => {
    const photo = find(c.req.param("id"));
    if (photo === undefined || (photo.public !== 1 && !(await isOwner(c)))) return c.notFound();
    return send(derivedPath(photo.sha256, c.req.param("kind") as "thumb" | "medium" | "display"), {
      "Content-Type": "image/webp",
      "Cache-Control": photo.public === 1 ? PUBLIC_BRIEFLY : PRIVATE_FOREVER,
    });
  })
  // The untouched file, as a download. Never embedded, never public (ADR-0008).
  .get("/:id/original", async (c) => {
    const photo = find(c.req.param("id"));
    if (photo === undefined || !(await isOwner(c))) return c.notFound();
    return send(originalPath(photo.sha256), {
      "Content-Type": "image/jpeg",
      "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(photo.filename)}`,
      "Cache-Control": "private, no-store",
    });
  });
