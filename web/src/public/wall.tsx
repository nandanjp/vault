import { Image } from "@kujoforall/paper-ui";
import { editorialRhythm, justify, type Line } from "@kujoforall/paper-ui/lib/justified";
import { cn } from "@kujoforall/paper-ui/lib/utils";
import { Link, useSearch } from "@tanstack/react-router";
import { useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { setActivePhoto, useActivePhoto } from "@/photos/active.ts";
import { monthCaption, type PublicPhoto } from "./api.ts";

/* The front page's wall: the public photographs as a magazine spread. Rows that
   fill the width exactly (the kit's justify), on an editorial rhythm, so every
   fourth row is a tall one of one or two photographs and the rows between
   alternate taller and shorter. When the month changes, a handwritten heading
   names it. A row rises into place the first time it comes into view, and each
   photograph sharpens out of its blur as it arrives (the kit's Image). Hovering
   one leans in a little; pressing it opens the photograph, which grows out of it.
   The page scrolls as any page does; under reduced motion nothing moves.

   It used to open as a pile of polaroids that scrolling laid out into a board,
   holding the page still for the length of that scroll; on a phone the held
   scroll fought the thumb (ADR-0015). */

const GAP = 10;

function Photo({ photo, width, height }: { photo: PublicPhoto; width: number; height: number }) {
  const caption = monthCaption(photo);
  const [src, setSrc] = useState(`/media/${photo.id}/medium`);
  // The photograph a large view was opened from is the one it grows out of and
  // shrinks back into.
  const active = useActivePhoto();
  const viewing = (useSearch({ strict: false }) as { photo?: string }).photo !== undefined;
  return (
    <Link
      to="/"
      search={{ photo: photo.id }}
      onClick={() => setActivePhoto(photo.id)}
      viewTransition
      aria-label={`Open the photograph${caption ? ` from ${caption}` : ""}`}
      className="group relative block shrink-0 overflow-hidden rounded-surface outline-offset-2"
      style={{ width, height }}
    >
      <Image
        src={src}
        placeholder={`/media/${photo.id}/thumb`}
        alt=""
        loading="lazy"
        // The mid-sized copy is made in the background and may not exist yet for a
        // photo added a moment ago; the full one always does.
        onError={() => setSrc(`/media/${photo.id}/display`)}
        className="h-full w-full"
        imgClassName="[@media(hover:hover)]:group-hover:scale-[1.04]"
        style={{ viewTransitionName: active === photo.id && !viewing ? "shared" : undefined }}
      />
    </Link>
  );
}

/* A row, or a month's heading: rises into place the first time it is seen. */
function Rise({ children, className, height }: { children: ReactNode; className?: string; height: number }) {
  const ref = useRef<HTMLLIElement>(null);
  const [seen, setSeen] = useState(false);
  useLayoutEffect(() => {
    const el = ref.current;
    if (el === null || seen) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setSeen(true);
          observer.disconnect();
        }
      },
      { rootMargin: "0px 0px -6% 0px" },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [seen]);
  return (
    <li
      ref={ref}
      data-seen={seen || undefined}
      style={{ height }}
      className={cn(
        "translate-y-4 opacity-0 transition-[opacity,translate] duration-(--duration-reveal) ease-out-notion data-seen:translate-y-0 data-seen:opacity-100",
        "motion-reduce:translate-y-0 motion-reduce:opacity-100 motion-reduce:transition-none",
        className,
      )}
    >
      {children}
    </li>
  );
}

export function Wall({ photos, header }: { photos: PublicPhoto[]; header: ReactNode }) {
  const board = useRef<HTMLOListElement>(null);
  const [width, setWidth] = useState(0);

  useLayoutEffect(() => {
    const el = board.current;
    if (el === null) return;
    const measure = () => setWidth(el.clientWidth);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const lines: Line<PublicPhoto>[] = useMemo(() => {
    // A new month, a new heading. Photographs with no date gather under "Undated",
    // so they are not read as the month before them; a wall with no dates at all
    // has no headings.
    const dated = photos.some((p) => p.takenMonth !== null);
    return justify(photos, width, {
      id: (p) => p.id,
      aspect: (p) => p.width / p.height,
      rowHeight: editorialRhythm(width),
      gap: GAP,
      group: dated ? (p) => ({ key: p.takenMonth ?? "undated", label: p.takenMonth === null ? "Undated" : monthCaption(p) }) : undefined,
      headingHeight: 56,
    });
  }, [photos, width]);

  return (
    <div>
      {header}
      <ol ref={board} aria-label="Photographs" className="mx-auto w-full max-w-wide pb-6">
        {lines.map((line) =>
          line.kind === "heading" ? (
            // A month in handwriting, like a date pencilled on the back of a print.
            <Rise key={`h:${line.key}`} height={line.height} className="flex items-end pb-2 font-hand text-2xl text-ink-secondary">
              <h2>{line.label}</h2>
            </Rise>
          ) : (
            <Rise key={line.key} height={line.height}>
              <div className="flex" style={{ gap: GAP } as CSSProperties}>
                {line.cells.map((cell) => (
                  <Photo key={cell.item.id} photo={cell.item} width={cell.width} height={line.height - GAP} />
                ))}
              </div>
            </Rise>
          ),
        )}
      </ol>
    </div>
  );
}
