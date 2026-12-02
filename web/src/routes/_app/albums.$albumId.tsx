import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { FolderMinus, ImageUp, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { z } from "zod";
import { AlbumGrid } from "@/collections/album-grid.tsx";
import { collectionQuery, useAddToCollection, useDeleteCollection, useRemoveFromCollection, useReorderCollection, useUpdateCollection, type CollectionDetail } from "@/collections/api.ts";
import { PhotoPicker } from "@/collections/picker.tsx";
import { Lightbox } from "@/photos/lightbox.tsx";
import { Page } from "@/shell/page.tsx";
import { RoughBox } from "@/sketch/rough.tsx";
import { Button } from "@/ui/button.tsx";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/ui/dialog.tsx";
import { QuietField } from "@/ui/quiet-field.tsx";
import { Tooltip } from "@/ui/tooltip.tsx";

export const Route = createFileRoute("/_app/albums/$albumId")({
  validateSearch: z.object({ photo: z.string().optional() }),
  component: AlbumPage,
});

function Album({ album, open }: { album: CollectionDetail; open: string | undefined }) {
  const navigate = useNavigate();
  const update = useUpdateCollection(album.id);
  const remove = useRemoveFromCollection(album.id);
  const reorder = useReorderCollection(album.id);
  const add = useAddToCollection();
  const deleteAlbum = useDeleteCollection(album.id, () => void navigate({ to: "/albums" }));
  const [picking, setPicking] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const show = (id: string) => void navigate({ to: ".", search: (prev) => ({ ...prev, photo: id }), replace: true });
  const close = () => void navigate({ to: ".", search: (prev) => ({ ...prev, photo: undefined }), viewTransition: true });
  const count = album.photos.length;

  return (
    <Page>
      <header className="mb-6">
        <div className="flex items-start gap-4">
          <div className="min-w-0 flex-1">
            <QuietField
              label="Album name"
              value={album.title}
              // A name cannot be emptied; an empty draft goes back to what it was.
              onSave={(title) => title !== "" && update.mutate({ title })}
              className="text-display text-ink"
            />
            <QuietField
              label="Description"
              value={album.description}
              placeholder="Add a description"
              onSave={(description) => update.mutate({ description })}
              className="mt-1 text-body text-ink-secondary"
            />
          </div>
          <div className="flex shrink-0 items-center gap-1 pt-2">
            <Button onClick={() => setPicking(true)}>
              <Plus />
              Add photos
            </Button>
            <Tooltip content="Delete album">
              <Button variant="ghost" size="icon" aria-label="Delete album" onClick={() => setDeleting(true)}>
                <Trash2 />
              </Button>
            </Tooltip>
          </div>
        </div>
        <p className="mt-2 text-sm text-ink-tertiary">
          {count === 0 ? "Empty" : `${count.toLocaleString()} photo${count === 1 ? "" : "s"}`}
          {count > 1 && ". Drag to reorder."}
        </p>
      </header>

      {count === 0 ? (
        <RoughBox pen={{ seed: 53, stroke: "var(--ink-tertiary)", dashed: true }} >
          <p className="px-6 py-16 text-center font-hand text-2xl text-ink-secondary">Nothing in here yet. Add photos from the library.</p>
        </RoughBox>
      ) : (
        <AlbumGrid photos={album.photos} onReorder={(ids) => reorder.mutate(ids)} />
      )}

      {open !== undefined && (
        <Lightbox
          id={open}
          photos={album.photos}
          onShow={show}
          onClose={close}
          actions={(photo) =>
            // Only for a photo that is in this album; a stale link may not be.
            album.photos.some((p) => p.id === photo.id) && (
              <>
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
                      const at = album.photos.findIndex((p) => p.id === photo.id);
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
            )
          }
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

      <Dialog open={deleting} onOpenChange={setDeleting}>
        <DialogContent showClose={false} className="max-w-sm">
          <DialogHeader className="pr-5">
            <DialogTitle>Delete this album?</DialogTitle>
            <DialogDescription>
              {album.title} is removed. Its photos stay in the library.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="mt-4">
            <Button onClick={() => setDeleting(false)}>Cancel</Button>
            <Button
              variant="danger"
              disabled={deleteAlbum.isPending}
              onClick={() => deleteAlbum.mutate()}
            >
              Delete album
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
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
      <div className="px-6 pt-10">
        <p className="text-sm text-ink-secondary">This album does not exist. It may have been deleted.</p>
        <Button asChild className="mt-4">
          <Link to="/albums">Back to albums</Link>
        </Button>
      </div>
    );
  }
  return album.data === undefined ? null : <Album album={album.data} open={photo} />;
}
