# ADR-0003 — One Node process: Hono for the API, a React SPA served beside it

**Status:** Accepted · 2026-12-01

## Context

The previous vault was a Next.js frontend proxying to five Go services. The rewrite is
one server. Three shapes were considered: a Go binary with an embedded SPA, a Next.js
app, and Node with Hono serving a Vite-built SPA as `triptrack` does.

Go was the incumbent language and decodes JPEGs natively, but its image resizing is
slow next to libvips and binding libvips means cgo. Next.js would give server-rendered
public pages, but almost everything here is a private, highly interactive grid where
server rendering buys nothing. Node gets `sharp` (libvips, prebuilt for
`linux/amd64`) and shares types between server and client.

## Decision

TypeScript throughout. Hono on Node serves the API and the built SPA from one process
and one image. The SPA is React, built with Vite, using:

- **TanStack Router**, file-based, for routing and typed search params — the open
  photo, filters and sort live in the URL.
- **TanStack Query** for fetching, infinite pagination and optimistic mutations.
- **TanStack Virtual** for the photo grid.
- **Hono's `hc` client with zod validators** for end-to-end types, no codegen.

npm is the package manager, as in `triptrack` and `endgame`.

## Consequences

- No server rendering. Link previews need tags injected into `index.html` by the
  server, which is done for `/` and nowhere else; search engines see little more. The
  preview image is WebP, which some link scrapers do not show.
- `fetch` cannot report upload progress, so the upload queue uses `XMLHttpRequest` and
  sits outside TanStack Query. That is two ways of talking to the server.
- `triptrack` hand-rolls its routing and API client; this app does not, so the two
  SPAs are no longer built the same way and lessons do not transfer one-to-one.
- `sharp` ships a native binary, so it cannot be bundled. It is the only entry under
  `dependencies`; everything esbuild or Vite inlines is a `devDependency`, and the
  image installs `--omit=dev`. Putting a bundled package under `dependencies` bloats
  the image; putting an unbundled one under `devDependencies` breaks it at first use.
- The binary matches the libc it was installed on. Every Dockerfile stage is Debian
  for that reason; an Alpine build stage would install a musl binary the glibc
  runtime cannot load.
- Image processing runs in the same process as the API. `sharp` works off the main
  thread, but a pool sized too large starves request handling (ADR-0006).
- GPU work is not something this stack does naturally (ADR-0011).
