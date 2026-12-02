import { zValidator } from "@hono/zod-validator";
import { randomBytes } from "node:crypto";
import { Hono } from "hono";
import { z } from "zod";
import { db } from "../db/client.ts";
import { publishPhoto } from "../events.ts";
import { addMissingSteps, enqueue } from "../pipeline/runner.ts";
import { MAX_UPLOAD_BYTES } from "./limits.ts";
import { receiveOriginal, type Rejection } from "./receive.ts";

const sha256 = z.string().regex(/^[0-9a-f]{64}$/);

const REJECTIONS: Record<Rejection, { status: 400 | 413 | 415 | 422; error: string }> = {
  empty: { status: 400, error: "the upload was empty" },
  "too-large": { status: 413, error: `larger than ${MAX_UPLOAD_BYTES} bytes` },
  "not-jpeg": { status: 415, error: "not a JPEG" },
  "hash-mismatch": { status: 422, error: "the bytes received do not hash to the sha256 in the URL" },
};

const findBySha = (hash: string) =>
  db().prepare("SELECT id FROM photos WHERE sha256 = ?").get(hash) as { id: string } | undefined;

export const uploadRoutes = new Hono()
  // The pre-flight from ADR-0007: which of these does the server not hold yet?
  .post("/check", zValidator("json", z.object({ hashes: z.array(sha256).max(2000) })), (c) => {
    const rows = db()
      .prepare("SELECT value FROM json_each(?) WHERE value NOT IN (SELECT sha256 FROM photos)")
      .all(JSON.stringify(c.req.valid("json").hashes)) as { value: string }[];
    return c.json({ missing: rows.map((row) => row.value) });
  })
  // Idempotent by construction: the URL names the content, so a retry after a
  // dropped connection, or the same file dropped twice, lands on the same photo.
  .put(
    "/:sha256",
    zValidator("param", z.object({ sha256 })),
    zValidator("query", z.object({ filename: z.string().min(1).max(255) })),
    async (c) => {
      const hash = c.req.valid("param").sha256;

      const existing = findBySha(hash);
      if (existing !== undefined) return c.json({ id: existing.id, duplicate: true });

      // The cheap refusal, before a byte is read. The stream is still counted,
      // because this header is only what the client says.
      const declared = Number(c.req.header("content-length"));
      if (declared > MAX_UPLOAD_BYTES) return c.json({ error: REJECTIONS["too-large"].error }, 413);

      const body = c.req.raw.body;
      if (body === null) return c.json({ error: REJECTIONS.empty.error }, 400);

      const received = await receiveOriginal(body, hash);
      if (!received.ok) {
        const { status, error } = REJECTIONS[received.reason];
        return c.json({ error }, status);
      }

      // Two uploads of the same file can both reach here; the second insert is
      // ignored and both answer with the one row.
      const inserted = db()
        .prepare("INSERT INTO photos (id, sha256, filename, bytes) VALUES (?, ?, ?, ?) ON CONFLICT (sha256) DO NOTHING")
        .run(randomBytes(12).toString("base64url"), hash, c.req.valid("query").filename, received.bytes);

      const created = inserted.changes === 1;
      const id = findBySha(hash)!.id;
      if (created) {
        addMissingSteps(id);
        publishPhoto({ id, status: "processing" });
        enqueue(id);
      }
      return c.json({ id, duplicate: !created }, created ? 201 : 200);
    },
  );
