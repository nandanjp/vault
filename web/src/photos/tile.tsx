import { Link } from "@tanstack/react-router";
import { CircleAlert, Globe, Heart } from "lucide-react";
import { cn } from "@/lib/utils.ts";
import { useSetFavourite, type Photo } from "./api.ts";

/* One photo in the grid. The image is the whole tile; the only control is
   the heart, which stays out of sight until the tile is hovered or focused
   unless the photo is already a favourite. */
export function Tile({ photo, width, height }: { photo: Photo; width: number; height: number }) {
  const setFavourite = useSetFavourite();

  return (
    <div className="group relative shrink-0 overflow-hidden bg-surface-sunken" style={{ width, height }}>
      <Link
        to="."
        search={(prev) => ({ ...prev, photo: photo.id })}
        aria-label={`Open ${photo.filename}`}
        // Dragging is the album grid's business, done on its own wrapper.
        draggable={false}
        className="block h-full w-full outline-offset-[-2px]"
      >
        {photo.status === "ready" ? (
          <img
            src={`/media/${photo.id}/thumb`}
            alt=""
            loading="lazy"
            draggable={false}
            decoding="async"
            className="h-full w-full object-cover transition-[filter] duration-100 group-hover:brightness-[0.92]"
          />
        ) : (
          <span className="flex h-full w-full flex-col items-center justify-center gap-1 px-2 text-center text-caption text-ink-tertiary">
            {photo.status === "failed" && <CircleAlert className="size-4 text-danger" />}
            {photo.status === "failed" ? "Could not be processed" : "Processing"}
          </span>
        )}
      </Link>

      {/* Always shown, never hidden behind a hover: what strangers can see
          should not take a mouse to find out. */}
      {photo.public && (
        <span
          title="On the front page"
          className="pointer-events-none absolute bottom-1.5 left-1.5 flex size-6 items-center justify-center rounded-full bg-black/35 text-white backdrop-blur-sm"
        >
          <Globe className="size-3.5" />
          <span className="sr-only">On the front page</span>
        </span>
      )}

      {photo.status === "ready" && (
        <button
          type="button"
          aria-label={photo.favourite ? `Remove ${photo.filename} from favourites` : `Add ${photo.filename} to favourites`}
          aria-pressed={photo.favourite}
          onClick={() => setFavourite.mutate({ id: photo.id, favourite: !photo.favourite })}
          className={cn(
            "absolute top-1.5 right-1.5 flex size-7 items-center justify-center rounded-full text-white",
            // A soft dark disc, so the heart reads on a bright sky as well as a dark one.
            "bg-black/35 backdrop-blur-sm transition-opacity duration-100 hover:bg-black/55",
            !photo.favourite && "affordance",
          )}
        >
          <Heart className={cn("size-4", photo.favourite && "fill-current")} />
        </button>
      )}
    </div>
  );
}
