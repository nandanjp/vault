import { Hono } from "hono";
import { db } from "../db/client.ts";
import { photoStatus, retryFailed } from "../pipeline/runner.ts";

type Row = {
  id: string;
  filename: string;
  bytes: number;
  width: number | null;
  height: number | null;
  taken_at: string | null;
  exif: string | null;
  created_at: string;
};

function findPhoto(id: string) {
  const row = db()
    .prepare("SELECT id, filename, bytes, width, height, taken_at, exif, created_at FROM photos WHERE id = ?")
    .get(id) as Row | undefined;
  if (row === undefined) return undefined;
  return {
    id: row.id,
    filename: row.filename,
    bytes: row.bytes,
    width: row.width,
    height: row.height,
    takenAt: row.taken_at,
    exif: row.exif === null ? null : (JSON.parse(row.exif) as Record<string, string | number>),
    uploadedAt: row.created_at,
    status: photoStatus(row.id),
  };
}

export const photoRoutes = new Hono()
  .get("/:id", (c) => {
    const photo = findPhoto(c.req.param("id"));
    return photo === undefined ? c.json({ error: "not found" }, 404) : c.json(photo);
  })
  .post("/:id/retry", (c) => {
    const id = c.req.param("id");
    if (findPhoto(id) === undefined) return c.json({ error: "not found" }, 404);
    retryFailed(id);
    return c.json(findPhoto(id)!);
  });
