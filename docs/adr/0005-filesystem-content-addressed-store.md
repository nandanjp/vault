# ADR-0005 — Store photos on the filesystem, addressed by their SHA-256

**Status:** Accepted · 2026-12-01

## Context

The previous vault put photos in MinIO, with a staging bucket, a media bucket and
presigned URLs so the browser talked to MinIO directly on a second hostname. That is
an object store, its console and its credentials serving one process on one node.

Originals are about 24 MB each, so the library outgrows the OS disk quickly and has to
live on the data disk at `/mnt/drive1`. `local-path` cannot be pointed there reliably:
the `local-path-config` edit is reverted when k3s restarts.

## Decision

Files on one volume, written and read only by the server:

```
originals/ab/cd/<sha256>.jpg     never modified after the rename into place
derived/ab/cd/<sha256>/thumb.webp, display.webp
tmp/                             uploads in flight
```

An upload is streamed to `tmp/`, hashed as it arrives, and renamed into `originals/`
— atomic because it is one filesystem. The hash is the identity for deduplication; a
photo's public id is a separate random value.

The volume is a statically defined `local` PersistentVolume pinned to the node and to
`/mnt/drive1/vault`, with `Retain`, declared in the chart.

## Consequences

- Uploading the same file twice stores it once, and the client can skip it before
  sending a byte.
- Every image byte now passes through the Node process. There is no presigned URL to
  offload a download; caching headers do that work instead.
- The PersistentVolume is cluster-scoped and names the node. The chart is no longer
  portable to another cluster without editing it.
- `Retain` means deleting the Argo CD application leaves the data, and also leaves a
  `Released` volume that will not rebind until its `claimRef` is cleared by hand.
- The directory must be created on the node by hand before the first sync;
  Kubernetes does not create a `local` volume's path. Anything the old MinIO left in
  `/mnt/drive1` sits beside it, unused, until someone removes it.
- Deleting a photo must delete three files and a row; a crash between them leaves
  orphans. Nothing sweeps for them yet.
- No versioning, no lifecycle rules, no replication. One disk (see Accepted risks).
