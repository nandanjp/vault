import { zValidator } from "@hono/zod-validator";
import { rm } from "node:fs/promises";
import { Hono } from "hono";
import { z } from "zod";
import { db } from "../db/client.ts";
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
});

export const photoRoutes = new Hono()
  .get("/", zValidator("query", listQuery), (c) => {
    const { cursor, limit, favourite } = c.req.valid("query");
    const where = [favourite ? "p.favourite = 1" : "1"];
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
  .get("/:id", (c) => {
    const row = find(c.req.param("id"));
    return row === undefined ? c.json({ error: "not found" }, 404) : c.json(present(row));
  })
  .patch("/:id", zValidator("json", z.object({ favourite: z.boolean() })), (c) => {
    const id = c.req.param("id");
    const changed = db()
      .prepare("UPDATE photos SET favourite = ? WHERE id = ?")
      .run(c.req.valid("json").favourite ? 1 : 0, id);
    if (changed.changes === 0) return c.json({ error: "not found" }, 404);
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
