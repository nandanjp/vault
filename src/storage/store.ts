import { mkdirSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";

let root: string | undefined;

const base = (): string => {
  if (root === undefined) throw new Error("store used before openStore()");
  return root;
};

/**
 * Prepares the layout from ADR-0005 and proves the volume is writable. A
 * volume that mounts but cannot be written is an operator error — a missing
 * fsGroup, or a directory on the node owned by someone else — so it fails the
 * rollout here instead of the first upload.
 */
export function openStore(dataDir: string): void {
  mkdirSync(join(dataDir, "originals"), { recursive: true });
  const tmp = join(dataDir, "tmp");
  mkdirSync(tmp, { recursive: true });

  const probe = join(tmp, ".write-check");
  writeFileSync(probe, "");
  rmSync(probe);

  // Whatever was in flight when the last process died is not coming back;
  // the client retries from zero (ADR-0007).
  for (const leftover of readdirSync(tmp)) rmSync(join(tmp, leftover), { force: true });

  root = dataDir;
}

/** Same filesystem as the originals, so moving an upload into place is one atomic rename. */
export const tmpDir = (): string => join(base(), "tmp");

/** Two levels of fan-out, so no directory holds more than a few hundred entries. */
export const originalDir = (sha256: string): string =>
  join(base(), "originals", sha256.slice(0, 2), sha256.slice(2, 4));

export const originalPath = (sha256: string): string => join(originalDir(sha256), `${sha256}.jpg`);

export type Derivative = "thumb" | "medium" | "display";

/** Everything made from one original sits in one directory, so deleting a photo is one rm. */
export const derivedDir = (sha256: string): string =>
  join(base(), "derived", sha256.slice(0, 2), sha256.slice(2, 4), sha256);

export const derivedPath = (sha256: string, kind: Derivative): string => join(derivedDir(sha256), `${kind}.webp`);
