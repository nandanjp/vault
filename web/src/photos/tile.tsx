import { Link, useSearch } from "@tanstack/react-router";
import { CircleAlert, Globe, Heart } from "lucide-react";
import { Image, ImageCard, ImageCardBadge, ImageCardButton } from "@kujoforall/paper-ui";
import { cn } from "@kujoforall/paper-ui/lib/utils";
import { setActivePhoto, useActivePhoto } from "./active.ts";
import { useSetFavourite, type Photo } from "./api.ts";
import type { Selection } from "@kujoforall/paper-ui/hooks/use-selection";

/* One photo in the grid: the kit's ImageCard, with the kit's Image filling it.
   The only control is the heart, out of sight until the card is hovered or
   focused unless the photo is already a favourite; a public photo says so in a
   corner, always. While photos are being picked, a press picks; it does not open. */
export function Tile({ photo, width, height, selection }: { photo: Photo; width: number; height: number; selection?: Selection | null }) {
  const picking = selection !== undefined && selection !== null;
  const picked = picking && selection.ids.has(photo.id);
  const setFavourite = useSetFavourite();
  // This tile is what the image view grows from and shrinks back to, but only
  // while that view is closed: the name may be on one element at a time.
  const active = useActivePhoto();
  const viewing = (useSearch({ strict: false }) as { photo?: string }).photo !== undefined;
  const paired = active === photo.id && !viewing;

  return (
    <ImageCard
      className="shrink-0"
      style={{ width, height }}
      selecting={picking}
      selected={picked}
      onSelect={({ range }) => selection?.toggle(photo.id, range)}
      bottomLeft={
        // Always shown, never behind a hover: what strangers can see should not
        // take a mouse to find out.
        photo.public && (
          <ImageCardBadge title="On the front page">
            <Globe />
            <span className="sr-only">On the front page</span>
          </ImageCardBadge>
        )
      }
      topRight={
        photo.status === "ready" && (
          <ImageCardButton
            always={photo.favourite}
            aria-label={photo.favourite ? `Remove ${photo.filename} from favourites` : `Add ${photo.filename} to favourites`}
            aria-pressed={photo.favourite}
            onClick={() => setFavourite.mutate({ id: photo.id, favourite: !photo.favourite })}
          >
            <Heart className={cn(photo.favourite && "fill-current")} />
          </ImageCardButton>
        )
      }
    >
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
        className="block h-full w-full rounded-[inherit] outline-offset-[-2px]"
      >
        {photo.status === "ready" ? (
          <Image
            src={`/media/${photo.id}/thumb`}
            alt=""
            loading="lazy"
            draggable={false}
            className="h-full w-full"
            style={paired ? { viewTransitionName: "shared" } : undefined}
          />
        ) : (
          <span className="flex h-full w-full flex-col items-center justify-center gap-1 px-2 text-center text-caption text-ink-tertiary">
            <CircleAlert className="size-4 text-danger" />
            Could not be processed
          </span>
        )}
      </Link>
    </ImageCard>
  );
}
