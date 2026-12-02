import { zValidator } from "@hono/zod-validator";
import { rm } from "node:fs/promises";
import { Hono } from "hono";
import { z } from "zod";
import { db } from "../db/client.ts";
import { REQUIRED_ONLY } from "../pipeline/required.ts";
import { WALL_ORDER } from "../public/routes.ts";
import { retryFailed } from "../pipeline/runner.ts";
import { present, SELECT, type Row } from "./shape.ts";
import { derivedDir, originalPath } from "../storage/store.ts";

const find = (id: string) => db().prepare(`${SELECT} WHERE p.id = ?`).get(id) as Row | undefined;

const listQuery = z.object({
  // "<sortAt>|<id>" of the last photo already held: keyset paging, so a photo
  // added or deleted mid-scroll cannot shift the pages.
  cursor: z.string().regex(/^[^|]+\|[^|]+$/).optional(),
  limit: z.coerce.number().int().min(1).max(500).default(200),
  favourite: z.enum(["true"]).optional(),
  public: z.enum(["true"]).optional(),
});

export const photoRoutes = new Hono()
  .get("/", zValidator("query", listQuery), (c) => {
    const { cursor, limit, favourite, public: isPublic } = c.req.valid("query");
    // A photo still being processed is left out. It has no date yet, so it
    // would sit at the top and then jump to its place; this way it arrives
    // once, where it belongs. A failed one is listed, so it can be dealt with.
    const settled = `NOT EXISTS (SELECT 1 FROM photo_steps s WHERE s.photo_id = p.id AND s.status = 'pending' AND ${REQUIRED_ONLY})`;
    const where = [`${favourite ? "p.favourite = 1" : isPublic ? "p.public = 1" : "1"} AND ${settled}`];
    const params: (string | number)[] = [];
    if (cursor !== undefined) {
      const [sortAt, id] = cursor.split("|") as [string, string];
      where.push("(p.sort_at, p.id) < (?, ?)");
      params.push(sortAt, id);
    }
    // One more than asked for: its presence is what says there is another page.
    const rows = db()
      .prepare(`${SELECT} WHERE ${where.join(" AND ")} ORDER BY p.sort_at DESC, p.id DESC LIMIT ?`)
      .all(...params, limit + 1) as Row[];
    const page = rows.slice(0, limit);
    const last = page.at(-1);
    const total = db()
      .prepare(`SELECT COUNT(*) AS n FROM photos p WHERE ${where[0]}`)
      .get() as { n: number };
    return c.json({
      photos: page.map(present),
      next: rows.length > limit && last !== undefined ? `${last.sort_at}|${last.id}` : null,
      total: total.n,
    });
  })
  // The front page as the owner arranges it: every public photo, in the order
  // visitors see. Registered ahead of "/:id", which would otherwise take it.
  .get("/front-page", (c) => {
    const rows = db().prepare(`${SELECT} WHERE p.public = 1 ORDER BY ${WALL_ORDER}`).all() as Row[];
    return c.json({ photos: rows.map(present) });
  })
  // The whole order at once. Ids that are not public are ignored; a public
  // photo left out keeps no place and so goes to the front.
  .put("/front-page/order", zValidator("json", z.object({ photoIds: z.array(z.string().min(1).max(64)).max(2000) })), (c) => {
    db().exec("BEGIN IMMEDIATE");
    try {
      db().exec("UPDATE photos SET public_position = NULL WHERE public_position IS NOT NULL");
      const place = db().prepare("UPDATE photos SET public_position = ? WHERE id = ? AND public = 1");
      c.req.valid("json").photoIds.forEach((id, index) => place.run(index + 1, id));
      db().exec("COMMIT");
    } catch (error) {
      db().exec("ROLLBACK");
      throw error;
    }
    const rows = db().prepare(`${SELECT} WHERE p.public = 1 ORDER BY ${WALL_ORDER}`).all() as Row[];
    return c.json({ photos: rows.map(present) });
  })
  .get("/:id", (c) => {
    const row = find(c.req.param("id"));
    return row === undefined ? c.json({ error: "not found" }, 404) : c.json(present(row));
  })
  .patch("/:id", zValidator("json", z.object({ favourite: z.boolean().optional(), public: z.boolean().optional() })), (c) => {
    const id = c.req.param("id");
    if (find(id) === undefined) return c.json({ error: "not found" }, 404);
    const body = c.req.valid("json");
    if (body.favourite !== undefined) db().prepare("UPDATE photos SET favourite = ? WHERE id = ?").run(body.favourite ? 1 : 0, id);
    if (body.public !== undefined) {
      // The time is only moved when the photo goes from private to public,
      // so saying "public" twice does not send it to the front of the page.
      db()
        .prepare(
          `UPDATE photos SET public = ?1,
             published_at = CASE WHEN ?1 = 1 AND public = 0 THEN strftime('%Y-%m-%dT%H:%M:%fZ', 'now') ELSE published_at END,
             -- Taken off the front page, it gives up its place there.
             public_position = CASE WHEN ?1 = 1 THEN public_position ELSE NULL END
           WHERE id = ?2`,
        )
        .run(body.public ? 1 : 0, id);
    }
    return c.json(present(find(id)!));
  })
  .delete("/:id", async (c) => {
    const row = find(c.req.param("id"));
    if (row === undefined) return c.json({ error: "not found" }, 404);
    // The row first, then the files. A crash in between leaves files nothing
    // points at, which waste space; the other order would leave a photo that
    // cannot be shown (ADR-0005).
    db().prepare("DELETE FROM photos WHERE id = ?").run(row.id);
    await rm(derivedDir(row.sha256), { recursive: true, force: true });
    await rm(originalPath(row.sha256), { force: true });
    return c.json({ deleted: row.id });
  })
  .post("/:id/retry", (c) => {
    const id = c.req.param("id");
    if (find(id) === undefined) return c.json({ error: "not found" }, 404);
    retryFailed(id);
    return c.json(present(find(id)!));
  });
