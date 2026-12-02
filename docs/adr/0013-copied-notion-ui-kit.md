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
- The front page carries its own colour, whatever theme a visitor's browser has: a
  table washed with the tag pastels under the pile, a strip of tape on each polaroid
  and a dot beside each month on the board, all cut from the nine tag colours and
  chosen from the photo's id. The board deals photos across its columns in order, so
  it reads left to right, at the cost of columns of less even height than
  shortest-column placement gave.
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
- **The image view is not a modal (2026-12-02).** It is laid over the page but stops
  at the sidebar, which stays live beside it, so the dialog is non-modal: nothing
  outside it is switched off, focus is not trapped in it, and its shortcuts have to
  ignore keys typed into a field elsewhere. It finds the sidebar's edge through a
  `--sidebar-w` custom property the shell sets on the document.
- **Opening and closing a photo use the browser's View Transitions.** One tile and
  the image view's photo share a transition name, and a small store says which tile
  carries it, because only one element may at a time. Browsers without the API open
  the photo with no animation. The 240 ms it takes is past the kit's 200 ms rule.
- Thumbnails have 10 px corners and 12 px between them, where the kit's contact
  sheet had square corners and 4 px. Row height now follows the width of the page.
- **Favourites is laid out differently from the library on purpose (2026-12-02).** No
  months; every fourth row is a tall one of one or two photos and the rows between
  alternate taller and shorter. Albums show an opening spread, cover beside title, and
  larger rows; in the list each album is a stack of prints. These are three layouts
  to keep in step where the library alone was one.
- Page titles use a new `text-display` size that scales with the window. The kit's
  `text-title` is no longer used for them.
- **Looks are previews (2026-12-02).** The image view's side panel has a Looks tab
  beside Details, offering nine looks, each a CSS filter built from the same six
  adjustments so one slider can turn any of them down. A look stays on whichever tab
  is showing, and a label over the photo says so. Left and right step between photos
  even with the slider focused, so from the keyboard the slider moves with up and
  down only. They exist only on screen. Saving one would mean a new derivative or an
  edited original, a processing step that reproduces the CSS exactly, and a decision
  about what the front page shows; none of that is built. A look in the browser and
  the same adjustments in an image library would not match pixel for pixel.
- **Tooltips follow the theme (2026-12-02).** The kit draws a tooltip as a dark chip
  in both modes, to raise contrast. Here it is the overlay surface with the theme's
  ink, so it is light in light mode and takes the colour theme. Another divergence
  from the kit to re-apply if the component is re-copied.
- A sweep of every screen in both modes found two places where a surface token was
  the wrong tool: in dark mode `surface-raised` and `surface-sunken` are the same
  colour, so one drawn on the other vanishes. Where something has to show against
  whatever is under it, a tint (`tint-active`) or the overlay surface is used.
- **Copied back to the kit on 2026-12-02**, in generalised form: `Image` (blur-up),
  `ImageCard`, `ImageViewer`, `StepDialog` and `Stepper`, `SelectionBar` and
  `useSelection`, `Segmented`, `Page` and `PageHeader`, `FilePreview`, the row and
  column layouts, the shared view-transition store, the colour wash, the display
  title size, the step-in animation, the theme-following tooltip, and the shell's
  `--sidebar-w` and `toggleSidebar()`. The kit's versions are not the ones this app
  runs: they take plain props where these read this app's photos and router, and
  nothing checks that the two agree. Left here on purpose: the pile that settles
  into a board, the mood board, the upload queue, the looks, and the album stacks.
  The kit's `STATE.md` has the list.
