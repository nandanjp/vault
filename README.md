# vault

A personal photo library: batch-upload camera JPEGs, browse them fast, group them into
albums and ten-photo moods, and publish a chosen few. Runs on a single-node k3s homelab,
delivered continuously by Argo CD.

## Roadmap

Built lean, one deployable step at a time. The delivery pipeline comes before the
features, so everything after step 2 lands through a mechanism already proven to
work.

- [x] **1 — Walking skeleton.** A Hono server with a health endpoint and nothing else.
      Boots with no environment, no required configuration.
- [x] **2 — CI/CD and infra.** Helm chart, Argo CD Application, image build that
      pins its own tag, and the data volume on `/mnt/drive1/vault`. Adds probes, graceful
      shutdown and the rollout strategy. Proven by pushing a commit and reading the
      SHA back off `/health`.
- [x] **3 — SPA shell.** Vite + React + TanStack Router, built in CI and served by the
      same process. The Notion UI kit copied in; an empty app shell and a placeholder
      landing page.
- [x] **4 — Owner login.** One password, a signed session cookie, and the guard every
      write route sits behind.
- [x] **5 — Storage and upload endpoint.** SQLite schema and migrations, the
      content-addressed store, `PUT /api/uploads/:sha256` with the 32 MB cap, and the
      pre-flight hash check.
- [x] **6 — Processing pipeline.** Named steps per photo (thumbnail, display, EXIF),
      resumed on boot, status over server-sent events, and the media routes that serve
      derivatives.
- [x] **7 — Batch upload UI.** Drop a folder; a client queue with three in flight,
      per-file progress and retry, duplicates skipped before they upload.
- [x] **8 — Library.** A virtualised timeline by taken date, the lightbox with EXIF,
      favourites, delete.
- [x] **9 — Albums.** Ordered collections: create, add, reorder, cover.
- [x] **10 — Moods.** Collections capped at ten photos, with their own board layout.
- [x] **11 — Public landing page.** Mark a photo public; public photos appear on the
      landing page, with link-preview tags injected server-side.
- **12 — Backup. Not being built.** Decided 2026-12-02: a scheduled copy of the data
      volume does not matter to the owner for now. The library has one copy, on one
      disk (see Accepted risks in `docs/ARCHITECTURE.md`).
- [x] **13 — Interface review.** One pass over the whole interface now that every
      feature exists, from the owner's notes of 2026-12-02 and the items collected
      along the way. Taken in parts, each its own pull request:
  - [x] **13a — Foundations.** Colour themes that tint the backgrounds, chosen in the
        sidebar. Larger page titles. A logo beside the name. One page width across
        every view. An image view that follows light and dark mode.
  - [x] **13b — Library and image view.**
    - A photo that finishes uploading moves straight into the grid, with no
      placeholder flashing at the top first.
    - Photos animate as they load in, and opening one grows it out of its tile.
    - Rows adapt to the screen: fewer, larger photos on a small one.
    - Rounded corners and more space between thumbnails.
    - A transition between one photo and the next.
    - The details panel behaves like the main sidebar: animated, toggled by a
      shortcut, with icons and colour instead of plain text.
    - The main sidebar can be opened from the image view.
  - [x] **13c — Front page.**
    - More colour.
    - A short last row fills from the left, not the right.
    - The board sits inside a page that feels like part of an application: spacing,
      sections, something beyond the pictures.
    - A mid-sized image, so the board does not load the largest copy of every photo.
  - [x] **13d — Favourites, albums and moods.**
    - Favourites gets a layout of its own, not the library's.
    - Albums show larger photos in a layout with some character, and are edited
      with the form fields and inputs used in `endgame`.
    - The mood board uses the room it has, on any screen.
    - The mood preview no longer squashes its photos into a strip.
    - Adding to a mood from the image view; reordering an album or a mood without a
      mouse.
  - [x] **13e — Modals and the upload flow.**
    - The dialog component is used for every task that interrupts: creating,
      confirming, picking.
    - Uploading becomes a guided, animated modal: steps that transition from choosing
      files, through previews of what was chosen, to progress and the result.
    - Selecting several photos in the library, to add them to an album in one go.
    - Arranging the front page's photos by hand.
  - [x] **13f — Filter previews.** In the image view, try a preset on the photo and
        watch it change live.

### v1.1

- [x] **14 — The kit as a package.** `@kujoforall/paper-ui` replaces the copied kit: its
  components, stylesheet, theme and sidebar app (ADR-0014).
- [x] **15 — The kit's image viewer.** The lightbox and the front page's viewer are the
  kit's `ImageViewer`, with this app's actions, details and looks in its toolbar
  and panel.
- [x] **16 — The kit's selection and cards.** Picking photos uses the kit's selection hook
  and bar; a photo in the grid is the kit's `ImageCard` with its `Image`.
- [x] **17 — The kit's file helpers.** Choosing and dropping files, folders included, is
  the kit's `pickFiles` and `filesFromDrop`; vault keeps only its rule that a folder
  brings JPEGs.
- [x] **18 — The kit on the remaining screens.** Sign-in is the kit's `FocusShell`; the
  upload dialog's controls over a picture are the kit's on-media button; radii and
  layers use the kit's tokens.
- [x] **19 — The front page as a spread.** The wall is the kit's images in justified rows
  on an editorial rhythm under handwritten months, and scrolls like any page
  (ADR-0015).
- [x] **20 — The kit's basic parts everywhere.** Fields, buttons, the strength slider and
  progress bars are the kit's; so are the loading, empty, failed and not-found states,
  the delete confirmations (`useConfirm`, a toast if it fails) and the upload dialog's
  frame and first step (`StepDialog`, `FileDropArea`). Vault's own markup is left only
  in its patterns: the upload queue, the looks grid, the album picker, the mood board.
- [x] **21 — The kit's motion.** Every transition runs on the kit's duration tokens.
- [x] **22 — Pages that move.** Each page rises in as it arrives (the kit's rise-in, as
      in endgame), and the sidebar keeps the branches you opened as pages change. On
      paper-ui 0.5.1.
- [x] **23 — Photos load as the kit's pictures.** The loading grid is the kit's Image
      waiting for its picture, not a separate skeleton, so a screen looks the same from
      the first paint until each photo fades in; album covers, the picker, the tray and
      the look previews are the kit's Image too, with its loading and empty states.
- [x] **24 — A board for every width.** A mood takes one of three arrangements by the
      room it has (twelve by eight at 3:2 from 36rem, fitted to the screen's height;
      six by eight at 3:4; two columns), never one arrangement stretched, so no place
      turns into a sliver and photos are not cropped to match. Its photos are the
      kit's Image.
- [x] **25 — Search.** ⌘K (and Search at the top of the sidebar) opens the kit's
      Spotlight over every page, album and mood, and Upload photos, as in endgame and
      medialogue.
- [x] **26 — Straight to the library.** Opening vault while signed in goes to the
      library, not the front page; the owner can still reach the front page from
      inside the app, and a link to one photo still shows that photo.
- [x] **27 — Room under a mood.** Under the board: photos from the library to add, or
      to swap in for a photo on a full board (into the same place), and the other
      moods, with New mood; with no other mood, the kit's empty state invites one.
- [ ] **Tests.** Deferred by decision — see ADR-0012.
- [ ] **GPU processing step.** Designed for, not built — see ADR-0011.

## Endpoints

| Method | Path            |                                             |
| ------ | --------------- | ------------------------------------------- |
| GET    | `/health`       | The build that is running                   |
| GET    | `/health/live`  | 200 while the process is up, even draining  |
| GET    | `/health/ready` | 503 once shutdown has begun                 |
| GET    | `/api/auth/me`  | Whether the caller is the owner             |
| POST   | `/api/auth/login` | `{ "password" }`; sets the session cookie |
| POST   | `/api/auth/logout` | Clears it                                |
| POST   | `/api/uploads/check` | `{ "hashes" }` → the ones not yet held |
| PUT    | `/api/uploads/:sha256?filename=` | One JPEG as the raw body, 32 MiB at most |
| GET    | `/api/photos?cursor=&limit=&favourite=true&public=true` | The timeline, newest first, a page at a time |
| GET    | `/api/photos/front-page` | The public photos, in the order visitors see them |
| PUT    | `/api/photos/front-page/order` | `{ "photoIds" }`, the whole order |
| GET    | `/api/photos/:id` | Metadata, EXIF summary and processing status |
| PATCH  | `/api/photos/:id` | `{ "favourite", "public" }`, either or both |
| DELETE | `/api/photos/:id` | Removes the row, the derivatives and the original |
| GET    | `/api/collections?kind=album\|mood` | Albums or moods, newest first, with count, cover and first photos |
| POST   | `/api/collections` | `{ "kind", "title" }` |
| GET    | `/api/collections/:id` | One album and its photos, in order |
| PATCH  | `/api/collections/:id` | `{ "title", "description", "coverPhotoId" }`, any of them |
| DELETE | `/api/collections/:id` | The album only; its photos stay |
| POST   | `/api/collections/:id/photos` | `{ "photoIds" }`, appended in that order; 422 past a mood's ten |
| DELETE | `/api/collections/:id/photos` | `{ "photoIds" }` |
| PUT    | `/api/collections/:id/order` | `{ "photoIds" }`, the whole order |
| POST   | `/api/photos/:id/retry` | Re-run a photo's failed steps |
| GET    | `/api/events` | Server-sent events: a photo's status as it changes |
| GET    | `/api/public/photos` | No session needed: the public photos, with shape and month only |
| GET    | `/media/:id/thumb` | WebP, 400 px high |
| GET    | `/media/:id/medium` | WebP, 1280 px on the long edge; made in the background, may 404 briefly |
| GET    | `/media/:id/display` | WebP, 2048 px on the long edge, under 1 MB |
| GET    | `/media/:id/original` | The untouched JPEG, as a download |

Everything else under `/api` answers 401 without a session (ADR-0009). `/media` serves
a visitor the thumbnail and display copy of a public photo and answers 404 for
everything else, originals included.

## Local development

```bash
npm install
npm run dev       # the API on :8080, reading .env if there is one; data goes in ./data
npm run dev:web   # the SPA on :5173, proxying /api and /health to :8080
```

Sign-in is disabled until both of these are set. For local use, put them in `.env`,
which is git-ignored:

```bash
echo "OWNER_PASSWORD_HASH=$(npm run -s hash-password)" >> .env
echo "SESSION_SECRET=$(openssl rand -base64 48)" >> .env
```

To run what the image runs — one process serving both:

```bash
VERSION=sha-local npm run build
DATA_DIR=./data npm start
open http://localhost:8080
```

## Testing

None in v1. Tests are the first item of v1.1 (ADR-0012). CI type-checks every pull
request.

## Deployment

Push to `main`. CI builds an immutable `sha-` tagged image and commits that tag into
the chart; Argo CD syncs it and Kubernetes rolls it out behind readiness probes.
Nothing is deployed by hand.

`/health` reports the build it was compiled from, so a deploy is observable:

```bash
curl -s https://vault.nandan-hl.dev/health
# {"status":"ok","version":"sha-a1b2c3d"}
```

Bootstrap and rollback are in [`DEPLOY.md`](./DEPLOY.md). Conventions live in
[`CLAUDE.md`](./CLAUDE.md); architecture in [`docs/ARCHITECTURE.md`](./docs/ARCHITECTURE.md).
