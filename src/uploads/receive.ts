import { createHash, randomBytes } from "node:crypto";
import { mkdir, open, rename, rm } from "node:fs/promises";
import { join } from "node:path";
import { originalDir, originalPath, tmpDir } from "../storage/store.ts";

/** The hard ceiling from ADR-0007: room for a 26 MB successor camera, and no more. */
export const MAX_UPLOAD_BYTES = 32 * 1024 * 1024;

export type Rejection = "too-large" | "not-jpeg" | "hash-mismatch" | "empty";
export type Received = { ok: true; bytes: number } | { ok: false; reason: Rejection };

// Every JPEG starts with these. The declared content type is the client's
// claim; this is the file's.
const isJpeg = (head: Uint8Array): boolean => head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff;

/**
 * Streams a body to disk while hashing it, and moves it into the store only
 * if it is a JPEG, within the cap, and hashes to what the URL said. Nothing
 * partial is ever visible under originals/.
 */
export async function receiveOriginal(body: ReadableStream<Uint8Array>, sha256: string): Promise<Received> {
  const partial = join(tmpDir(), `${randomBytes(8).toString("hex")}.part`);
  const file = await open(partial, "wx");
  const hash = createHash("sha256");
  let bytes = 0;
  let rejection: Rejection | undefined;

  try {
    for await (const chunk of body) {
      if (bytes === 0 && !isJpeg(chunk)) rejection = "not-jpeg";
      bytes += chunk.byteLength;
      if (bytes > MAX_UPLOAD_BYTES) rejection = "too-large";
      // Stop reading at the first reason to refuse: the rest is not wanted.
      if (rejection !== undefined) break;
      hash.update(chunk);
      await file.write(chunk);
    }

    if (rejection === undefined && bytes === 0) rejection = "empty";
    if (rejection === undefined && hash.digest("hex") !== sha256) rejection = "hash-mismatch";
    if (rejection !== undefined) return { ok: false, reason: rejection };

    // On disk before it is given its real name, so a power cut cannot leave
    // a correctly named file with missing contents.
    await file.sync();
    await mkdir(originalDir(sha256), { recursive: true });
    await rename(partial, originalPath(sha256));
    return { ok: true, bytes };
  } finally {
    await file.close();
    // A no-op after a successful rename; otherwise this is the cleanup, and it
    // also runs when the client disconnects mid-upload.
    await rm(partial, { force: true });
  }
}
