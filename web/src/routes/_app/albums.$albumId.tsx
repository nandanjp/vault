import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { FolderMinus, ImageUp, Plus, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { z } from "zod";
import { AlbumGrid } from "@/collections/album-grid.tsx";
import { albumQuery, useAddToAlbum, useDeleteAlbum, useRemoveFromAlbum, useReorderAlbum, useUpdateAlbum, type AlbumDetail } from "@/collections/api.ts";
import { PhotoPicker } from "@/collections/picker.tsx";
import { Lightbox } from "@/photos/lightbox.tsx";
import { RoughBox } from "@/sketch/rough.tsx";
import { Button } from "@/ui/button.tsx";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/ui/dialog.tsx";
import { Tooltip } from "@/ui/tooltip.tsx";

export const Route = createFileRoute("/_app/albums/$albumId")({
  validateSearch: z.object({ photo: z.string().optional() }),
  component: AlbumPage,
});

/* A heading that is also its own editor: no box until it is focused, saved
   when focus leaves or Enter is pressed, put back with Escape. */
function QuietField({
  value,
  onSave,
  label,
  placeholder,
  className,
}: {
  value: string;
  onSave: (next: string) => void;
  label: string;
  placeholder?: string;
  className: string;
}) {
  const [draft, setDraft] = useState(value);
  useEffect(() => setDraft(value), [value]);

  return (
    <input
      aria-label={label}
      value={draft}
      placeholder={placeholder}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={() => {
        const next = draft.trim();
        if (next !== value) onSave(next);
        setDraft(next === "" && placeholder === undefined ? value : next);
      }}
      onKeyDown={(e) => {
        if (e.key === "Enter") e.currentTarget.blur();
        if (e.key === "Escape") {
          setDraft(value);
          // After the state is back, so the blur saves nothing.
          const input = e.currentTarget;
          setTimeout(() => input.blur());
        }
      }}
      className={`-mx-1.5 w-full truncate rounded-control bg-transparent px-1.5 outline-none placeholder:text-ink-tertiary hover:bg-tint-hover focus:bg-tint-hover ${className}`}
    />
  );
}

function Album({ album, open }: { album: AlbumDetail; open: string | undefined }) {
  const navigate = useNavigate();
  const update = useUpdateAlbum(album.id);
  const remove = useRemoveFromAlbum(album.id);
  const reorder = useReorderAlbum(album.id);
  const add = useAddToAlbum();
  const deleteAlbum = useDeleteAlbum(album.id, () => void navigate({ to: "/albums" }));
  const [picking, setPicking] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const show = (id: string) => void navigate({ to: ".", search: (prev) => ({ ...prev, photo: id }), replace: true });
  const close = () => void navigate({ to: ".", search: (prev) => ({ ...prev, photo: undefined }) });
  const count = album.photos.length;

  return (
    <div className="px-4 pt-8 pb-24 @4xl:px-8">
      <header className="mb-6 px-1">
        <div className="flex items-start gap-4">
          <div className="min-w-0 flex-1">
            <QuietField
              label="Album name"
              value={album.title}
              // A name cannot be emptied; an empty draft goes back to what it was.
              onSave={(title) => title !== "" && update.mutate({ title })}
              className="text-title text-ink"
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
        <RoughBox pen={{ seed: 53, stroke: "var(--ink-tertiary)", dashed: true }} className="mx-1">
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
    </div>
  );
}

function AlbumPage() {
  const { albumId } = Route.useParams();
  const { photo } = Route.useSearch();
  const album = useQuery(albumQuery(albumId));

  if (album.isError) {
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
