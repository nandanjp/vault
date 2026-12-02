import { Link, useSearch } from "@tanstack/react-router";
import { Plus } from "lucide-react";
import { useState } from "react";
import { MOOD_LIMIT } from "../../../src/collections/limits.ts";
import { setActivePhoto, useActivePhoto } from "@/photos/active.ts";
import type { Photo } from "@/photos/api.ts";
import { cn } from "@/lib/utils.ts";
import { RoughBox } from "@/sketch/rough.tsx";

/* Where each of the ten sits on a 12 × 8 grid: one large, three medium, six
   small, fitted together with no gaps. The first photo takes the largest
   place, so the order of a mood is also its emphasis. */
const PLACES = [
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

/* A mood, whole and on one screen: a board that is always ten places, filled
   in order. The empty ones are drawn by hand and ask for a photo; nothing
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
    // As wide as lets the whole board fit the window's height at 3:2.
    <ol className="mx-auto grid aspect-[3/2] w-full max-w-[calc((100dvh-15rem)*1.5)] grid-cols-12 grid-rows-8 gap-1 max-sm:aspect-auto max-sm:max-w-none max-sm:grid-cols-2 max-sm:grid-rows-none">
      {PLACES.map((place, index) => {
        const photo = photos[index];
        const position = cn(place, "max-sm:col-auto max-sm:row-auto max-sm:aspect-square", index === 0 && "max-sm:col-span-2 max-sm:aspect-[3/2]");
        if (photo === undefined) {
          return (
            <li key={`empty-${index}`} className={position}>
              <button type="button" onClick={onAdd} aria-label="Add a photo to this mood" className="group block h-full w-full outline-offset-2">
                <RoughBox
                  pen={{ seed: 90 + index, stroke: "var(--ink-disabled)", dashed: true }}
                  className="flex h-full w-full items-center justify-center text-ink-disabled transition-colors duration-100 group-hover:text-ink-secondary"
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
              "relative overflow-hidden bg-surface-sunken transition-opacity duration-100",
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
              className="block h-full w-full outline-offset-[-2px]"
            >
              {photo.status === "ready" && (
                <img
                  // The largest place is too big for a thumbnail to hold up.
                  src={`/media/${photo.id}/${index === 0 ? "display" : "thumb"}`}
                  alt=""
                  draggable={false}
                  style={active === photo.id && !viewing ? { viewTransitionName: "photo" } : undefined}
                  className="h-full w-full object-cover transition-[filter] duration-100 hover:brightness-[0.92]"
                />
              )}
            </Link>
          </li>
        );
      })}
    </ol>
  );
}

export { MOOD_LIMIT };
