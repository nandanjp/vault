# ADR-0015 — The front page's wall scrolls like a page

**Status:** Accepted · 2026-12-05 · amends ADR-0013's front-page exception

## Context

ADR-0013 let the front page open as a pile of polaroids that scrolling laid out
into a board. To make room for that move, the page held still (sticky) for most
of a window's height of scrolling while the prints travelled. On a phone that held
scroll fought the thumb: a flick moved nothing on screen, then the page jumped on.

## Decision

The pile and the polaroids go. The photographs are the kit's `Image` in rows that
fill the width exactly (the kit's `justify`) on its editorial rhythm, so every
fourth row is a tall one of one or two photographs and the rows between alternate
taller and shorter: a spread, not a grid. When the month changes a handwritten
heading names it (photographs with no date gather under "Undated"; a wall with no
dates has no headings). A row rises into place the first time it comes into view,
each photograph sharpens out of its blur as it arrives, and one hovered leans in a
little. The page scrolls as any page does; under reduced motion nothing moves.

## Consequences

- The pile, and the moment of the prints finding their places, are gone, and so
  is the polaroid frame: the front page looks like the library's own pictures,
  with the handwriting kept for the months.
- Nothing holds the scroll, so the page behaves the same on a phone, a trackpad and
  a mouse wheel, and the footer is reached as soon as the photographs end.
- The layout is the kit's; the app's own wall arithmetic is deleted.
