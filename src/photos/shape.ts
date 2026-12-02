import type { PhotoStatus } from "../events.ts";
import { REQUIRED_ONLY } from "../pipeline/required.ts";

export type Row = {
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
  public: number;
  created_at: string;
  failed: number;
  pending: number;
};

// Status is read off the steps every time, never stored, so it cannot drift
// from them (ADR-0006).
export const SELECT = `
  SELECT p.id, p.sha256, p.filename, p.bytes, p.width, p.height, p.taken_at, p.sort_at, p.exif, p.favourite, p.public, p.created_at,
    (SELECT COUNT(*) FROM photo_steps s WHERE s.photo_id = p.id AND s.status = 'failed' AND ${REQUIRED_ONLY}) AS failed,
    (SELECT COUNT(*) FROM photo_steps s WHERE s.photo_id = p.id AND s.status = 'pending' AND ${REQUIRED_ONLY}) AS pending
  FROM photos p`;

export const present = (row: Row) => ({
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
  /** On the front page, for anyone. */
  public: row.public === 1,
  uploadedAt: row.created_at,
  status: (row.failed > 0 ? "failed" : row.pending > 0 ? "processing" : "ready") as PhotoStatus,
});
