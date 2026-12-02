/**
 * Applied in order at boot; the index of the last one applied is kept in
 * `PRAGMA user_version`. Append only — a migration that has run anywhere is
 * never edited.
 */
export const MIGRATIONS: string[] = [
  `
  CREATE TABLE photos (
    -- Random, and what URLs carry. The hash stays internal.
    id         TEXT PRIMARY KEY,
    -- Of the original's bytes: its identity on disk and for deduplication.
    sha256     TEXT NOT NULL UNIQUE,
    filename   TEXT NOT NULL,
    bytes      INTEGER NOT NULL,
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
  ) STRICT;
  `,
];
