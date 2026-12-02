import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ArrowLeftToLine, ArrowRightToLine, FolderMinus, ImageUp, Pencil, Plus } from "lucide-react";
import { useState } from "react";
import { z } from "zod";
import { AlbumGrid } from "@/collections/album-grid.tsx";
import { collectionQuery, useAddToCollection, useRemoveFromCollection, useReorderCollection, useUpdateCollection, type CollectionDetail } from "@/collections/api.ts";
import { EditCollection } from "@/collections/edit-dialog.tsx";
import { PhotoPicker } from "@/collections/picker.tsx";
import { setActivePhoto } from "@/photos/active.ts";
import type { Photo } from "@/photos/api.ts";
import { monthLabel } from "@/photos/format.ts";
import { Lightbox } from "@/photos/lightbox.tsx";
import { Page } from "@/shell/page.tsx";
import { RoughBox } from "@/sketch/rough.tsx";
import { Button } from "@/ui/button.tsx";
import { Tooltip } from "@/ui/tooltip.tsx";

export const Route = createFileRoute("/_app/albums/$albumId")({
  validateSearch: z.object({ photo: z.string().optional() }),
  component: AlbumPage,
});

/** "October 2026", or "August to October 2026" when the album spans more than a month. */
function span(photos: Photo[]): string | null {
  const months = photos.flatMap((p) => (p.takenAt === null ? [] : [p.takenAt.slice(0, 7)])).sort();
  const first = months[0];
  const last = months.at(-1);
  if (first === undefined || last === undefined) return null;
  if (first === last) return monthLabel(first);
  // The year is said once when both ends share it.
  const from = first.slice(0, 4) === last.slice(0, 4) ? monthLabel(first).replace(/\s*\d{4}$/, "") : monthLabel(first);
  return `${from} to ${monthLabel(last)}`;
}

function Album({ album, open }: { album: CollectionDetail; open: string | undefined }) {
  const navigate = useNavigate();
  const update = useUpdateCollection(album.id);
  const remove = useRemoveFromCollection(album.id);
  const reorder = useReorderCollection(album.id);
  const add = useAddToCollection();
  const [picking, setPicking] = useState(false);
  const [editing, setEditing] = useState(false);

  const show = (id: string) => void navigate({ to: ".", search: (prev) => ({ ...prev, photo: id }), replace: true });
  const close = () => void navigate({ to: ".", search: (prev) => ({ ...prev, photo: undefined }), viewTransition: true });
  const count = album.photos.length;
  const cover = album.photos.find((p) => p.id === album.coverPhotoId);
  const when = span(album.photos);

  // One place earlier or later, for when there is no mouse to drag with.
  const move = (photoId: string, by: -1 | 1) => {
    const ids = album.photos.map((p) => p.id);
    const at = ids.indexOf(photoId);
    const to = at + by;
    if (at === -1 || to < 0 || to >= ids.length) return;
    [ids[at], ids[to]] = [ids[to]!, ids[at]!];
    reorder.mutate(ids);
  };

  return (
    <Page>
      {/* The opening spread: the album's name and what it holds on one side,
          its cover on the other, the way a printed album opens. */}
      <header className="mb-10 grid items-center gap-x-12 gap-y-8 @4xl:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
        <div className="min-w-0">
          <p className="mb-3 text-sm font-medium text-accent-text">
            <Link to="/albums" className="hover:underline">
              Albums
            </Link>
          </p>
          <h1 className="text-display break-words text-ink">{album.title}</h1>
          {album.description !== "" && <p className="mt-4 max-w-prose text-body whitespace-pre-line text-ink-secondary">{album.description}</p>}
          <p className="mt-4 text-sm text-ink-tertiary">
            {count === 0 ? "Empty" : `${count.toLocaleString()} photo${count === 1 ? "" : "s"}`}
            {when !== null && `, ${when}`}
          </p>
          <div className="mt-6 flex flex-wrap items-center gap-2">
            <Button variant="primary" onClick={() => setPicking(true)}>
              <Plus />
              Add photos
            </Button>
            <Button onClick={() => setEditing(true)}>
              <Pencil />
              Edit
            </Button>
          </div>
        </div>
        {cover !== undefined && cover.status === "ready" && (
          <Link
            to="."
            search={(prev) => ({ ...prev, photo: cover.id })}
            onClick={() => setActivePhoto(cover.id)}
            viewTransition
            aria-label={`Open the cover, ${cover.filename}`}
            className="group block max-h-[62dvh] overflow-hidden rounded-[20px] shadow-md outline-offset-4"
            style={{ aspectRatio: Math.max(1, (cover.width ?? 3) / (cover.height ?? 2)) }}
          >
            <img
              src={`/media/${cover.id}/display`}
              alt=""
              style={{ backgroundImage: `url(/media/${cover.id}/thumb)`, backgroundSize: "cover" }}
              className="h-full w-full object-cover transition-transform duration-300 ease-out-notion group-hover:scale-[1.02]"
            />
          </Link>
        )}
      </header>

      {count === 0 ? (
        <RoughBox pen={{ seed: 53, stroke: "var(--ink-tertiary)", dashed: true }}>
          <p className="px-6 py-16 text-center font-hand text-2xl text-ink-secondary">Nothing in here yet. Add photos from the library.</p>
        </RoughBox>
      ) : (
        <>
          {count > 1 && <p className="mb-3 text-sm text-ink-tertiary">Drag a photo to move it, or open one and use the arrows in its toolbar.</p>}
          <AlbumGrid photos={album.photos} onReorder={(ids) => reorder.mutate(ids)} />
        </>
      )}

      {open !== undefined && (
        <Lightbox
          id={open}
          photos={album.photos}
          onShow={show}
          onClose={close}
          actions={(photo) => {
            const at = album.photos.findIndex((p) => p.id === photo.id);
            // Only for a photo that is in this album; a stale link may not be.
            if (at === -1) return null;
            return (
              <>
                <Tooltip content="Move earlier in the album" side="bottom">
                  <Button variant="ghost" size="icon" aria-label="Move earlier in the album" disabled={at === 0} onClick={() => move(photo.id, -1)}>
                    <ArrowLeftToLine />
                  </Button>
                </Tooltip>
                <Tooltip content="Move later in the album" side="bottom">
                  <Button variant="ghost" size="icon" aria-label="Move later in the album" disabled={at === count - 1} onClick={() => move(photo.id, 1)}>
                    <ArrowRightToLine />
                  </Button>
                </Tooltip>
                <Tooltip content={album.coverPhotoId === photo.id ? "This is the cover" : "Use as the album cover"} side="bottom">
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label="Use as the album cover"
                    aria-pressed={album.coverPhotoId === photo.id}
                    onClick={() => update.mutate({ coverPhotoId: photo.id })}
                    className={album.coverPhotoId === photo.id ? "text-accent-text" : undefined}
                  >
                    <ImageUp />
                  </Button>
                </Tooltip>
                <Tooltip content="Remove from this album" side="bottom">
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label="Remove from this album"
                    onClick={() => {
                      const next = album.photos[at + 1] ?? album.photos[at - 1];
                      remove.mutate([photo.id]);
                      if (next !== undefined) show(next.id);
                      else close();
                    }}
                  >
                    <FolderMinus />
                  </Button>
                </Tooltip>
              </>
            );
          }}
        />
      )}

      <PhotoPicker
        open={picking}
        onOpenChange={setPicking}
        title={`Add to ${album.title}`}
        alreadyIn={new Set(album.photos.map((p) => p.id))}
        pending={add.isPending}
        onAdd={(photoIds) => add.mutate({ id: album.id, photoIds }, { onSuccess: () => setPicking(false) })}
      />

      <EditCollection collection={album} open={editing} onOpenChange={setEditing} onDeleted={() => void navigate({ to: "/albums" })} />
    </Page>
  );
}

function AlbumPage() {
  const { albumId } = Route.useParams();
  const { photo } = Route.useSearch();
  const album = useQuery(collectionQuery(albumId));

  // A mood's id under /albums would otherwise be drawn as an album.
  if (album.isError || (album.data !== undefined && album.data.kind !== "album")) {
    return (
      <Page>
        <p className="text-sm text-ink-secondary">This album does not exist. It may have been deleted.</p>
        <Button asChild className="mt-4">
          <Link to="/albums">Back to albums</Link>
        </Button>
      </Page>
    );
  }
  return album.data === undefined ? null : <Album album={album.data} open={photo} />;
}
