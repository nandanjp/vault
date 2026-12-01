import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";

/**
 * A volume that mounts but cannot be written is an operator error — a missing
 * fsGroup, or a directory on the node owned by someone else — and surfaces
 * much later as a failed upload. Checked at boot so it fails the rollout.
 */
export function assertWritable(dir: string): void {
  mkdirSync(dir, { recursive: true });
  const probe = join(dir, ".write-check");
  writeFileSync(probe, "");
  rmSync(probe);
}
