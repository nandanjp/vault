# ADR-0014 — The kit is a dependency, not a copy

**Status:** Accepted · 2026-12-05 · supersedes the copying in ADR-0013 (its rule on
where hand-drawn strokes may appear stands)

## Context

ADR-0013 copied the Notion-like kit's stylesheet and components into `web/src/`.
Four apps each kept a copy, and each drifted: vault's `AppShell` was a version the
kit has since replaced with a full sidebar app, and fixes made in one app reached
the others only when someone copied them by hand.

The kit is now published as `@kujoforall/paper-ui` on npm (public, versioned by
Changesets, built and tested in a Vite and a Next app before each release). It
carries everything vault copied, the sidebar app vault's shell imitated, and the
media parts (an image viewer, cards, selection, an uploader) that began partly in
vault.

## Decision

- **Depend on `@kujoforall/paper-ui`**, pinned exactly, and delete the copies:
  `web/src/ui/`, `lib/utils`, `lib/theme`, `sketch/rough`, and the shell parts the
  kit now has (`topbar`, `colour-picker`, `page`).
- **The look is the kit's stylesheet**, imported whole. `styles.css` keeps only the
  handwriting font, which is this app's. The photo's shared-element transition is
  the kit's too (named `shared`), so the app's own copy of those rules goes.
- **The shell is the kit's sidebar app** (`SidebarProvider`, `Sidebar`,
  `SidebarInset`, `HeaderBar`, `NavTree`, `AccentPicker`, `ThemeToggle`, `Page`).
- **The theme is the kit's** `ThemeProvider`, under the same `theme` key. The
  colour theme moves from `colour` to the kit's `accent` key; the `<head>` script
  copies an old choice across once.
- **Next, the media.** The lightbox, the grid's selection and the upload tray move
  to the kit's parts where they do the same job, in their own step.

## Consequences

- A fix in the kit reaches vault by a version bump, and only then; a kit release can
  break the build here, and upgrading is a deliberate change.
- How a component is called is the kit's decision. Something vault needs that the
  kit lacks is added to the kit, not patched here.
- The main bundle grew by about 10 KB (498 KB to 508 KB) with the kit's sidebar app,
  past Vite's 500 KB warning. Splitting it is a separate decision.
- The colour choice key changed; the migration in `index.html` can go once every
  browser that used vault has loaded it once.
