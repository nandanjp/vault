import { useLayoutEffect, useMemo, useRef, useState } from "react";
import type { Photo } from "@/photos/api.ts";
import { GAP, layOut, rowHeightFor } from "@/photos/layout.ts";
import { Tile } from "@/photos/tile.tsx";
import { cn } from "@kujoforall/paper-ui/lib/utils";

const DRAG_TYPE = "application/x-vault-photo";

/* An album's photos in the owner's order, in the same justified rows as the
   library. Dragging a photo onto another drops it before or after, whichever
   side of the middle the pointer is on. Not virtualised: an album is hundreds
   of photos at most, and every one has to be a drop target. */
export function AlbumGrid({ photos, onReorder }: { photos: Photo[]; onReorder: (photoIds: string[]) => void }) {
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  useLayoutEffect(() => {
    const el = box.current;
    if (el === null) return;
    const measure = () => setWidth(el.clientWidth);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const lines = useMemo(() => layOut(photos, width, Math.round(Math.min(440, rowHeightFor(width) * 1.45)), false), [photos, width]);
  const [dragging, setDragging] = useState<string | null>(null);
  const [target, setTarget] = useState<{ id: string; after: boolean } | null>(null);

  const drop = () => {
    if (dragging !== null && target !== null && target.id !== dragging) {
      const ids = photos.map((p) => p.id).filter((id) => id !== dragging);
      ids.splice(ids.indexOf(target.id) + (target.after ? 1 : 0), 0, dragging);
      onReorder(ids);
    }
    setDragging(null);
    setTarget(null);
  };

  return (
    <div ref={box}>
      {lines.map((line) =>
        line.kind !== "photos" ? null : (
          <div key={line.key} className="flex" style={{ gap: GAP, height: line.height }}>
            {line.cells.map(({ photo, width: w }) => (
              <div
                key={photo.id}
                draggable
                onDragStart={(event) => {
                  event.dataTransfer.setData(DRAG_TYPE, photo.id);
                  event.dataTransfer.effectAllowed = "move";
                  setDragging(photo.id);
                }}
                onDragOver={(event) => {
                  if (dragging === null) return;
                  event.preventDefault();
                  const rect = event.currentTarget.getBoundingClientRect();
                  const after = event.clientX > rect.left + rect.width / 2;
                  if (target?.id !== photo.id || target.after !== after) setTarget({ id: photo.id, after });
                }}
                onDrop={(event) => {
                  event.preventDefault();
                  drop();
                }}
                onDragEnd={() => {
                  setDragging(null);
                  setTarget(null);
                }}
                className={cn("relative shrink-0 transition-opacity duration-(--duration-fast)", dragging === photo.id && "opacity-40")}
              >
                <Tile photo={photo} width={w} height={line.height - GAP} />
                {/* Where the photo will land: a bar in the gap on that side. */}
                {target?.id === photo.id && dragging !== photo.id && (
                  <span
                    aria-hidden
                    className={cn("pointer-events-none absolute inset-y-0 w-1 rounded-full bg-accent", target.after ? "-right-2" : "-left-2")}
                  />
                )}
              </div>
            ))}
          </div>
        ),
      )}
    </div>
  );
}
