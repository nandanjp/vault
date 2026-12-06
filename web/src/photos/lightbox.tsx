import { useQuery } from "@tanstack/react-query";
import {
  Aperture,
  CalendarPlus,
  Camera,
  Check,
  Download,
  FolderPlus,
  Gauge,
  Globe,
  HardDrive,
  Heart,
  Lock,
  MoreHorizontal,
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
import { useEffect, useRef, useState, type ReactNode } from "react";
import { MOOD_LIMIT } from "../../../src/collections/limits.ts";
import { albumsQuery, moodsQuery, useAddToCollection, type Collection } from "@/collections/api.ts";
import { cn } from "@kujoforall/paper-ui/lib/utils";
import { useIsPhone } from "@kujoforall/paper-ui/hooks/use-media-query";
import { Badge, Button, DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger, ImageViewer, Segmented, type TagColor, toggleSidebar, Tooltip, useConfirm, useToast, type ViewerItem } from "@kujoforall/paper-ui";
import { setActivePhoto } from "./active.ts";
import { photoQuery, useDeletePhoto, useRetryPhoto, useSetFavourite, useSetPublic, type Photo } from "./api.ts";
import { LOOKS, lookCss, LooksPanel } from "./filters.tsx";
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

/** Something the place it was opened from offers for the photo: an album's "remove", say. A button on a computer, an item under More on a phone. */
export type LightboxAction = { label: string; icon: LucideIcon; onSelect: () => void; disabled?: boolean; pressed?: boolean };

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
  /** What the place it was opened from offers for the photo (see LightboxAction). */
  actions?: (photo: Photo) => LightboxAction[];
}) {
  const index = photos.findIndex((p) => p.id === id);
  // Opened from a link to a photo the list has not paged in yet.
  const alone = useQuery({ ...photoQuery(id), enabled: index === -1 });
  const photo = index === -1 ? alone.data : photos[index];
  const before = index > 0 ? photos[index - 1] : undefined;
  const after = index !== -1 ? photos[index + 1] : undefined;

  // Closing shrinks the photo back into whichever tile it is now on.
  useEffect(() => setActivePhoto(id), [id]);

  const setFavourite = useSetFavourite();
  const setPublic = useSetPublic();
  const deletePhoto = useDeletePhoto();
  const retryPhoto = useRetryPhoto();
  const confirm = useConfirm();
  const toast = useToast();
  // While the delete question is open, the viewer's keys are its, not the viewer's.
  const asking = useRef(false);
  // The side panel shows the photo's details or the looks to try on it, or is
  // shut. Only "details or shut" is remembered between photos and visits;
  // the looks are something reached for, not a place to start.
  const [panel, setPanel] = useState<"details" | "looks" | null>(() => {
    try {
      return localStorage.getItem(INFO_KEY) === "closed" ? null : "details";
    } catch {
      return "details";
    }
  });
  const showPanel = (next: "details" | "looks" | null) => {
    setPanel(next);
    try {
      if (next !== "looks") localStorage.setItem(INFO_KEY, next === null ? "closed" : "open");
    } catch {
      // Private mode: the choice lasts for this page view only.
    }
  };
  const toggleInfo = () => showPanel(panel === "details" ? null : "details");
  const toggleLooks = () => showPanel(panel === "looks" ? null : "looks");

  // A look being tried on the photo. It stays on while stepping, so one look
  // can be seen across several photos, and whichever tab the panel shows; a
  // label over the photo says so. It is gone when the image view closes.
  const [look, setLook] = useState("original");
  const [strength, setStrength] = useState(1);
  const [comparing, setComparing] = useState(false);
  const clearLook = () => {
    setLook("original");
    setStrength(1);
  };

  const toggleFavourite = () => {
    if (photo !== undefined && photo.status === "ready") setFavourite.mutate({ id: photo.id, favourite: !photo.favourite });
  };
  const togglePublic = () => {
    if (photo !== undefined && photo.status === "ready") setPublic.mutate({ id: photo.id, isPublic: !photo.public });
  };
  // A phone's bar holds a few buttons; the rest go under More.
  const phone = useIsPhone();
  const extra = photo === undefined ? [] : (actions?.(photo) ?? []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      // The sidebar is live beside this view; typing in a field there, or
      // anywhere, is not a shortcut.
      const target = event.target as HTMLElement | null;
      // A slider is not typing: the arrows still step between photos from it.
      const slider = target instanceof HTMLInputElement && target.type === "range";
      if (target !== null && !slider && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName))) return;
      if (asking.current || event.metaKey || event.ctrlKey || event.altKey) return;
      // Stepping (the arrows, Home, End) is the viewer's.
      if (event.key === "f") toggleFavourite();
      else if (event.key === "i") toggleInfo();
      else if (event.key === "e") toggleLooks();
      else if (event.key === "Backspace" || event.key === "Delete") void askDelete();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const askDelete = async () => {
    if (photo === undefined || asking.current) return;
    asking.current = true;
    const yes = await confirm({
      title: "Delete this photo?",
      description: `${photo.filename} and its original file are removed from the server. This cannot be undone.`,
      confirmLabel: "Delete photo",
      danger: true,
    });
    asking.current = false;
    if (!yes) return;
    const goTo = after ?? before;
    deletePhoto.mutate(photo.id, {
      onSuccess: () => (goTo !== undefined ? onShow(goTo.id) : onClose()),
      onError: () => toast({ tone: "error", message: "The photo could not be deleted.", action: { label: "Try again", onAction: () => void askDelete() } }),
    });
  };

  // The list behind the viewer, as its items; a photo opened from a link before
  // the list has paged it in is the only item until it does. A photo with no
  // picture yet (processing, failed) is an item without `src`: the overlay says why.
  const listed = index === -1 ? (photo !== undefined ? [photo] : []) : photos;
  const items: ViewerItem[] = listed.map((p) => ({
    id: p.id,
    src: p.status === "ready" ? `/media/${p.id}/display` : undefined,
    // The thumbnail, already in the cache from the grid, holds the place.
    placeholder: p.status === "ready" ? `/media/${p.id}/thumb` : undefined,
    alt: p.filename,
    aspect: aspect(p),
  }));

  return (
    <>
      <ImageViewer
        items={items}
        id={id}
        onShow={onShow}
        onClose={onClose}
        title={photo?.filename ?? "Photo"}
        // Laid over the page but not over the sidebar, which stays usable beside it.
        modal={false}
        className="z-30 transition-[left] duration-(--duration-base) ease-out-notion md:left-[var(--sidebar-w,0px)]"
        // Pairs the photo with its tile, so opening grows it out and closing shrinks it back.
        transitionName="shared"
        // The look being tried, if any; eased, so changing it reads as one photo changing.
        filter={comparing ? "none" : lookCss(look, strength)}
        panelOpen={panel !== null}
        toolbar={
          <>
            {/* On a phone the sidebar is a drawer behind the viewer; nothing to toggle here. */}
            {!phone && (
              <Tooltip content="Sidebar" shortcut="⌘\\" side="bottom">
                <Button variant="ghost" size="icon" aria-label="Toggle the sidebar" onClick={toggleSidebar}>
                  <PanelLeft />
                </Button>
              </Tooltip>
            )}
            {photo !== undefined && (
              <>
                {photo.status === "ready" && (
                  <Tooltip content={photo.favourite ? "Remove from favourites" : "Add to favourites"} shortcut="F" side="bottom">
                    <Button variant="ghost" size="icon" aria-label="Favourite" aria-pressed={photo.favourite} onClick={toggleFavourite}>
                      <Heart className={cn("transition-transform duration-(--duration-fast) active:scale-90", photo.favourite && "fill-current text-tag-red-ink")} />
                    </Button>
                  </Tooltip>
                )}
                {!phone && photo.status === "ready" && (
                  <Tooltip content={photo.public ? "On the front page. Take it off" : "Show on the front page"} side="bottom">
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label="Show on the front page"
                      aria-pressed={photo.public}
                      onClick={togglePublic}
                      className={photo.public ? "text-accent-text" : undefined}
                    >
                      <Globe />
                    </Button>
                  </Tooltip>
                )}
                {!phone &&
                  extra.map((action) => (
                    <Tooltip key={action.label} content={action.label} side="bottom">
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label={action.label}
                        aria-pressed={action.pressed}
                        disabled={action.disabled}
                        onClick={action.onSelect}
                        className={action.pressed ? "text-accent-text" : undefined}
                      >
                        <action.icon />
                      </Button>
                    </Tooltip>
                  ))}
                <AddTo photo={photo} />
                {!phone && (
                  <>
                    <Tooltip content="Download the original" side="bottom">
                      <Button asChild variant="ghost" size="icon">
                        <a href={`/media/${photo.id}/original`} aria-label="Download the original">
                          <Download />
                        </a>
                      </Button>
                    </Tooltip>
                    <Tooltip content="Delete" shortcut="⌫" side="bottom">
                      <Button variant="ghost" size="icon" aria-label="Delete" onClick={() => void askDelete()}>
                        <Trash2 />
                      </Button>
                    </Tooltip>
                  </>
                )}
                {!phone && photo.status === "ready" && (
                  <Tooltip content={panel === "looks" ? "Hide looks" : "Try a look"} shortcut="E" side="bottom">
                    <Button variant="ghost" size="icon" aria-label="Try a look" aria-pressed={panel === "looks"} onClick={toggleLooks} className={panel === "looks" ? "bg-tint-hover" : undefined}>
                      <SlidersHorizontal />
                    </Button>
                  </Tooltip>
                )}
                <Tooltip content={panel === "details" ? "Hide details" : "Show details"} shortcut="I" side="bottom">
                  <Button variant="ghost" size="icon" aria-label="Details" aria-pressed={panel === "details"} onClick={toggleInfo} className={panel === "details" ? "bg-tint-hover" : undefined}>
                    <PanelRight />
                  </Button>
                </Tooltip>
                {/* A phone's bar keeps the few things done most; the rest are one tap further. */}
                {phone && (
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" size="icon" aria-label="More">
                        <MoreHorizontal />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="w-60">
                      {photo.status === "ready" && (
                        <DropdownMenuItem onSelect={togglePublic}>
                          <Globe />
                          {photo.public ? "Take off the front page" : "Show on the front page"}
                        </DropdownMenuItem>
                      )}
                      {photo.status === "ready" && (
                        <DropdownMenuItem onSelect={toggleLooks}>
                          <SlidersHorizontal />
                          {panel === "looks" ? "Hide looks" : "Try a look"}
                        </DropdownMenuItem>
                      )}
                      {extra.length > 0 && <DropdownMenuSeparator />}
                      {extra.map((action) => (
                        <DropdownMenuItem key={action.label} disabled={action.disabled} onSelect={action.onSelect}>
                          <action.icon />
                          {action.label}
                        </DropdownMenuItem>
                      ))}
                      <DropdownMenuSeparator />
                      <DropdownMenuItem asChild>
                        <a href={`/media/${photo.id}/original`}>
                          <Download />
                          Download the original
                        </a>
                      </DropdownMenuItem>
                      <DropdownMenuItem danger onSelect={() => void askDelete()}>
                        <Trash2 />
                        Delete
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                )}
              </>
            )}
          </>
        }
        overlay={
          <>
            {photo === undefined
              ? alone.isError && <p className="text-sm text-ink-secondary">This photo is no longer in the library.</p>
              : photo.status !== "ready" && (
                  <div className="max-w-xs text-center">
                    <p className="text-sm text-ink">{photo.status === "failed" ? "This file could not be processed." : "Still being processed."}</p>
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
            {/* Says a look is on, whichever tab is showing, and takes it off. */}
            {look !== "original" && photo?.status === "ready" && (
              <Button variant="secondary" size="sm" onClick={clearLook} className="absolute top-4 left-1/2 -translate-x-1/2 animate-fade-in rounded-full bg-surface-overlay shadow-sm">
                Previewing {LOOKS.find((l) => l.id === look)?.name}
                <X className="text-ink-tertiary" />
              </Button>
            )}
          </>
        }
        panel={
          photo !== undefined && (
            <div className="flex h-full flex-col">
              {/* Two things the panel can show. */}
              <Segmented
                label="Side panel"
                value={panel ?? "details"}
                onChange={(tab) => showPanel(tab)}
                options={[
                  { value: "details", label: "Details" },
                  { value: "looks", label: "Looks", disabled: photo.status !== "ready" },
                ]}
                className="mx-4 mt-4 shrink-0 [&>*]:flex-1"
              />
              <div className="min-h-0 flex-1">
                {panel === "looks" && photo.status === "ready" ? (
                  <LooksPanel photo={photo} look={look} strength={strength} onLook={setLook} onStrength={setStrength} onCompare={setComparing} />
                ) : (
                  <Details photo={photo} />
                )}
              </div>
            </div>
          )
        }
      />

    </>
  );
}
