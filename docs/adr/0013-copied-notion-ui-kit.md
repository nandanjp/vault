# ADR-0013 — Copy the Notion UI kit in; sketches only where there are no photos

**Status:** Accepted · 2026-12-01

## Context

The interface is meant to share a design language with the other homelab apps:
Notion's calm surfaces with Excalidraw's hand-drawn line. `~/projects/components/ui`
holds that language as one stylesheet of tokens and a set of Radix-based components.
It is a showcase, not a published package, and its README describes copy-in-and-own.

A photo app adds a constraint the other apps do not have: the content is the visual,
and decoration competes with it.

## Decision

Copy the kit's stylesheet in whole as `web/src/styles.css`, and copy components into
`web/src/ui/` as they are needed. Style everything else through the tokens; no colour,
radius or shadow is hardcoded in a component.

Hand-drawn strokes (`web/src/sketch/`) appear only where there are no photographs:
empty states and the placeholder on the landing page. Nothing hand-drawn frames,
overlays or sits beside a real photo.

**The front page is the exception, decided 2026-12-02.** There the photographs open as
a pile of polaroids with a handwritten month under each, and scrolling lays them out
into a board. That page is a presentation to visitors; the owner's library, albums
and lightbox stay plain.

The handwriting font, Caveat, is self-hosted through `@fontsource-variable/caveat`.
The body font is the system stack and ships no bytes.

## Consequences

- The look travels with one file and re-skins by editing its custom properties.
- There are now three copies of the kit (the kit, `endgame`, here). A fix in one
  reaches none of the others, and nothing checks that they agree.
- The copies here already differ from the kit: imports carry `.tsx` extensions and
  drop `"use client"`, and one index access is asserted for `noUncheckedIndexedAccess`.
  Re-copying a component means re-applying those.
- The whole stylesheet came across, including the nine tag colours, the accent themes
  and the dialog motion, none of which anything here uses yet.
- The kit's `ThemeToggle` and `AccentPicker` were not copied. The toggle pulls in
  framer-motion; the one here is a plain button. There is no accent picker, so the
  accent is the default blue.
- The kit loads Caveat from Google Fonts. Self-hosting keeps every request inside the
  cluster and adds a font file to the bundle.
- `roughjs` only type-checks under bundler module resolution, which is why the
  browser code has its own `web/tsconfig.json` and the type check runs twice.
- As the library fills up the sketches disappear from view. The app's character then
  rests on the tokens and the type alone.
- On the front page a photograph is one element throughout: a transform mixes its
  place in the pile with its place on the board, driven by one custom property that
  the scroll sets once per frame. The polaroid frame is a layer behind the picture
  that fades out. Visitors who ask for reduced motion get the board with no pile.
- The pile's arrangement is computed from each photo's position in the list, with no
  randomness, so it is the same pile on every visit. Adding one public photo
  rearranges all of it.
- The lightbox was dark in both themes until 2026-12-02, when the owner asked for it
  to follow light and dark mode like everything else. A photograph in light mode is
  now seen against a light surround.
- **Colour themes (2026-12-02).** Eight are offered: plain paper and seven colours.
  A colour sets the accent and also washes every surface with it, by mixing the
  accent into each surface token through one `--wash` percentage. The kit's own
  accent themes change only the accent; this is a divergence from the kit, and a
  component that hardcodes white would stand out against a tinted page.
- Page titles use a new `text-display` size that scales with the window. The kit's
  `text-title` is no longer used for them.
