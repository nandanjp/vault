# ADR-0010 — Albums and moods are one kind of thing; a mood holds at most ten

**Status:** Accepted · 2026-12-01

## Context

The previous vault had albums, favourites as a join table keyed by user, and stories:
timed slideshows with a Spotify track. Stories and Spotify are removed. What replaces
them is the mood — ten photos that follow a theme.

## Decision

- **`collections`** with `kind` = `album` | `mood`, a title, a description and a
  cover. **`collection_photos`** holds membership and an explicit position.
- **A mood holds at most ten photos.** The server enforces the cap on insert; the
  database does not.
- A photo may be in any number of collections.
- **Favourite is a column on the photo.** With one owner, the join table had nothing
  to join. It arrived with the library in step 8, ahead of collections.

## Consequences

- One set of routes, one picker and one reorder interaction serve both kinds. The
  difference is the cap and the layout.
- The cap lives in application code. Anything writing to the database directly can
  break it.
- A mood with fewer than ten is valid. "Complete at ten" is presentation, not state.
- Positions are stored per row, so a reorder rewrites several rows in a transaction.
  Trivial at ten; fine at album sizes; not a design for collections of thousands.
- Deleting a photo removes it from every collection and may leave a cover pointing
  at nothing; the cover falls back to the first photo.
- Stories are gone with no migration path and no export. That was agreed, not
  overlooked.
- If moods grow their own attributes — a palette, a caption per photo — the shared
  table starts carrying columns only one kind uses.
