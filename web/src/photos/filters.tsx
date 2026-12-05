import { Eye } from "lucide-react";
import { cn } from "@kujoforall/paper-ui/lib/utils";
import type { Photo } from "./api.ts";

/* Looks to try on a photo. A preview and nothing more: each is a CSS filter
   on the picture already on screen, so it costs nothing, changes at once, and
   leaves the stored photo exactly as it was. Nothing here is saved.

   A look is a set of adjustments, each given as how far it moves from "no
   change". That is what lets one slider turn any of them down smoothly. */

type Look = {
  id: string;
  name: string;
  /** 0 is untouched. */
  grayscale?: number;
  sepia?: number;
  /** 1 is untouched. */
  saturate?: number;
  contrast?: number;
  brightness?: number;
  /** Degrees; 0 is untouched. */
  hue?: number;
};

export const LOOKS: Look[] = [
  { id: "original", name: "Original" },
  { id: "vivid", name: "Vivid", saturate: 1.45, contrast: 1.08 },
  { id: "warm", name: "Warm", sepia: 0.28, saturate: 1.25, hue: -8, brightness: 1.02 },
  { id: "golden", name: "Golden", sepia: 0.42, saturate: 1.45, contrast: 1.06, brightness: 1.04 },
  { id: "cool", name: "Cool", hue: 12, saturate: 1.08, brightness: 1.03, contrast: 1.04 },
  { id: "dusk", name: "Dusk", hue: -18, saturate: 1.25, contrast: 1.12, brightness: 0.94 },
  { id: "faded", name: "Faded", contrast: 0.84, saturate: 0.78, brightness: 1.09 },
  { id: "mono", name: "Mono", grayscale: 1, contrast: 1.1 },
  { id: "noir", name: "Noir", grayscale: 1, contrast: 1.4, brightness: 0.9 },
];

/** The CSS for a look at a given strength, 0 to 1; "none" when it changes nothing. */
export function lookCss(id: string, strength = 1): string {
  const look = LOOKS.find((l) => l.id === id);
  if (look === undefined || id === "original" || strength <= 0) return "none";
  const from0 = (v: number | undefined) => (v ?? 0) * strength;
  const from1 = (v: number | undefined) => 1 + ((v ?? 1) - 1) * strength;
  return [
    `grayscale(${from0(look.grayscale).toFixed(3)})`,
    `sepia(${from0(look.sepia).toFixed(3)})`,
    `saturate(${from1(look.saturate).toFixed(3)})`,
    `contrast(${from1(look.contrast).toFixed(3)})`,
    `brightness(${from1(look.brightness).toFixed(3)})`,
    `hue-rotate(${from0(look.hue).toFixed(2)}deg)`,
  ].join(" ");
}

/* The looks, in the image view's side panel: each one is the photo itself,
   small, with the look on it, so choosing is by eye and not by name. */
export function LooksPanel({
  photo,
  look,
  strength,
  onLook,
  onStrength,
  onCompare,
}: {
  photo: Photo;
  look: string;
  strength: number;
  onLook: (id: string) => void;
  onStrength: (strength: number) => void;
  /** True while the original should be shown in place of the look. */
  onCompare: (comparing: boolean) => void;
}) {
  const changed = look !== "original";
  return (
    <div className="flex h-full w-full flex-col overflow-y-auto p-3 md:w-80">
      <ul role="radiogroup" aria-label="Looks" className="grid grid-cols-3 gap-1.5">
        {LOOKS.map(({ id, name }) => (
          <li key={id}>
            <button
              type="button"
              role="radio"
              aria-checked={look === id}
              onClick={() => onLook(id)}
              // Room between the highlight and the picture, so the selected look reads
              // as a tile with a picture on it and not as a picture with a border.
              className="block w-full rounded-[10px] px-2 pt-2 pb-1.5 text-center outline-offset-0 transition-colors duration-100 hover:bg-tint-hover aria-checked:bg-accent-tint"
            >
              <span className={cn("block aspect-square overflow-hidden rounded-[6px] shadow-xs", look === id && "shadow-[0_0_0_2px_var(--accent)]")}>
                <img src={`/media/${photo.id}/thumb`} alt="" draggable={false} className="h-full w-full object-cover" style={{ filter: lookCss(id) }} />
              </span>
              <span className={cn("mt-1.5 block truncate text-caption", look === id ? "font-medium text-accent-text" : "text-ink-secondary")}>{name}</span>
            </button>
          </li>
        ))}
      </ul>

      <label className={cn("mx-1 mt-5 block text-sm transition-colors duration-100", changed ? "text-ink-secondary" : "text-ink-disabled")}>
        <span className="flex items-baseline">
          <span className="flex-1">Strength</span>
          <span className="tabular-nums">{Math.round(strength * 100)}%</span>
        </span>
        <input
          type="range"
          min={0}
          max={100}
          value={Math.round(strength * 100)}
          disabled={!changed}
          onChange={(e) => onStrength(Number(e.target.value) / 100)}
          // Left and right step between photos everywhere in this view, the
          // slider included: it must not also move when they are pressed.
          // Up and down still adjust it from the keyboard.
          onKeyDown={(e) => (e.key === "ArrowLeft" || e.key === "ArrowRight") && e.preventDefault()}
          className="mt-2 block h-1 w-full accent-(--accent)"
        />
      </label>

      {/* Held, not toggled: the point is to flick between the two. */}
      <button
        type="button"
        disabled={!changed}
        onPointerDown={() => onCompare(true)}
        onPointerUp={() => onCompare(false)}
        onPointerLeave={() => onCompare(false)}
        onKeyDown={(e) => (e.key === " " || e.key === "Enter") && onCompare(true)}
        onKeyUp={() => onCompare(false)}
        className="mx-1 mt-4 inline-flex h-8 w-[calc(100%-0.5rem)] items-center justify-center gap-1.5 rounded-control bg-tint-hover px-3 text-sm font-medium text-ink transition-colors duration-100 select-none hover:bg-tint-active active:bg-tint-active disabled:text-ink-disabled"
      >
        <Eye className="size-4" />
        Hold for the original
      </button>

      <p className="mx-1 mt-4 text-caption text-ink-tertiary">A preview only. The photo itself is not changed and nothing is saved.</p>
    </div>
  );
}
