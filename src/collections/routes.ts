import { zValidator } from "@hono/zod-validator";
import { randomBytes } from "node:crypto";
import { Hono } from "hono";
import { z } from "zod";
import { db } from "../db/client.ts";
import { present, SELECT, type Row } from "../photos/shape.ts";
import { MOOD_LIMIT } from "./limits.ts";

type CollectionRow = {
  id: string;
  kind: "album" | "mood";
  title: string;
  description: string;
  cover_photo_id: string | null;
  created_at: string;
  count: number;
  first_photo_id: string | null;
  preview: string;
};

const COLLECTIONS = `
  SELECT c.id, c.kind, c.title, c.description, c.cover_photo_id, c.created_at,
    (SELECT COUNT(*) FROM collection_photos cp WHERE cp.collection_id = c.id) AS count,
    (SELECT cp.photo_id FROM collection_photos cp WHERE cp.collection_id = c.id ORDER BY cp.position LIMIT 1) AS first_photo_id,
    (SELECT json_group_array(photo_id) FROM (
      SELECT cp.photo_id FROM collection_photos cp WHERE cp.collection_id = c.id ORDER BY cp.position LIMIT ${MOOD_LIMIT}
    )) AS preview
  FROM collections c`;

const summary = (row: CollectionRow) => ({
  id: row.id,
  kind: row.kind,
  title: row.title,
  description: row.description,
  count: row.count,
  /** The chosen cover, or the first photo when none is chosen; null only when empty. */
  coverPhotoId: row.cover_photo_id ?? row.first_photo_id,
  /** Its first photos in order: enough to draw a whole mood without opening it. */
  preview: JSON.parse(row.preview) as string[],
  createdAt: row.created_at,
});

const find = (id: string) => db().prepare(`${COLLECTIONS} WHERE c.id = ?`).get(id) as CollectionRow | undefined;

function detail(row: CollectionRow) {
  const photos = db()
    .prepare(`${SELECT} JOIN collection_photos cp ON cp.photo_id = p.id WHERE cp.collection_id = ? ORDER BY cp.position`)
    .all(row.id) as Row[];
  return { ...summary(row), photos: photos.map(present) };
}

/** Several statements that must all land or none: a reorder, an append. */
function transaction<T>(work: () => T): T {
  db().exec("BEGIN IMMEDIATE");
  try {
    const result = work();
    db().exec("COMMIT");
    return result;
  } catch (error) {
    db().exec("ROLLBACK");
    throw error;
  }
}

const title = z.string().trim().min(1).max(120);
const photoIds = z.array(z.string().min(1).max(64)).min(1).max(2000);
const kind = z.enum(["album", "mood"]);

export const collectionRoutes = new Hono()
  .get("/", zValidator("query", z.object({ kind })), (c) => {
    const rows = db()
      .prepare(`${COLLECTIONS} WHERE c.kind = ? ORDER BY c.created_at DESC`)
      .all(c.req.valid("query").kind) as CollectionRow[];
    return c.json({ collections: rows.map(summary) });
  })
  .post("/", zValidator("json", z.object({ kind, title })), (c) => {
    const body = c.req.valid("json");
    const id = randomBytes(9).toString("base64url");
    db().prepare("INSERT INTO collections (id, kind, title) VALUES (?, ?, ?)").run(id, body.kind, body.title);
    return c.json(summary(find(id)!), 201);
  })
  .get("/:id", (c) => {
    const row = find(c.req.param("id"));
    return row === undefined ? c.json({ error: "not found" }, 404) : c.json(detail(row));
  })
  .patch(
    "/:id",
    zValidator(
      "json",
      z.object({
        title: title.optional(),
        description: z.string().trim().max(2000).optional(),
        coverPhotoId: z.string().nullable().optional(),
      }),
    ),
    (c) => {
      const id = c.req.param("id");
      if (find(id) === undefined) return c.json({ error: "not found" }, 404);
      const body = c.req.valid("json");
      if (body.title !== undefined) db().prepare("UPDATE collections SET title = ? WHERE id = ?").run(body.title, id);
      if (body.description !== undefined) db().prepare("UPDATE collections SET description = ? WHERE id = ?").run(body.description, id);
      if (body.coverPhotoId !== undefined) {
        // A cover has to be one of the collection's own photos.
        const member =
          body.coverPhotoId === null ||
          db().prepare("SELECT 1 FROM collection_photos WHERE collection_id = ? AND photo_id = ?").get(id, body.coverPhotoId) !== undefined;
        if (!member) return c.json({ error: "the cover must be a photo in the collection" }, 422);
        db().prepare("UPDATE collections SET cover_photo_id = ? WHERE id = ?").run(body.coverPhotoId, id);
      }
      return c.json(summary(find(id)!));
    },
  )
  // The photos themselves are untouched; only the grouping goes.
  .delete("/:id", (c) => {
    const removed = db().prepare("DELETE FROM collections WHERE id = ?").run(c.req.param("id"));
    return removed.changes === 0 ? c.json({ error: "not found" }, 404) : c.json({ deleted: c.req.param("id") });
  })
  // Appends, in the order given. A photo already present keeps its place.
  .post("/:id/photos", zValidator("json", z.object({ photoIds })), (c) => {
    const id = c.req.param("id");
    const collection = find(id);
    if (collection === undefined) return c.json({ error: "not found" }, 404);

    if (collection.kind === "mood") {
      // Counted the way the insert below will behave: real photos, each once,
      // not already here. All or nothing, so a mood is never left part-added.
      const wanted = [...new Set(c.req.valid("json").photoIds)];
      const fresh = db()
        .prepare(
          `SELECT COUNT(*) AS n FROM photos WHERE id IN (SELECT value FROM json_each(?))
           AND id NOT IN (SELECT photo_id FROM collection_photos WHERE collection_id = ?)`,
        )
        .get(JSON.stringify(wanted), id) as { n: number };
      if (collection.count + fresh.n > MOOD_LIMIT) {
        return c.json({ error: `a mood holds at most ${MOOD_LIMIT} photos` }, 422);
      }
    }

    transaction(() => {
      const last = db().prepare("SELECT COALESCE(MAX(position), 0) AS n FROM collection_photos WHERE collection_id = ?").get(id) as { n: number };
      // Through the photos table, so an id that does not exist adds nothing.
      const insert = db().prepare(
        "INSERT INTO collection_photos (collection_id, photo_id, position) SELECT ?, id, ? FROM photos WHERE id = ? ON CONFLICT DO NOTHING",
      );
      c.req.valid("json").photoIds.forEach((photoId, index) => insert.run(id, last.n + index + 1, photoId));
    });
    return c.json(detail(find(id)!));
  })
  .delete("/:id/photos", zValidator("json", z.object({ photoIds })), (c) => {
    const id = c.req.param("id");
    if (find(id) === undefined) return c.json({ error: "not found" }, 404);
    transaction(() => {
      const remove = db().prepare("DELETE FROM collection_photos WHERE collection_id = ? AND photo_id = ?");
      const uncover = db().prepare("UPDATE collections SET cover_photo_id = NULL WHERE id = ? AND cover_photo_id = ?");
      for (const photoId of c.req.valid("json").photoIds) {
        remove.run(id, photoId);
        uncover.run(id, photoId);
      }
    });
    return c.json(detail(find(id)!));
  })
  // The whole order at once. Ids not in the collection are ignored, and any
  // member left out keeps its relative place after the ones named.
  .put("/:id/order", zValidator("json", z.object({ photoIds })), (c) => {
    const id = c.req.param("id");
    if (find(id) === undefined) return c.json({ error: "not found" }, 404);
    transaction(() => {
      const total = (db().prepare("SELECT COUNT(*) AS n FROM collection_photos WHERE collection_id = ?").get(id) as { n: number }).n;
      // Clear of every position being assigned, so the unnamed ones sort last.
      db().prepare("UPDATE collection_photos SET position = position + ? WHERE collection_id = ?").run(total + 2000, id);
      const place = db().prepare("UPDATE collection_photos SET position = ? WHERE collection_id = ? AND photo_id = ?");
      c.req.valid("json").photoIds.forEach((photoId, index) => place.run(index + 1, id, photoId));
    });
    return c.json(detail(find(id)!));
  });
