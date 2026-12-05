import { Link, useSearch } from "@tanstack/react-router";
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { setActivePhoto, useActivePhoto } from "@/photos/active.ts";
import { RoughPaths } from "@kujoforall/paper-ui/sketch";
import { tagColorFor, type TagColor } from "@kujoforall/paper-ui";
import { monthCaption, type PublicPhoto } from "./api.ts";
import { CAPTION, layOutWall, type Place } from "./wall.ts";

// How far the page scrolls while the pile lays itself out, as a share of the
// window's height. The board is held still for exactly this long.
const TRAVEL = 0.7;

const ease = (t: number): number => t * t * (3 - 2 * t);

// A strip of tape on each polaroid and a dot beside each month, in one of the
// nine tag colours, chosen from the photo's id so it never changes.
const TAPE: Record<TagColor, string> = {
  gray: "bg-tag-gray-ink",
  brown: "bg-tag-brown-ink",
  orange: "bg-tag-orange-ink",
  yellow: "bg-tag-yellow-ink",
  green: "bg-tag-green-ink",
  blue: "bg-tag-blue-ink",
  purple: "bg-tag-purple-ink",
  pink: "bg-tag-pink-ink",
  red: "bg-tag-red-ink",
};

/* One photograph, which is a polaroid in the pile and a print on the board.
   It is a single element throughout: its position, turn and size are all one
   transform, mixed between the two arrangements by --t, which the scroll sets
   once per frame on the wall. The white frame and its tape are a layer behind
   the picture that fades as the print settles; the month under it on the
   board fades in over the same stretch. */
function Print({ place, moves }: { place: Place; moves: boolean }) {
  const { photo, w, h, shrink } = place;
  // Its own progress: the wall's, delayed, so the pile comes apart one print
  // at a time instead of all at once. A print that does not move is settled.
  const own = moves ? `clamp(0, (var(--t) - ${place.wait}) / ${(1 - 0.35).toFixed(2)}, 1)` : "1";
  const style = {
    "--own": own,
    width: w,
    height: h,
    zIndex: moves ? place.layer : undefined,
    transform: [
      `translate(calc(${place.x}px + (${place.pileX - w / 2 - place.x}px) * (1 - var(--own))), calc(${place.y}px + (${place.pileY - h / 2 - place.y}px) * (1 - var(--own))))`,
      `rotate(calc(${place.turn}deg * (1 - var(--own))))`,
      `scale(calc(1 - ${(1 - shrink).toFixed(4)} * (1 - var(--own))))`,
    ].join(" "),
  } as CSSProperties;

  // The frame is drawn at the print's shrunken size, so its border is sized
  // in the pile's pixels and divided back out.
  const edge = 11 / shrink;
  const caption = monthCaption(photo);
  const colour = TAPE[tagColorFor(photo.id)];
  const [src, setSrc] = useState(`/media/${photo.id}/medium`);
  // As in the library: the print a photograph was opened from is the one the
  // large view grows out of and shrinks back into.
  const active = useActivePhoto();
  const viewing = (useSearch({ strict: false }) as { photo?: string }).photo !== undefined;

  return (
    <li className="group absolute top-0 left-0 will-change-transform" style={style}>
      {moves && (
        <div
          aria-hidden
          className="absolute rounded-[3px] bg-[#fbfaf7] shadow-md"
          style={{ inset: `${-edge}px ${-edge}px ${-46 / shrink}px ${-edge}px`, opacity: "calc(1 - var(--own))" }}
        >
          {/* Tape across the top edge, half on the print and half off. */}
          <span
            className={`absolute left-1/2 opacity-55 ${colour}`}
            style={{ width: "34%", height: 20 / shrink, top: -9 / shrink, transform: `translateX(-50%) rotate(${(place.turn % 5) - 2}deg)` }}
          />
          <span
            className="absolute inset-x-0 bottom-0 flex items-center justify-center font-hand text-[#37352f]/75"
            style={{ height: 46 / shrink, fontSize: 21 / shrink }}
          >
            {caption}
          </span>
        </div>
      )}
      <Link
        to="/"
        search={{ photo: photo.id }}
        onClick={() => setActivePhoto(photo.id)}
        viewTransition
        aria-label={`Open the photograph${caption ? ` from ${caption}` : ""}`}
        className="relative block h-full w-full overflow-hidden rounded-[10px] bg-surface-sunken shadow-xs outline-offset-2 transition-[box-shadow,translate] duration-150 ease-out-notion group-hover:-translate-y-0.5 group-hover:shadow-md"
        style={{ borderRadius: `calc(3px + 7px * var(--own))` }}
      >
        <img
          src={src}
          alt=""
          loading={moves ? "eager" : "lazy"}
          decoding="async"
          // The mid-sized copy is made in the background and may not exist
          // yet for a photo added a moment ago; the full one always does.
          onError={() => setSrc(`/media/${photo.id}/display`)}
          // The thumbnail is small and quick; it holds the place.
          style={{
            backgroundImage: `url(/media/${photo.id}/thumb)`,
            backgroundSize: "cover",
            viewTransitionName: active === photo.id && !viewing ? "shared" : undefined,
          }}
          className="h-full w-full object-cover"
        />
      </Link>
      {caption !== "" && (
        <p
          className="absolute inset-x-0 top-full flex items-center gap-2 px-0.5 text-sm text-ink-secondary"
          style={{ height: CAPTION, opacity: "var(--own)" }}
        >
          <span className={`size-2 shrink-0 rounded-full ${colour}`} />
          <span className="truncate">{caption}</span>
        </p>
      )}
    </li>
  );
}

/* The front page's one idea: the photographs lie in a pile, and scrolling
   lays them out. The header and the board are held in place (sticky) for the
   length of that scroll, so the prints travel across a still page; after it
   the board scrolls like any other. */
export function Wall({ photos, header }: { photos: PublicPhoto[]; header: ReactNode }) {
  const wall = useRef<HTMLDivElement>(null);
  const board = useRef<HTMLOListElement>(null);
  const [size, setSize] = useState({ width: 0, viewport: 0, top: 0 });

  useLayoutEffect(() => {
    const el = board.current;
    if (el === null) return;
    const measure = () => setSize({ width: el.clientWidth, viewport: window.innerHeight, top: el.offsetTop });
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    window.addEventListener("resize", measure);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, []);

  // The table the pile lies on: what is left of the window under the header.
  const tableHeight = Math.max(360, size.viewport - size.top - 32);
  const pileCentreY = tableHeight * 0.46;
  const { places, height } = useMemo(() => layOutWall(photos, size.width, pileCentreY, size.viewport), [photos, size.width, size.viewport, pileCentreY]);

  const still = useMemo(() => window.matchMedia("(prefers-reduced-motion: reduce)").matches, []);
  const travel = still ? 0 : Math.round(size.viewport * TRAVEL);

  useEffect(() => {
    const el = wall.current;
    if (el === null) return;
    if (travel === 0) return void el.style.setProperty("--t", "1");
    let frame = 0;
    const update = () => {
      frame = 0;
      // How far into its own travel the wall has been scrolled.
      const scrolled = -el.getBoundingClientRect().top;
      el.style.setProperty("--t", ease(Math.min(1, Math.max(0, scrolled / travel))).toFixed(4));
    };
    const onScroll = () => {
      if (frame === 0) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      cancelAnimationFrame(frame);
    };
  }, [travel]);

  // Sticky holds an element for as long as its parent is taller than it is.
  // The parent is made taller by exactly the travel. It is never shorter than
  // the window, or a short board would leave too little page to scroll and
  // the prints would stop short of their places.
  const held = Math.max(size.top + height + 64, size.viewport);

  return (
    <div ref={wall} style={{ height: held + travel, "--t": still ? 1 : 0 } as CSSProperties}>
      <div className="sticky top-0" style={{ height: held }}>
        {header}
        <ol ref={board} className="relative mx-auto w-full max-w-[1500px]" style={{ height }}>
          {!still && (
            <li
              aria-hidden
              // The table: a wash of the tag colours behind the pile, which
              // clears as the prints leave it.
              className="pointer-events-none absolute inset-x-0 top-0 rounded-[28px] bg-[linear-gradient(115deg,var(--tag-blue-bg),var(--tag-purple-bg)_34%,var(--tag-pink-bg)_62%,var(--tag-yellow-bg))]"
              style={{ height: tableHeight, opacity: "calc(1 - var(--t) * 1.4)" }}
            >
              <p className="absolute inset-x-0 bottom-9 flex items-center justify-center gap-3 font-hand text-2xl text-ink-secondary">
                Scroll, and they find their places
                <svg viewBox="0 0 40 48" className="h-9 w-8 overflow-visible text-tag-pink-ink">
                  <RoughPaths shape={{ kind: "path", d: "M20 4 C 14 18, 26 24, 20 42" }} pen={{ seed: 3, strokeWidth: 2 }} />
                  <RoughPaths shape={{ kind: "path", d: "M11 33 L 20 43 L 29 33" }} pen={{ seed: 4, strokeWidth: 2 }} />
                </svg>
              </p>
            </li>
          )}
          {places.map((place) => (
            // Only the prints near the top of the board are ever in the pile.
            // The rest are below the fold the whole time and never move.
            <Print key={place.photo.id} place={place} moves={!still && place.y < size.viewport * 1.1} />
          ))}
        </ol>
      </div>
    </div>
  );
}
