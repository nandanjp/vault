import { db } from "../db/client.ts";
import { publishPhoto, type PhotoStatus } from "../events.ts";
import { REQUIRED_ONLY } from "./required.ts";
import { STEPS } from "./steps.ts";

// Measured on 24 MP JPEGs: about 170 MB at the peak with one photo in flight
// and 205 MB with two. The chart's memory limit is sized for this number.
const PARALLEL = 2;

const queue: string[] = [];
const queued = new Set<string>();
let active = 0;
let stopped = false;

export function photoStatus(id: string): PhotoStatus {
  const row = db()
    .prepare(
      `SELECT COALESCE(SUM(status = 'failed'), 0) AS failed, COALESCE(SUM(status = 'pending'), 0) AS pending
       FROM photo_steps s WHERE photo_id = ? AND ${REQUIRED_ONLY}`,
    )
    .get(id) as { failed: number; pending: number };
  if (row.failed > 0) return "failed";
  return row.pending > 0 ? "processing" : "ready";
}

/** Gives a photo a pending row for every step it does not have one for yet. */
export function addMissingSteps(photoId?: string): void {
  const insert = db().prepare(
    `INSERT INTO photo_steps (photo_id, step)
     SELECT id, ? FROM photos WHERE (? IS NULL OR id = ?)
     ON CONFLICT DO NOTHING`,
  );
  for (const step of Object.keys(STEPS)) insert.run(step, photoId ?? null, photoId ?? null);
}

async function processPhoto(id: string): Promise<void> {
  const photo = db().prepare("SELECT id, sha256 FROM photos WHERE id = ?").get(id) as
    | { id: string; sha256: string }
    | undefined;
  // Deleted while it waited.
  if (photo === undefined) return;

  const pending = db()
    .prepare("SELECT step FROM photo_steps WHERE photo_id = ? AND status = 'pending'")
    .all(id) as { step: string }[];
  const settle = db().prepare(
    `UPDATE photo_steps SET status = ?, error = ?, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
     WHERE photo_id = ? AND step = ?`,
  );

  for (const { step } of pending) {
    const run = STEPS[step];
    // A row for a step this build no longer has: leave it for a build that does.
    if (run === undefined) continue;
    try {
      await run(photo);
      if (stopped) return;
      settle.run("done", null, id, step);
    } catch (error) {
      if (stopped) return;
      // Terminal until someone asks again: a step that fails on these bytes
      // would fail on every boot (ADR-0006).
      settle.run("failed", error instanceof Error ? error.message : String(error), id, step);
      console.error(`photo ${id}: step ${step} failed:`, error);
    }
  }

  publishPhoto({ id, status: photoStatus(id) });
}

function pump(): void {
  while (!stopped && active < PARALLEL && queue.length > 0) {
    const id = queue.shift()!;
    queued.delete(id);
    active += 1;
    void processPhoto(id)
      .catch((error) => console.error(`photo ${id}: processing crashed:`, error))
      .finally(() => {
        active -= 1;
        pump();
      });
  }
}

export function enqueue(id: string): void {
  if (queued.has(id)) return;
  queued.add(id);
  queue.push(id);
  pump();
}

/** At boot: backfill rows for any new step, then pick up whatever was left unfinished. */
export function startPipeline(): void {
  addMissingSteps();
  const rows = db()
    .prepare(
      `SELECT DISTINCT s.photo_id AS id FROM photo_steps s JOIN photos p ON p.id = s.photo_id
       WHERE s.status = 'pending' ORDER BY p.created_at`,
    )
    .all() as { id: string }[];
  for (const { id } of rows) enqueue(id);
  if (rows.length > 0) console.log(`pipeline: resuming ${rows.length} photo(s)`);
}

/** Work in flight is abandoned, not awaited; its rows stay pending and boot redoes them. */
export function stopPipeline(): void {
  stopped = true;
}

/** The explicit retry that a failed step waits for. */
export function retryFailed(id: string): void {
  db().prepare("UPDATE photo_steps SET status = 'pending', error = NULL WHERE photo_id = ? AND status = 'failed'").run(id);
  enqueue(id);
}
