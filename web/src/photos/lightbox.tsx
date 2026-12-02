import * as DialogPrimitive from "@radix-ui/react-dialog";
import { useQuery } from "@tanstack/react-query";
import {
  Aperture,
  CalendarPlus,
  Camera,
  Check,
  ChevronLeft,
  ChevronRight,
  Download,
  FolderPlus,
  Gauge,
  Globe,
  HardDrive,
  Heart,
  Lock,
  PanelLeft,
  PanelRight,
  RotateCw,
  Ruler,
  ScanSearch,
  SlidersHorizontal,
  Timer,
  Trash2,
  X,
  type LucideIcon,
} from "lucide-react";
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { MOOD_LIMIT } from "../../../src/collections/limits.ts";
import { albumsQuery, moodsQuery, useAddToCollection, type Collection } from "@/collections/api.ts";
import { cn } from "@/lib/utils.ts";
import { toggleSidebar } from "@/ui/app-shell.tsx";
import { Badge, type TagColor } from "@/ui/badge.tsx";
import { Button } from "@/ui/button.tsx";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/ui/dialog.tsx";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuTrigger } from "@/ui/dropdown-menu.tsx";
import { Tooltip } from "@/ui/tooltip.tsx";
import { setActivePhoto } from "./active.ts";
import { photoQuery, useDeletePhoto, useRetryPhoto, useSetFavourite, useSetPublic, type Photo } from "./api.ts";
import { FilterStrip, lookCss } from "./filters.tsx";
import { aspect, camera, dimensions, exposure, fileSize, lens, takenLabel, uploadedLabel, type Setting } from "./format.ts";

const INFO_KEY = "lightbox-info";

// Each of the four settings keeps one colour and one icon wherever it shows,
// so a glance finds the aperture without reading.
const SETTINGS: Record<Setting["kind"], { icon: LucideIcon; color: TagColor; label: string }> = {
  focal: { icon: ScanSearch, color: "blue", label: "Focal length" },
  aperture: { icon: Aperture, color: "orange", label: "Aperture" },
  shutter: { icon: Timer, color: "green", label: "Shutter speed" },
  iso: { icon: Gauge, color: "purple", label: "ISO" },
};

function Fact({ icon: Icon, tint, label, children }: { icon: LucideIcon; tint: string; label: string; children: ReactNode }) {
  if (children === null) return null;
  return (
    <div className="flex items-start gap-3 py-2">
      <span className={cn("mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-control", tint)}>
        <Icon className="size-4" />
      </span>
      <div className="min-w-0">
        <dt className="text-caption text-ink-tertiary">{label}</dt>
        <dd className="text-sm break-words text-ink">{children}</dd>
      </div>
    </div>
  );
}

function Details({ photo }: { photo: Photo }) {
  const settings = exposure(photo);
  return (
    <div className="flex h-full w-full flex-col overflow-y-auto p-5 md:w-80">
      <h2 className="text-h3 break-words text-ink">{photo.filename}</h2>
      <p className="mt-0.5 text-sm text-ink-secondary">{takenLabel(photo) ?? "The camera did not record a date"}</p>

      {/* The exposure, as a camera's playback screen sets it: four figures
          side by side, the first thing read. */}
      {settings.length > 0 && (
        <ul className="mt-5 flex flex-wrap gap-1.5">
          {settings.map(({ kind, text }) => {
            const { icon: Icon, color, label } = SETTINGS[kind];
            return (
              <li key={kind}>
                <Tooltip content={label} side="bottom">
                  <Badge color={color} className="h-7 gap-1.5 px-2 text-sm tabular-nums [&_svg]:size-3.5">
                    <Icon />
                    {text}
                  </Badge>
                </Tooltip>
              </li>
            );
          })}
        </ul>
      )}

      <dl className="mt-4">
        <Fact icon={Camera} tint="bg-tag-gray-bg text-tag-gray-ink" label="Camera">
          {camera(photo)}
        </Fact>
        <Fact icon={Aperture} tint="bg-tag-brown-bg text-tag-brown-ink" label="Lens">
          {lens(photo)}
        </Fact>
        <Fact icon={Ruler} tint="bg-tag-yellow-bg text-tag-yellow-ink" label="Size">
          {dimensions(photo)}
        </Fact>
        <Fact icon={HardDrive} tint="bg-tag-pink-bg text-tag-pink-ink" label="File">
          {fileSize(photo)}
        </Fact>
        <Fact icon={CalendarPlus} tint="bg-tag-blue-bg text-tag-blue-ink" label="Added">
          {uploadedLabel(photo)}
        </Fact>
        <Fact
          icon={photo.public ? Globe : Lock}
          tint={photo.public ? "bg-tag-green-bg text-tag-green-ink" : "bg-tag-gray-bg text-tag-gray-ink"}
          label="Visibility"
        >
          {photo.public ? "On the front page, for anyone" : "Private"}
        </Fact>
      </dl>
    </div>
  );
}

/* Where a photo can be filed: any album, and any mood with room. Adding is
   idempotent on the server, so a tick here only records what was pressed
   while the menu has been open. */
function AddTo({ photo }: { photo: Photo }) {
  const albums = useQuery(albumsQuery);
  const moods = useQuery(moodsQuery);
  const add = useAddToCollection();
  const [added, setAdded] = useState<Set<string>>(new Set());
  useEffect(() => setAdded(new Set()), [photo.id]);
  const nothing = albums.data?.length === 0 && moods.data?.length === 0;

  const item = (collection: Collection, full: boolean) => (
    <DropdownMenuItem
      key={collection.id}
      disabled={full && !added.has(collection.id)}
      // Stays open, so one photo can go into several.
      onSelect={(event) => {
        event.preventDefault();
        add.mutate({ id: collection.id, photoIds: [photo.id] }, { onSuccess: () => setAdded((prev) => new Set(prev).add(collection.id)) });
      }}
    >
      <span className="min-w-0 flex-1 truncate">{collection.title}</span>
      {added.has(collection.id) ? (
        <Check className="size-4 text-tag-green-ink" />
      ) : (
        collection.kind === "mood" && <span className="text-caption text-ink-tertiary tabular-nums">{full ? "Full" : `${collection.count} of ${MOOD_LIMIT}`}</span>
      )}
    </DropdownMenuItem>
  );

  return (
    <DropdownMenu>
      <Tooltip content="Add to an album or a mood" side="bottom">
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="icon" aria-label="Add to an album or a mood">
            <FolderPlus />
          </Button>
        </DropdownMenuTrigger>
      </Tooltip>
      <DropdownMenuContent align="end" className="max-h-96 w-60 overflow-y-auto">
        {nothing && <p className="px-2 py-1.5 text-sm text-ink-tertiary">No albums or moods yet. Make one from the sidebar.</p>}
        {albums.data !== undefined && albums.data.length > 0 && <DropdownMenuLabel>Albums</DropdownMenuLabel>}
        {albums.data?.map((album) => item(album, false))}
        {moods.data !== undefined && moods.data.length > 0 && <DropdownMenuLabel>Moods</DropdownMenuLabel>}
        {moods.data?.map((mood) => item(mood, mood.count >= MOOD_LIMIT))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/* One photo at a time, as large as the room allows, on the page's own
   surface: light in light mode, dark in dark, tinted by the colour theme.

   It is laid over the page but not over the sidebar, which stays where it is
   and works as usual; for that the dialog is not modal, so nothing outside
   it is switched off. `photos` is the list behind it, in order, for stepping. */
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

  // Closing shrinks the photo back into whichever tile it is now on.
  useEffect(() => setActivePhoto(id), [id]);

  // Which way the last step went, so the new photo can arrive from that side.
  const lastIndex = useRef(index);
  const from = index >= lastIndex.current ? 1 : -1;
  const stepped = lastIndex.current !== index;
  useEffect(() => {
    lastIndex.current = index;
  }, [index]);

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

  // Trying looks on the photo. Kept while stepping, so one look can be seen
  // across several photos; forgotten when the strip is closed.
  const [looks, setLooks] = useState(false);
  const [look, setLook] = useState("original");
  const [strength, setStrength] = useState(1);
  const [comparing, setComparing] = useState(false);
  const toggleLooks = () => {
    setLooks((open) => !open);
    setLook("original");
    setStrength(1);
    setComparing(false);
  };

  const toggleFavourite = () => {
    if (photo !== undefined && photo.status === "ready") setFavourite.mutate({ id: photo.id, favourite: !photo.favourite });
  };

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      // The sidebar is live beside this view; typing in a field there, or
      // anywhere, is not a shortcut.
      const target = event.target as HTMLElement | null;
      if (target !== null && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName))) return;
      if (confirming || event.metaKey || event.ctrlKey || event.altKey) return;
      if (event.key === "ArrowLeft" && before !== undefined) onShow(before.id);
      else if (event.key === "ArrowRight" && after !== undefined) onShow(after.id);
      else if (event.key === "f") toggleFavourite();
      else if (event.key === "i") toggleInfo();
      else if (event.key === "e") toggleLooks();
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
    <DialogPrimitive.Root open modal={false} onOpenChange={(open) => !open && onClose()}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Content
          aria-describedby={undefined}
          // Focus the sheet, not its first button: a focused button shows its
          // tooltip, and the photo should be all there is to look at.
          onOpenAutoFocus={(event) => {
            event.preventDefault();
            (event.currentTarget as HTMLElement).focus();
          }}
          // The sidebar, the upload tray and the menus this view opens are all
          // "outside" it. Using them must not close it.
          onInteractOutside={(event) => event.preventDefault()}
          // Beside the sidebar on a wide screen, following it as it opens and
          // closes; under the drawer on a narrow one.
          className="fixed inset-y-0 right-0 left-0 z-30 flex flex-col bg-surface text-ink outline-none transition-[left] duration-150 ease-out-notion md:left-[var(--sidebar-w,0px)]"
        >
          <DialogPrimitive.Title className="sr-only">{photo?.filename ?? "Photo"}</DialogPrimitive.Title>

          <header className="flex h-12 shrink-0 items-center gap-1 px-2">
            <Tooltip content="Sidebar" shortcut="⌘\" side="bottom">
              <Button variant="ghost" size="icon" aria-label="Toggle the sidebar" onClick={toggleSidebar}>
                <PanelLeft />
              </Button>
            </Tooltip>
            <Tooltip content="Close" shortcut="Esc" side="bottom">
              <Button variant="ghost" size="icon" aria-label="Close" onClick={onClose}>
                <X />
              </Button>
            </Tooltip>
            <span className="min-w-0 flex-1 truncate px-1 text-sm text-ink-secondary tabular-nums">
              {index !== -1 && `${(index + 1).toLocaleString()} of ${photos.length.toLocaleString()}`}
            </span>
            {photo !== undefined && (
              <>
                {photo.status === "ready" && (
                  <Tooltip content={photo.favourite ? "Remove from favourites" : "Add to favourites"} shortcut="F" side="bottom">
                    <Button variant="ghost" size="icon" aria-label="Favourite" aria-pressed={photo.favourite} onClick={toggleFavourite}>
                      <Heart className={cn("transition-transform duration-100 active:scale-90", photo.favourite && "fill-current text-tag-red-ink")} />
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
                <AddTo photo={photo} />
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
                {photo.status === "ready" && (
                  <Tooltip content={looks ? "Stop trying looks" : "Try a look"} shortcut="E" side="bottom">
                    <Button variant="ghost" size="icon" aria-label="Try a look" aria-pressed={looks} onClick={toggleLooks} className={looks ? "bg-tint-hover" : undefined}>
                      <SlidersHorizontal />
                    </Button>
                  </Tooltip>
                )}
                <Tooltip content={info ? "Hide details" : "Show details"} shortcut="I" side="bottom">
                  <Button variant="ghost" size="icon" aria-label="Details" aria-pressed={info} onClick={toggleInfo} className={info ? "bg-tint-hover" : undefined}>
                    <PanelRight />
                  </Button>
                </Tooltip>
              </>
            )}
          </header>

          <div className="flex min-h-0 flex-1 flex-col md:flex-row">
            {/* A size container, so the photo can be told to be as large as
                fits both ways while keeping its shape. */}
            <div className="flex min-h-0 min-w-0 flex-1 flex-col">
              <div className="group relative flex min-h-0 min-w-0 flex-1 items-center justify-center p-3 [container-type:size] md:p-6">
                {photo === undefined ? (
                  alone.isError && <p className="text-sm text-ink-secondary">This photo is no longer in the library.</p>
                ) : photo.status === "ready" ? (
                  <img
                    key={photo.id}
                    src={`/media/${photo.id}/display`}
                    alt={photo.filename}
                    // The thumbnail, already in the cache from the grid, holds
                    // the place while the larger copy arrives. The name pairs
                    // this element with its tile for opening and closing.
                    style={
                      {
                        width: `min(100cqw, calc(100cqh * ${aspect(photo)}))`,
                        aspectRatio: aspect(photo),
                        backgroundImage: `url(/media/${photo.id}/thumb)`,
                        backgroundSize: "cover",
                        viewTransitionName: "photo",
                        "--from": from,
                        // The look being tried, if any. Eased, so changing it
                        // or dragging its strength reads as one photo changing.
                        filter: looks && !comparing ? lookCss(look, strength) : "none",
                      } as CSSProperties
                    }
                    // Only a step slides in. The first photo arrives by growing
                    // out of its tile, and must not also slide.
                    className={cn("rounded-[6px] shadow-md transition-[filter] duration-150 ease-out-notion", stepped && "animate-step-in")}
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
                    className="affordance absolute top-1/2 left-3 -translate-y-1/2 rounded-full bg-surface-overlay shadow-sm hover:bg-surface-overlay max-md:opacity-100"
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
                    className="affordance absolute top-1/2 right-3 -translate-y-1/2 rounded-full bg-surface-overlay shadow-sm hover:bg-surface-overlay max-md:opacity-100"
                  >
                    <ChevronRight />
                  </Button>
                )}
              </div>

              {looks && photo !== undefined && photo.status === "ready" && (
                <FilterStrip photo={photo} look={look} strength={strength} onLook={setLook} onStrength={setStrength} onCompare={setComparing} />
              )}
              </div>

            {/* The details, built like the main sidebar: a sunken column that
                slides its width open and shut, and is out of reach when shut. */}
            <aside
              aria-label="Photo details"
              inert={!info}
              className={cn(
                "shrink-0 overflow-hidden bg-surface-sunken transition-[width,max-height] duration-150 ease-out-notion",
                "max-md:shadow-[inset_0_1px_0_var(--hairline)] md:shadow-[inset_1px_0_0_var(--hairline)]",
                info ? "max-md:max-h-[42dvh] md:w-80" : "max-md:max-h-0 md:w-0",
              )}
            >
              {photo !== undefined && <Details photo={photo} />}
            </aside>
          </div>

          <Dialog open={confirming} onOpenChange={setConfirming}>
            <DialogContent showClose={false} className="max-w-sm">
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
