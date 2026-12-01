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
- Processing shares CPU and memory with request handling. The pool starts at two and
  is set from measurement in step 6, not from the estimate.
- A deploy kills work in flight. It is redone on boot, so a deploy during a large
  batch costs time, not data.
- A step that fails deterministically fails again on every boot unless `failed` is
  terminal. It is: failed steps wait for an explicit retry.
- Server-sent events hold a connection open through Traefik and the Cloudflare
  Tunnel. Idle streams get cut, so the server sends heartbeats and the client
  refetches on reconnect and does not trust the stream to be complete.
- One process means no scaling the workers independently. That is the point at this
  size and the limit if it ever is not.
