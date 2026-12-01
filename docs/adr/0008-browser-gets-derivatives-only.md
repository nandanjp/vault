# ADR-0008 — The browser is served derivatives under 1 MB, never the original

**Status:** Accepted · 2026-12-01

## Context

Originals are about 24 MB at 6000 × 4000. Sending those to a grid, or even to a
lightbox, makes the app slow and makes every public view a download of the full-
resolution file.

## Decision

Two derivatives per photo, made by `sharp`, both WebP, both with EXIF orientation
applied and metadata stripped:

- **thumb** — about 400 px on the long edge, for grids.
- **display** — about 2048 px on the long edge, for the lightbox and the public page.
  Encoded at a starting quality and re-encoded lower until it is **under 1 MB**.

The original is kept byte-for-byte and served only from `/media/:id/original`, to the
signed-in owner, as a download.

## Consequences

- Grids load tens of kilobytes per photo and the lightbox loads hundreds.
- Visitors can never obtain a full-resolution file, and never see GPS or camera
  serial numbers, because derivatives carry no metadata.
- Zooming past 2048 px in the lightbox is not possible. Pixel-peeping needs the
  download.
- Storage grows by a few percent over the originals alone.
- The 1 MB ceiling and the two sizes are unmeasured against real camera output. A
  detailed, noisy frame may need a quality low enough to show. Step 6 measures this.
- Changing a size or the format later means regenerating every derivative. The step
  pipeline makes that a backfill (ADR-0006), but it is hours of CPU on a large
  library.
- WebP only, with no JPEG fallback. Every current browser decodes it; a very old one
  shows nothing.
