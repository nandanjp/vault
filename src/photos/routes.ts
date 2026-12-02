import { zValidator } from "@hono/zod-validator";
import { rm } from "node:fs/promises";
import { Hono } from "hono";
import { z } from "zod";
import { db } from "../db/client.ts";
import type { PhotoStatus } from "../events.ts";
import { retryFailed } from "../pipeline/runner.ts";
import { derivedDir, originalPath } from "../storage/store.ts";

type Row = {
  id: string;
  sha256: string;
  filename: string;
  bytes: number;
  width: number | null;
  height: number | null;
  taken_at: string | null;
  sort_at: string;
  exif: string | null;
  favourite: number;
  created_at: string;
  failed: number;
  pending: number;
};

// Status is read off the steps every time, never stored, so it cannot drift
// from them (ADR-0006).
const SELECT = `
  SELECT p.id, p.sha256, p.filename, p.bytes, p.width, p.height, p.taken_at, p.sort_at, p.exif, p.favourite, p.created_at,
    (SELECT COUNT(*) FROM photo_steps s WHERE s.photo_id = p.id AND s.status = 'failed') AS failed,
    (SELECT COUNT(*) FROM photo_steps s WHERE s.photo_id = p.id AND s.status = 'pending') AS pending
  FROM photos p`;

const present = (row: Row) => ({
  id: row.id,
  filename: row.filename,
  bytes: row.bytes,
  width: row.width,
  height: row.height,
  /** The camera's wall clock, no zone; null if the file did not carry one. */
  takenAt: row.taken_at,
  /** Its place on the timeline: takenAt, or the upload time when that is missing. */
  sortAt: row.sort_at,
  exif: row.exif === null ? null : (JSON.parse(row.exif) as Record<string, string | number>),
  favourite: row.favourite === 1,
  uploadedAt: row.created_at,
  status: (row.failed > 0 ? "failed" : row.pending > 0 ? "processing" : "ready") as PhotoStatus,
});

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
