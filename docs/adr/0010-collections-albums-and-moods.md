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
- An add that would take a mood past ten is refused whole, with 422; it is never
  part-applied. Photos already in the mood, repeats and ids that do not exist are
  not counted against the ten.
- A mood's board has ten fixed places of different sizes, filled in order, so the
  order is also the emphasis: the first photo is the largest. Photos are cropped to
  their place there, which nothing else in the app does to a photo.
- Positions are stored per row, so a reorder rewrites several rows in a transaction.
  Trivial at ten; fine at album sizes; not a design for collections of thousands.
  The client sends the whole order on every move, and an album's page loads all of
  its photos at once with no paging, for the same reason.
- Deleting a photo removes it from every collection and may leave a cover pointing
  at nothing; the cover falls back to the first photo. Until a cover is chosen it is
  whichever photo is first, so reordering an album changes its cover.
- Reordering is drag and drop with a mouse, or, since 2026-12-02, one place at a time
  with two buttons in the image view's toolbar, which work by touch and keyboard.
  Moving a photo far that way is one press per place.
- An album or a mood is edited as a record in a dialog, in the style `endgame` uses:
  a large name and quiet properties that save when left. The name and description
  are no longer edited in place on the page.
- The mood board takes the height left in the window and stretches its ten places to
  it, so how a photo is cropped depends on the shape of the window it is seen in.
- Stories are gone with no migration path and no export. That was agreed, not
  overlooked.
- If moods grow their own attributes — a palette, a caption per photo — the shared
  table starts carrying columns only one kind uses.
