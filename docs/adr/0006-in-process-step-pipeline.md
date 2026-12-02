# ADR-0006 — Process photos in-process, as named steps recorded in the database

**Status:** Accepted · 2026-12-01

## Context

The previous vault published an event to Kafka for every upload and ran a separate
worker to consume it. One event type, one producer, one consumer, on one node.

Processing still has to be asynchronous: a 200-photo batch should upload at network
speed and not wait on resizing. It also has to survive a restart mid-batch, and the
set of things done to a photo is expected to grow (ADR-0011).

## Decision

No broker. Each photo has one row per step in `photo_steps` — in v1 `exif`,
`thumbnail` and `display` — with a status of `pending`, `done` or `failed` and the
error if any. A bounded pool inside the server process takes pending steps and runs
them. On boot the server re-queues every step not `done`. A photo is `ready` when its
required steps are.

Steps are idempotent: each reads the original and overwrites its own output.

Status changes are pushed to the owner's browser over one server-sent event stream.

## Consequences

- Adding a step is a new name and a function. Running it over the existing library is
  inserting `pending` rows — a backfill mechanism for free.
- Steps are required or extra (`src/pipeline/required.ts`). A photo is listed, public
  and `ready` on its required steps alone: `exif`, `thumbnail`, `display`. `medium`,
  added 2026-12-02, is the first extra. The split exists because photos with pending
  steps are hidden from lists: a new required step would hide the whole library while
  it backfilled. Whatever reads an extra's output has to cope with it being absent.
- Processing shares CPU and memory with request handling. The pool is two photos at
  a time with libvips held to one thread each. Measured on 24 MP JPEGs: about
  0.2–0.35 s per photo on the dev machine, and a 365 MiB peak in the image during a
  batch of twelve. The chart's 768 Mi limit follows from that; raising the pool means
  raising the limit.
- A deploy kills work in flight. It is redone on boot, so a deploy during a large
  batch costs time, not data.
- A step that fails deterministically fails again on every boot unless `failed` is
  terminal. It is: failed steps wait for `POST /api/photos/:id/retry`. A file that
  starts like a JPEG and is corrupt further in is accepted by the upload and fails
  here, leaving a stored original with no derivatives.
- Server-sent events hold a connection open through Traefik and the Cloudflare
  Tunnel. Idle streams get cut, so the server sends heartbeats and the client
  refetches on reconnect and does not trust the stream to be complete.
- A photo still being processed is left out of every list. It joins the library once,
  in its place, when its steps are done. Until then the upload tray is the only sign
  of it, and a photo whose processing never finishes or fails would be invisible.
- One process means no scaling the workers independently. That is the point at this
  size and the limit if it ever is not.
