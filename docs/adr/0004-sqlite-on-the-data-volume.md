# ADR-0004 — SQLite on the data volume, through Node's built-in driver

**Status:** Accepted · 2026-12-01

## Context

The previous vault ran Postgres for a handful of tables and one user, with a schema
file that had drifted from hand-applied migrations. The new process is the only
reader and writer of its data. `endgame` already runs `node:sqlite` on a volume
(its ADR-0004 and ADR-0006); `triptrack` runs Postgres because several people write
to it.

## Decision

One SQLite file, `vault.db`, on the same volume as the photos, opened with
`node:sqlite` in WAL mode. Migrations are an ordered list of SQL in the repository,
applied at boot and tracked by `PRAGMA user_version`.

## Consequences

- No database workload, no connection string, no credential.
- Exactly one writer: one replica and a `Recreate` rollout, so each deploy is a short
  outage. The skill's chart template assumes a surge rollout and must be changed.
- A second process cannot share the database. A future out-of-process worker has to
  go through the server's API (ADR-0011).
- `node:sqlite` is not marked stable and logs an `ExperimentalWarning` at boot on the
  image's Node 24.14, though not on the dev machine's 24.21. The
  Node version in the Dockerfile, CI and the dev machine must move together.
- No query builder and no migration tool. Fine for four tables; annoying if the
  schema churns. `better-sqlite3` is a near drop-in if the driver has to go.
- Migrations run in the application at boot, not in an init container, so a bad
  migration is a crash loop of the only pod.
- Backing up means copying a live WAL database correctly — `VACUUM INTO` or the
  backup API, not `cp`.
