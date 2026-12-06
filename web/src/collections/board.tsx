import { Link, useSearch } from "@tanstack/react-router";
import { Plus } from "lucide-react";
import { useLayoutEffect, useRef, useState } from "react";
import { MOOD_LIMIT } from "../../../src/collections/limits.ts";
import { setActivePhoto, useActivePhoto } from "@/photos/active.ts";
import type { Photo } from "@/photos/api.ts";
import { cn } from "@kujoforall/paper-ui/lib/utils";
import { RoughBox } from "@kujoforall/paper-ui/sketch";
import { Image } from "@kujoforall/paper-ui";

/* Where each of the ten sits on a 12 × 8 grid: one large, three medium, six
   small, fitted together with no gaps. The first photo takes the largest
   place, so the order of a mood is also its emphasis. */
export const PLACES = [
  "col-[1/5] row-[1/6]",
  "col-[9/13] row-[1/5]",
  "col-[5/9] row-[1/4]",
  "col-[5/9] row-[6/9]",
  "col-[9/11] row-[5/9]",
  "col-[11/13] row-[5/9]",
  "col-[1/3] row-[6/9]",
  "col-[3/5] row-[6/9]",
  "col-[5/7] row-[4/6]",
  "col-[7/9] row-[4/6]",
];

/* The board takes one of three arrangements, by the room it is given (a
   container query, so an open sidebar counts), never by stretching one: a
   stretched arrangement turned its places into slivers on a tablet and into
   flat bands on a wide, short window, and every photo was cropped to match.

   - Wide (from 36rem): the twelve-by-eight above, kept at 3:2 so each cell is
     square, and as large as fits the screen's height.
   - Medium (28-36rem): six by eight, portrait at 3:4, cells still square. The
     first photo is the large square, two squares beside it, two landscapes under
     them, and five small places along the foot.
   - Narrow (under 28rem): two columns, the first and the last photo across
     both, the eight between them square.

   Written out in full, prefix and all, so Tailwind finds every class. */
const WIDE = [
  "@xl:col-[1/5] @xl:row-[1/6]",
  "@xl:col-[9/13] @xl:row-[1/5]",
  "@xl:col-[5/9] @xl:row-[1/4]",
  "@xl:col-[5/9] @xl:row-[6/9]",
  "@xl:col-[9/11] @xl:row-[5/9]",
  "@xl:col-[11/13] @xl:row-[5/9]",
  "@xl:col-[1/3] @xl:row-[6/9]",
  "@xl:col-[3/5] @xl:row-[6/9]",
  "@xl:col-[5/7] @xl:row-[4/6]",
  "@xl:col-[7/9] @xl:row-[4/6]",
];
const MEDIUM = [
  "@md:col-[1/5] @md:row-[1/5]",
  "@md:col-[5/7] @md:row-[1/3]",
  "@md:col-[5/7] @md:row-[3/5]",
  "@md:col-[1/4] @md:row-[5/7]",
  "@md:col-[4/7] @md:row-[5/7]",
  "@md:col-[1/3] @md:row-[7/9]",
  "@md:col-[3/4] @md:row-[7/9]",
  "@md:col-[4/5] @md:row-[7/9]",
  "@md:col-[5/7] @md:row-[7/8]",
  "@md:col-[5/7] @md:row-[8/9]",
];
/** A place's classes. On a phone the two columns lean toward the mood's photos: mostly portraits, and the places are 4:5 with square spans, rather than squares with 3:2 spans that cut a portrait in half. */
const place = (index: number, portrait: boolean) =>
  cn(
    index === 0 || index === PLACES.length - 1 ? (portrait ? "col-span-2 aspect-square" : "col-span-2 aspect-[3/2]") : portrait ? "aspect-[4/5]" : "aspect-square",
    "@md:aspect-auto",
    MEDIUM[index],
    WIDE[index],
  );

/** A photo in its place: the medium copy for the small places, the display copy for the large; the medium one is made in the background and may lag, so a miss falls back. */
function BoardPhoto({ photo, large, shared }: { photo: Photo; large: boolean; shared: boolean }) {
  const [size, setSize] = useState<"display" | "medium">(large ? "display" : "medium");
  // A board crops a photo to its place, but not past half of it: a portrait in a
  // wide place lost half of itself (a mood of only portraits, on a phone). Past that
  // it is shown whole, on a blur of itself (the kit's contain with a backdrop).
  const place = useRef<HTMLSpanElement>(null);
  const [whole, setWhole] = useState(false);
  useLayoutEffect(() => {
    const el = place.current;
    if (el === null || photo.width === null || photo.height === null) return;
    const shape = photo.width / photo.height;
    const measure = () => {
      const { width, height } = el.getBoundingClientRect();
      if (width === 0 || height === 0) return;
      const box = width / height;
      setWhole(1 - Math.min(box, shape) / Math.max(box, shape) > 0.5);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [photo.width, photo.height]);
  return (
    <span ref={place} className="block h-full w-full">
    <Image
      fit={whole ? "contain" : "cover"}
      src={`/media/${photo.id}/${size}`}
      placeholder={`/media/${photo.id}/thumb`}
      alt=""
      draggable={false}
      onError={() => setSize("display")}
      style={shared ? { viewTransitionName: "shared" } : undefined}
      className="h-full w-full rounded-none"
      imgClassName="hover:brightness-[0.92]"
    />
    </span>
  );
}

/* A mood, whole and on one screen: a board that is always ten places, filled
   in order. It takes whatever room it is given, wide or tall; the places
   stretch with it and each photo is cropped to fit its own. The empty ones are drawn by hand and ask for a photo; nothing
   hand-drawn touches a place that has one (ADR-0013). Photos are cropped to
   their place here, which a board allows and the library never does.

   Dragging one photo onto another moves it to that place and shifts the rest. */
export function MoodBoard({ photos, onAdd, onReorder }: { photos: Photo[]; onAdd: () => void; onReorder: (photoIds: string[]) => void }) {
  const [dragging, setDragging] = useState<string | null>(null);
  const [over, setOver] = useState<string | null>(null);
  // As in the library: the place a photo was opened from is the one the image
  // view grows out of and shrinks back into.
  const active = useActivePhoto();
  const viewing = (useSearch({ strict: false }) as { photo?: string }).photo !== undefined;
  // Mostly portraits: the phone's two columns take their shape (see place()).
  const portrait = photos.filter((p) => p.width !== null && p.height !== null && p.height > p.width).length > photos.length / 2;

  const drop = (targetId: string) => {
    if (dragging !== null && dragging !== targetId) {
      const ids = photos.map((p) => p.id);
      const to = ids.indexOf(targetId);
      ids.splice(ids.indexOf(dragging), 1);
      ids.splice(to, 0, dragging);
      onReorder(ids);
    }
    setDragging(null);
    setOver(null);
  };

  return (
    <div className="@container">
      <ol
        className={cn(
          "grid w-full grid-cols-2 gap-2",
          "@md:aspect-[3/4] @md:grid-cols-6 @md:grid-rows-8",
          // As large as fits under the page's header, never smaller than a board can be read at.
          "@xl:mx-auto @xl:aspect-[3/2] @xl:w-[min(100%,max(39rem,calc((100dvh-var(--board-top,14rem))*1.5)))] @xl:grid-cols-12 @xl:grid-rows-8",
        )}
      >
        {PLACES.map((_, index) => {
          const photo = photos[index];
          const position = place(index, portrait);
          if (photo === undefined) {
            return (
              <li key={`empty-${index}`} className={position}>
                <button type="button" onClick={onAdd} aria-label="Add a photo to this mood" className="group block h-full w-full outline-offset-2">
                  <RoughBox
                    pen={{ seed: 90 + index, stroke: "var(--ink-disabled)", dashed: true }}
                    className="flex h-full w-full items-center justify-center text-ink-disabled transition-colors duration-(--duration-fast) group-hover:text-ink-secondary"
                  >
                    {/* Only the next place offers itself; the rest wait. */}
                    {index === photos.length && <Plus className="size-5" />}
                  </RoughBox>
                </button>
              </li>
            );
          }
          return (
            <li
              key={photo.id}
              draggable
              onDragStart={(event) => {
                event.dataTransfer.setData("application/x-vault-photo", photo.id);
                event.dataTransfer.effectAllowed = "move";
                setDragging(photo.id);
              }}
              onDragOver={(event) => {
                if (dragging === null) return;
                event.preventDefault();
                if (over !== photo.id) setOver(photo.id);
              }}
              onDrop={(event) => {
                event.preventDefault();
                drop(photo.id);
              }}
              onDragEnd={() => {
                setDragging(null);
                setOver(null);
              }}
              className={cn(
                position,
                "relative overflow-hidden rounded-[12px] bg-surface-sunken transition-opacity duration-(--duration-fast)",
                dragging === photo.id && "opacity-40",
                over === photo.id && dragging !== photo.id && "outline-2 outline-offset-[-2px] outline-accent",
              )}
            >
              <Link
                to="."
                search={(prev) => ({ ...prev, photo: photo.id })}
                aria-label={`Open ${photo.filename}`}
                onClick={() => setActivePhoto(photo.id)}
                viewTransition
                draggable={false}
                className="block h-full w-full rounded-[12px] outline-offset-[-2px]"
              >
                {/* No place on a board this size is small enough for a thumbnail. */}
                {photo.status === "ready" && <BoardPhoto photo={photo} large={index < 4} shared={active === photo.id && !viewing} />}
              </Link>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

/* The same board, small: how a mood looks in a list. Ten places in the same
   arrangement, so a mood is recognised by its shape and how full it is shows
   as gaps, without squeezing ten photos into a strip. */
export function MiniBoard({ photoIds }: { photoIds: string[] }) {
  return (
    <div aria-hidden className="grid aspect-[3/2] grid-cols-12 grid-rows-8 gap-1">
      {PLACES.map((place, index) => {
        const id = photoIds[index];
        return (
          // A tint, not a surface: it has to show against the card in dark mode too,
          // where the sunken surface and the card are the same colour.
          <div key={index} className={cn(place, "overflow-hidden rounded-[5px] bg-tint-active")}>
            {id !== undefined && <Image src={`/media/${id}/thumb`} alt="" loading="lazy" className="h-full w-full rounded-none bg-transparent" />}
          </div>
        );
      })}
    </div>
  );
}

export { MOOD_LIMIT };
