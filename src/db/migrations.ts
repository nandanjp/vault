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
  `
  -- Filled in by the exif step. taken_at is the camera's wall-clock time with
  -- no zone, because that is all EXIF reliably carries.
  ALTER TABLE photos ADD COLUMN width INTEGER;
  ALTER TABLE photos ADD COLUMN height INTEGER;
  ALTER TABLE photos ADD COLUMN taken_at TEXT;
  ALTER TABLE photos ADD COLUMN exif TEXT;

  -- One row per named step per photo: the queue, and the record (ADR-0006).
  CREATE TABLE photo_steps (
    photo_id   TEXT NOT NULL REFERENCES photos (id) ON DELETE CASCADE,
    step       TEXT NOT NULL,
    status     TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'done', 'failed')),
    error      TEXT,
    updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    PRIMARY KEY (photo_id, step)
  ) STRICT, WITHOUT ROWID;

  CREATE INDEX photo_steps_unfinished ON photo_steps (status) WHERE status <> 'done';
  `,
  `
  ALTER TABLE photos ADD COLUMN favourite INTEGER NOT NULL DEFAULT 0;

  -- Where a photo sits on the timeline: when it was taken, or when it arrived
  -- if the camera did not say. Virtual, because SQLite cannot add a stored
  -- generated column to an existing table; the index is what makes it cheap.
  ALTER TABLE photos ADD COLUMN sort_at TEXT GENERATED ALWAYS AS (COALESCE(taken_at, substr(created_at, 1, 19))) VIRTUAL;
  CREATE INDEX photos_timeline ON photos (sort_at DESC, id DESC);
  CREATE INDEX photos_favourites ON photos (sort_at DESC, id DESC) WHERE favourite = 1;
  `,
  `
  -- Albums and moods are one kind of thing (ADR-0010). Only albums exist so far.
  CREATE TABLE collections (
    id             TEXT PRIMARY KEY,
    kind           TEXT NOT NULL CHECK (kind IN ('album', 'mood')),
    title          TEXT NOT NULL,
    description    TEXT NOT NULL DEFAULT '',
    -- Chosen by the owner; when unset or deleted, the first photo stands in.
    cover_photo_id TEXT REFERENCES photos (id) ON DELETE SET NULL,
    created_at     TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
  ) STRICT;

  CREATE TABLE collection_photos (
    collection_id TEXT NOT NULL REFERENCES collections (id) ON DELETE CASCADE,
    photo_id      TEXT NOT NULL REFERENCES photos (id) ON DELETE CASCADE,
    -- The owner's order. Dense is not required, only comparable.
    position      INTEGER NOT NULL,
    PRIMARY KEY (collection_id, photo_id)
  ) STRICT, WITHOUT ROWID;

  CREATE INDEX collection_photos_order ON collection_photos (collection_id, position);
  CREATE INDEX collection_photos_photo ON collection_photos (photo_id);
  `,
  `
  -- Shown to anyone on the front page (ADR-0009). published_at is when it was
  -- last made public, which is the order the front page shows them in.
  ALTER TABLE photos ADD COLUMN public INTEGER NOT NULL DEFAULT 0;
  ALTER TABLE photos ADD COLUMN published_at TEXT;
  CREATE INDEX photos_public ON photos (published_at DESC, id DESC) WHERE public = 1;
  `,
  `
  -- The owner's own order for the front page. Null until it has been arranged
  -- by hand; a photo made public afterwards has none and goes first.
  ALTER TABLE photos ADD COLUMN public_position INTEGER;
  `,
];
