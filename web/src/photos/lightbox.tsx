import * as DialogPrimitive from "@radix-ui/react-dialog";
import { useQuery } from "@tanstack/react-query";
import { Check, ChevronLeft, ChevronRight, Download, FolderPlus, Globe, Heart, PanelRight, RotateCw, Trash2, X } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { albumsQuery, useAddToCollection } from "@/collections/api.ts";
import { cn } from "@/lib/utils.ts";
import { Button } from "@/ui/button.tsx";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/ui/dialog.tsx";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuTrigger } from "@/ui/dropdown-menu.tsx";
import { Tooltip } from "@/ui/tooltip.tsx";
import { photoQuery, useDeletePhoto, useRetryPhoto, useSetFavourite, useSetPublic, type Photo } from "./api.ts";
import { aspect, camera, dimensions, exposure, fileSize, lens, takenLabel, uploadedLabel } from "./format.ts";

const INFO_KEY = "lightbox-info";

function Fact({ label, children }: { label: string; children: ReactNode }) {
  if (children === null) return null;
  return (
    <div className="py-1.5">
      <dt className="text-caption text-ink-tertiary">{label}</dt>
      <dd className="text-sm break-words text-ink">{children}</dd>
    </div>
  );
}

function Info({ photo }: { photo: Photo }) {
  const numbers = exposure(photo);
  return (
    <aside aria-label="Photo details" className="w-full shrink-0 overflow-y-auto bg-surface-sunken p-5 max-md:max-h-[40dvh] md:w-80">
      <h2 className="text-h3 break-words text-ink">{photo.filename}</h2>
      <p className="mt-0.5 text-sm text-ink-secondary">{takenLabel(photo) ?? "The camera did not record a date"}</p>

      {/* The exposure, set as a camera's playback screen sets it: four
          figures side by side, the first thing read. */}
      {numbers.length > 0 && (
        <p className="mt-5 flex flex-wrap gap-x-4 gap-y-1 text-body font-medium text-ink tabular-nums">
          {numbers.map((n) => (
            <span key={n}>{n}</span>
          ))}
        </p>
      )}

      <dl className="mt-5">
        <Fact label="Camera">{camera(photo)}</Fact>
        <Fact label="Lens">{lens(photo)}</Fact>
        <Fact label="Size">{dimensions(photo)}</Fact>
        <Fact label="File">{fileSize(photo)}</Fact>
        <Fact label="Added">{uploadedLabel(photo)}</Fact>
        <Fact label="Visibility">{photo.public ? "On the front page, for anyone" : "Private"}</Fact>
      </dl>
    </aside>
  );
}

/* Where a photo can be filed. Adding is idempotent on the server, so a tick
   here only records what was pressed while the menu has been open. */
function AddToAlbum({ photo }: { photo: Photo }) {
  const albums = useQuery(albumsQuery);
  const add = useAddToCollection();
  const [added, setAdded] = useState<Set<string>>(new Set());
  useEffect(() => setAdded(new Set()), [photo.id]);

  return (
    <DropdownMenu>
      <Tooltip content="Add to an album" side="bottom">
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="icon" aria-label="Add to an album">
            <FolderPlus />
          </Button>
        </DropdownMenuTrigger>
      </Tooltip>
      {/* Portalled out of the sheet, so it has to be told it is dark too. */}
      <DropdownMenuContent align="end" className="dark max-h-80 w-56 overflow-y-auto text-ink">
        <DropdownMenuLabel>Add to an album</DropdownMenuLabel>
        {albums.data?.length === 0 && <p className="px-2 py-1.5 text-sm text-ink-tertiary">No albums yet. Make one under Albums.</p>}
        {albums.data?.map((album) => (
          <DropdownMenuItem
            key={album.id}
            // Stays open, so one photo can go into several albums.
            onSelect={(event) => {
              event.preventDefault();
              add.mutate({ id: album.id, photoIds: [photo.id] }, { onSuccess: () => setAdded((prev) => new Set(prev).add(album.id)) });
            }}
          >
            <span className="min-w-0 flex-1 truncate">{album.title}</span>
            {added.has(album.id) && <Check className="size-4 text-tag-green-ink" />}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/* One photo at a time, as large as the window allows. Always dark, whatever
   the theme: a photograph is judged against a dark surround, and a white
   one flattens it. `photos` is the list behind it, in order, for stepping. */
export function Lightbox({
  id,
  photos,
  onShow,
  onClose,
  actions,
}: {
  id: string;
  photos: Photo[];
  onShow: (id: string) => void;
  onClose: () => void;
  /** Extra buttons for the place it was opened from: an album's "remove", say. */
  actions?: (photo: Photo) => ReactNode;
}) {
  const index = photos.findIndex((p) => p.id === id);
  // Opened from a link to a photo the list has not paged in yet.
  const alone = useQuery({ ...photoQuery(id), enabled: index === -1 });
  const photo = index === -1 ? alone.data : photos[index];
  const before = index > 0 ? photos[index - 1] : undefined;
  const after = index !== -1 ? photos[index + 1] : undefined;

  const setFavourite = useSetFavourite();
  const setPublic = useSetPublic();
  const deletePhoto = useDeletePhoto();
  const retryPhoto = useRetryPhoto();
  const [confirming, setConfirming] = useState(false);
  const [info, setInfo] = useState(() => {
    try {
      return localStorage.getItem(INFO_KEY) !== "closed";
    } catch {
      return true;
    }
  });
  const toggleInfo = () => {
    setInfo((open) => {
      try {
        localStorage.setItem(INFO_KEY, open ? "closed" : "open");
      } catch {
        // Private mode: the choice lasts for this page view only.
      }
      return !open;
    });
  };

  const toggleFavourite = () => {
    if (photo !== undefined && photo.status === "ready") setFavourite.mutate({ id: photo.id, favourite: !photo.favourite });
  };

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (confirming || event.metaKey || event.ctrlKey || event.altKey) return;
      if (event.key === "ArrowLeft" && before !== undefined) onShow(before.id);
      else if (event.key === "ArrowRight" && after !== undefined) onShow(after.id);
      else if (event.key === "f") toggleFavourite();
      else if (event.key === "i") toggleInfo();
      else if (event.key === "Backspace" || event.key === "Delete") setConfirming(true);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  // The neighbours are the likeliest next request; have them in the cache.
  useEffect(() => {
    for (const next of [after, before]) {
      if (next?.status === "ready") new Image().src = `/media/${next.id}/display`;
    }
  }, [before, after]);

  const confirmDelete = () => {
    if (photo === undefined) return;
    const goTo = after ?? before;
    deletePhoto.mutate(photo.id, {
      onSuccess: () => {
        setConfirming(false);
        if (goTo !== undefined) onShow(goTo.id);
        else onClose();
      },
    });
  };

  return (
    <DialogPrimitive.Root open onOpenChange={(open) => !open && onClose()}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Content
          aria-describedby={undefined}
          // Focus the sheet, not its first button: a focused button shows its
          // tooltip, and the photo should be all there is to look at.
          onOpenAutoFocus={(event) => {
            event.preventDefault();
            (event.currentTarget as HTMLElement).focus();
          }}
          // `dark` here makes every token inside resolve to the dark theme.
          className="dark fixed inset-0 z-50 flex animate-fade-in flex-col bg-surface text-ink outline-none"
        >
          <DialogPrimitive.Title className="sr-only">{photo?.filename ?? "Photo"}</DialogPrimitive.Title>

          <header className="flex h-12 shrink-0 items-center gap-1 px-2">
            <Tooltip content="Close" shortcut="Esc" side="bottom">
              <Button variant="ghost" size="icon" aria-label="Close" onClick={onClose}>
                <X />
              </Button>
            </Tooltip>
            <span className="min-w-0 flex-1 truncate px-1 text-sm text-ink-secondary">
              {index !== -1 && `${(index + 1).toLocaleString()} of ${photos.length.toLocaleString()}`}
            </span>
            {photo !== undefined && (
              <>
                {photo.status === "ready" && (
                  <Tooltip content={photo.favourite ? "Remove from favourites" : "Add to favourites"} shortcut="F" side="bottom">
                    <Button variant="ghost" size="icon" aria-label="Favourite" aria-pressed={photo.favourite} onClick={toggleFavourite}>
                      <Heart className={cn(photo.favourite && "fill-current text-tag-red-ink")} />
                    </Button>
                  </Tooltip>
                )}
                {photo.status === "ready" && (
                  <Tooltip content={photo.public ? "On the front page. Take it off" : "Show on the front page"} side="bottom">
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label="Show on the front page"
                      aria-pressed={photo.public}
                      onClick={() => setPublic.mutate({ id: photo.id, isPublic: !photo.public })}
                      className={photo.public ? "text-accent-text" : undefined}
                    >
                      <Globe />
                    </Button>
                  </Tooltip>
                )}
                {actions?.(photo)}
                <AddToAlbum photo={photo} />
                <Tooltip content="Download the original" side="bottom">
                  <Button asChild variant="ghost" size="icon">
                    <a href={`/media/${photo.id}/original`} aria-label="Download the original">
                      <Download />
                    </a>
                  </Button>
                </Tooltip>
                <Tooltip content="Delete" shortcut="⌫" side="bottom">
                  <Button variant="ghost" size="icon" aria-label="Delete" onClick={() => setConfirming(true)}>
                    <Trash2 />
                  </Button>
                </Tooltip>
                <Tooltip content={info ? "Hide details" : "Show details"} shortcut="I" side="bottom">
                  <Button variant="ghost" size="icon" aria-label="Details" aria-pressed={info} onClick={toggleInfo}>
                    <PanelRight />
                  </Button>
                </Tooltip>
              </>
            )}
          </header>

          <div className="flex min-h-0 flex-1 flex-col md:flex-row">
            {/* A size container, so the photo can be told to be as large as
                fits both ways while keeping its shape. */}
            <div className="group relative flex min-h-0 min-w-0 flex-1 items-center justify-center p-2 [container-type:size] md:p-4">
              {photo === undefined ? (
                alone.isError && <p className="text-sm text-ink-secondary">This photo is no longer in the library.</p>
              ) : photo.status === "ready" ? (
                <img
                  key={photo.id}
                  src={`/media/${photo.id}/display`}
                  alt={photo.filename}
                  // The thumbnail, already in the cache from the grid, holds
                  // the place while the larger copy arrives.
                  style={{
                    width: `min(100cqw, calc(100cqh * ${aspect(photo)}))`,
                    aspectRatio: aspect(photo),
                    backgroundImage: `url(/media/${photo.id}/thumb)`,
                    backgroundSize: "cover",
                  }}
                />
              ) : (
                <div className="max-w-xs text-center">
                  <p className="text-sm text-ink">
                    {photo.status === "failed" ? "This file could not be processed." : "Still being processed."}
                  </p>
                  {photo.status === "failed" && (
                    <>
                      <p className="mt-1 text-sm text-ink-secondary">The original is stored. It may be damaged; retry, or delete it.</p>
                      <Button className="mt-4" onClick={() => retryPhoto.mutate(photo.id)} disabled={retryPhoto.isPending}>
                        <RotateCw />
                        Retry
                      </Button>
                    </>
                  )}
                </div>
              )}

              {before !== undefined && (
                <Button
                  variant="subtle"
                  size="icon"
                  aria-label="Previous photo"
                  onClick={() => onShow(before.id)}
                  className="affordance absolute top-1/2 left-3 -translate-y-1/2 rounded-full bg-black/40 text-white backdrop-blur-sm hover:bg-black/60 max-md:opacity-100"
                >
                  <ChevronLeft />
                </Button>
              )}
              {after !== undefined && (
                <Button
                  variant="subtle"
                  size="icon"
                  aria-label="Next photo"
                  onClick={() => onShow(after.id)}
                  className="affordance absolute top-1/2 right-3 -translate-y-1/2 rounded-full bg-black/40 text-white backdrop-blur-sm hover:bg-black/60 max-md:opacity-100"
                >
                  <ChevronRight />
                </Button>
              )}
            </div>

            {info && photo !== undefined && <Info photo={photo} />}
          </div>

          <Dialog open={confirming} onOpenChange={setConfirming}>
            {/* Portalled out of the sheet, so it has to be told it is dark too. */}
            <DialogContent showClose={false} className="dark max-w-sm text-ink">
              <DialogHeader className="pr-5">
                <DialogTitle>Delete this photo?</DialogTitle>
                <DialogDescription>
                  {photo?.filename} and its original file are removed from the server. This cannot be undone.
                </DialogDescription>
              </DialogHeader>
              {deletePhoto.isError && <p className="px-5 pt-3 text-sm text-danger">It could not be deleted. Try again.</p>}
              <DialogFooter className="mt-4">
                <Button onClick={() => setConfirming(false)}>Cancel</Button>
                <Button variant="danger" onClick={confirmDelete} disabled={deletePhoto.isPending}>
                  {deletePhoto.isPending ? "Deleting…" : "Delete photo"}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
