import { Hono } from "hono";
import { db } from "../db/client.ts";
import { REQUIRED_ONLY } from "../pipeline/required.ts";

/**
 * The front page's order: photos not yet placed by hand first, newest
 * published first, then the placed ones in the owner's order.
 */
export const WALL_ORDER = "(p.public_position IS NOT NULL), p.public_position, p.published_at DESC, p.id DESC";

type Row = { id: string; width: number; height: number; taken_at: string | null };

/**
 * What a visitor may know about a photo: that it exists, its shape, and the
 * month it was taken. No filename, no camera, no exact time — those say more
 * about the owner than a picture on a wall should.
 */
const present = (row: Row) => ({
  id: row.id,
  width: row.width,
  height: row.height,
  takenMonth: row.taken_at === null ? null : row.taken_at.slice(0, 7),
});

/**
 * The only routes under /api that need no session (ADR-0009). A photo is here
 * only if the owner made it public and it has finished processing, so every
 * id returned has images a visitor can load.
 */
export const publicRoutes = new Hono().get("/photos", (c) => {
  const rows = db()
    .prepare(
      `SELECT p.id, p.width, p.height, p.taken_at FROM photos p
       WHERE p.public = 1 AND p.width IS NOT NULL
         AND NOT EXISTS (SELECT 1 FROM photo_steps s WHERE s.photo_id = p.id AND s.status <> 'done' AND ${REQUIRED_ONLY})
       ORDER BY ${WALL_ORDER} LIMIT 500`,
    )
    .all() as Row[];
  // Never from a cache: it is a small query, and the owner taking a photo
  // down should see it gone on the next load, not a minute later.
  c.header("Cache-Control", "no-cache");
  return c.json({ photos: rows.map(present) });
});
