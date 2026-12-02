# Architecture

The north star. What this is, what it is made of, and where the boundaries are.
Kept current — a stale architecture doc is worse than none.

## What it is

A photo library for one photographer. Photos come off a Sony a6400 as JPEGs of up to
about 24 MB, are uploaded in batches after a shoot, and are then browsed, favourited
and grouped into albums and ten-photo moods. A chosen few are marked public and shown
on a landing page anyone can open.

Two consumers: the owner, signed in, from a laptop; and anonymous visitors, who can
read public photos and nothing else. There is no second system consuming this and no
public API.

This replaces an earlier vault built as six services with Postgres, Redis, Kafka and
MinIO. None of that code or data carries over. The rewrite exists because one user
uploading photos needs one process and one disk.

## Shape

One deployable. One image, one pod, one hostname.

```
browser
  └── Traefik (Cloudflare Tunnel, vault.nandan-hl.dev)
        └── vault ── Hono on Node, :8080
              ├── /api/auth/*        login · logout · me
              ├── /api/*             owner only unless listed as public (ADR-0009)
              ├── /api/uploads/*     hash pre-check · PUT one file by sha256
              ├── /api/photos/*      list (cursor) · get · favourite · delete · retry
              ├── /api/collections/* albums and moods · items · order · cover
              ├── /api/events        server-sent events: processing status
              ├── /api/public/*      public photos, no session
              ├── /media/:id/thumb|display   anyone if the photo is public, else owner
              ├── /media/:id/original        owner only
              ├── /api/*             404 as JSON, never the SPA
              ├── /*                 React SPA, served as static assets
              └── /health*           startup · readiness · liveness

        in the same process:
              └── job pool ── thumbnail · display · exif, one row per step

        on one volume (/mnt/drive1/vault on the node, /data in the pod):
              ├── vault.db           SQLite
              ├── originals/         content-addressed by sha256, never modified
              ├── derived/           thumbnails and display copies, rebuildable
              └── tmp/               uploads in flight, renamed into place
```

The React bundle is built in CI and served by the Hono process, so the SPA and the API
ship as one artifact and cannot version-skew. The SPA calls the API through Hono's
typed client, importing the server's route types directly — no codegen.

Hashed files under `/assets/` are served immutable for a year. `index.html` is
revalidated on every request, because it is the only pointer to them. A missing
asset is a 404 and never the SPA, so a tab left open across a deploy fails loudly
when it asks for a chunk that no longer exists.

The interface is Tailwind v4 over a copied Notion UI kit (ADR-0013).

`GET /` is the one page served with link-preview tags, written into `index.html` by
the server per request: the public photo the link names, or the newest one. The page
itself is the same SPA as every other route.

**Upload.** The browser hashes each file, asks which hashes the server already holds,
and uploads the rest one file per request, three at a time. The server streams the
body to `tmp/` while hashing it, rejects past 32 MB, verifies the hash against the URL
and renames the file into `originals/`. The photo row is created `uploaded`.

**Processing.** A bounded in-process pool runs each photo's steps and records each in
the database. On boot, any step not finished is run again. Status changes go out on
the event stream.

**Reading.** The browser only ever receives derivatives: a thumbnail 400 px high
and a display copy of 2048 px on the long edge, held under 1 MB. Originals leave the server only
on the owner's explicit download.

## Boundaries

**Owns:** photos and their derivatives, EXIF, favourites, collections, the public flag,
and the single owner's session.

**Deliberately outside:**

- **Raw files.** JPEG in. `.ARW` would need LibRaw in the image and a development step;
  raws are developed before they get here.
- **Editing.** No crops or adjustments, and nothing that changes a stored photo. The
  previous `transformer` service is gone and not replaced. The image view can try a
  look on a photo, but that is a CSS filter on the screen: it is not saved, not
  applied to any file and not what a visitor sees.
- **Video, reels, music.** Stories and the Spotify integration are removed outright.
- **Multiple users.** There is one owner. No registration, no sharing with accounts,
  no per-user anything. Adding a second user is a redesign, not a feature.
- **An object store.** The filesystem is the store (ADR-0005).
- **A message broker.** The photo row is the queue (ADR-0006).
- **Argo CD configuration.** Shared by every app on the homelab and owned by none of
  their repos (the one that installed it was deleted on 2026-12-02). This repo contributes
  exactly one cluster object: its own `Application`.

The tempting absorption is **the public side**. A landing page can grow into a
portfolio site with pages, ordering, captions and themes. For v1 it is a flag on a
photo and one page that shows the flagged ones.

## Data

Everything lives on one PersistentVolume backed by `/mnt/drive1/vault` on the node.

| What | Where | If lost |
| --- | --- | --- |
| Originals | `originals/ab/cd/<sha256>.jpg` | Gone, unless the owner kept the card or a local copy |
| Database | `vault.db` | Favourites, collections, public flags and EXIF index gone; photos could be re-ingested from `originals/` |
| Derivatives | `derived/ab/cd/<sha256>/` | Rebuilt by re-running the pipeline |
| In-flight uploads | `tmp/` | Nothing; the client retries |

Tables, as they will stand at v1: `photos` (identity, sha256, dimensions, taken-at,
EXIF, status, `favourite`, `public`), `photo_steps` (one row per named step per
photo), `collections` (`kind` = `album` | `mood`), `collection_photos` (membership
and position). Each table and column arrives with the step that first uses it;
`src/db/migrations.ts` is what exists today.

The pod is replaceable; the volume is not. One writer means one replica and a
`Recreate` rollout, so every deploy is a few seconds of downtime.

Expected volume: 24 MB originals, so 1,000 photos is about 24 GB and the derivatives
add a few percent. The size of `/mnt/drive1` and how much of it the old MinIO data
still occupies have not been checked.

## Contracts

- **The SPA** depends on the API's route types at build time. They ship together, so
  there is no compatibility window to manage.
- **Public media URLs** (`/media/:id/display` for a public photo) are the one thing
  outsiders may link to or that a link preview may cache. Changing that path breaks
  links already shared.
- **The on-disk layout** is a contract with any backup that is ever added and with any
  future worker that reads originals directly (ADR-0011).

## Accepted risks

- **One copy of the library, and no backup.** A single disk, unreplicated. The backup
  step was dropped on 2026-12-02 because it does not matter to the owner for now. A
  failed disk, or a photo deleted by mistake, is a permanent loss unless the original
  is still on the camera card or another machine.
- **No tests in v1** (ADR-0012). Every step is verified by hand against the running
  service.
- **Uploads round-trip through Cloudflare** even from the same LAN, so a 200-photo
  batch moves about 5 GB out and back. Cloudflare's 100 MB request limit is above the
  32 MB cap, but throughput is the home uplink's.
- **Measured on synthetic 24 MP JPEGs, not on the camera's own.** Two photos in
  flight peaked at 365 MiB in the image, against a 768 Mi limit, and 24 MP of pure
  noise produced a 993 KB display copy at the first quality tried. How real a6400
  files look at that quality has only the owner's eye to check it.
- **A public photo can outlive its public flag** in caches (ADR-0009).
- **`node:sqlite` is not marked stable** (ADR-0004).

## Decisions

See `adr/`. Anything argued about goes there rather than being re-litigated here.
