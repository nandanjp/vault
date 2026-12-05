import { Link, useSearch } from "@tanstack/react-router";
import { Check, CircleAlert, Globe, Heart } from "lucide-react";
import { useState } from "react";
import { cn } from "@kujoforall/paper-ui/lib/utils";
import { setActivePhoto, useActivePhoto } from "./active.ts";
import { useSetFavourite, type Photo } from "./api.ts";
import type { Selection } from "./selection.tsx";

/* One photo in the grid. The image is the whole tile; the only control is
   the heart, which stays out of sight until the tile is hovered or focused
   unless the photo is already a favourite. */
export function Tile({ photo, width, height, selection }: { photo: Photo; width: number; height: number; selection?: Selection | null }) {
  // While photos are being picked, a press picks; it does not open.
  const picking = selection !== undefined && selection !== null;
  const picked = picking && selection.ids.has(photo.id);
  const setFavourite = useSetFavourite();
  // Shown as it arrives: a photo fades in over its placeholder once loaded.
  // One already in the cache is shown at once, so scrolling back up does not
  // replay the fade.
  const [loaded, setLoaded] = useState(false);

  // This tile is what the image view grows from and shrinks back to, but only
  // while that view is closed: the name may be on one element at a time.
  const active = useActivePhoto();
  const viewing = (useSearch({ strict: false }) as { photo?: string }).photo !== undefined;
  const paired = active === photo.id && !viewing;

  return (
    <div
      className={cn(
        "group relative shrink-0 overflow-hidden rounded-[10px] bg-surface-sunken transition-[scale,box-shadow] duration-150 ease-out-notion",
        picked && "scale-[0.94] shadow-[0_0_0_3px_var(--accent)]",
      )}
      style={{ width, height }}
      onClickCapture={
        picking
          ? (event) => {
              event.preventDefault();
              event.stopPropagation();
              selection.toggle(photo.id, event.shiftKey);
            }
          : undefined
      }
    >
      {picking && (
        <span
          aria-hidden
          className={cn(
            "pointer-events-none absolute top-2 left-2 z-10 flex size-6 items-center justify-center rounded-full shadow-sm transition-colors duration-100",
            picked ? "bg-accent text-accent-ink" : "bg-white/70 text-transparent backdrop-blur-sm",
          )}
        >
          <Check className="size-4" />
        </span>
      )}
      <Link
        to="."
        search={(prev) => ({ ...prev, photo: photo.id })}
        // Named before the navigation starts, so the browser's "before"
        // picture already has this tile marked.
        onClick={() => setActivePhoto(photo.id)}
        viewTransition
        aria-label={picking ? `${picked ? "Unselect" : "Select"} ${photo.filename}` : `Open ${photo.filename}`}
        aria-pressed={picking ? picked : undefined}
        // Dragging is the album grid's business, done on its own wrapper.
        draggable={false}
        className="block h-full w-full rounded-[10px] outline-offset-[-2px]"
      >
        {photo.status === "ready" ? (
          <img
            ref={(img) => {
              if (img?.complete) setLoaded(true);
            }}
            src={`/media/${photo.id}/thumb`}
            alt=""
            loading="lazy"
            draggable={false}
            decoding="async"
            onLoad={() => setLoaded(true)}
            style={paired ? { viewTransitionName: "shared" } : undefined}
            className={cn(
              "h-full w-full object-cover transition-[opacity,filter,transform] duration-200 ease-out-notion group-hover:brightness-[0.94]",
              loaded ? "opacity-100" : "scale-[1.02] opacity-0",
            )}
          />
        ) : (
          <span className="flex h-full w-full flex-col items-center justify-center gap-1 px-2 text-center text-caption text-ink-tertiary">
            <CircleAlert className="size-4 text-danger" />
            Could not be processed
          </span>
        )}
      </Link>

      {/* Always shown, never hidden behind a hover: what strangers can see
          should not take a mouse to find out. */}
      {photo.public && (
        <span
          title="On the front page"
          className="pointer-events-none absolute bottom-2 left-2 flex size-6 items-center justify-center rounded-full bg-black/35 text-white backdrop-blur-sm"
        >
          <Globe className="size-3.5" />
          <span className="sr-only">On the front page</span>
        </span>
      )}

      {photo.status === "ready" && !picking && (
        <button
          type="button"
          aria-label={photo.favourite ? `Remove ${photo.filename} from favourites` : `Add ${photo.filename} to favourites`}
          aria-pressed={photo.favourite}
          onClick={() => setFavourite.mutate({ id: photo.id, favourite: !photo.favourite })}
          className={cn(
            "absolute top-2 right-2 flex size-7 items-center justify-center rounded-full text-white",
            // A soft dark disc, so the heart reads on a bright sky as well as a dark one.
            "bg-black/35 backdrop-blur-sm transition-[opacity,transform] duration-100 hover:bg-black/55 active:scale-90",
            !photo.favourite && "affordance",
          )}
        >
          <Heart className={cn("size-4", photo.favourite && "fill-current")} />
        </button>
      )}
    </div>
  );
}
