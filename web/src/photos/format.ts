import type { Photo } from "./api.ts";
import { formatBytes } from "@kujoforall/paper-ui/lib/number";

// "2026-10-04T17:23:45" is the camera's wall clock. Built from its parts so
// the viewer's time zone cannot move it to another hour or another day.
function wallClock(value: string): Date {
  const [y, mo, d, h, mi, s] = value.split(/\D/).map(Number) as [number, number, number, number, number, number];
  return new Date(y, mo - 1, d, h, mi, s);
}

const MONTH = new Intl.DateTimeFormat(undefined, { month: "long", year: "numeric" });
const MOMENT = new Intl.DateTimeFormat(undefined, { day: "numeric", month: "long", year: "numeric", hour: "numeric", minute: "2-digit" });

/** "2026-10" → "October 2026". */
export const monthLabel = (month: string): string => MONTH.format(wallClock(`${month}-01T00:00:00`));

export const takenLabel = (photo: Photo): string | null => (photo.takenAt === null ? null : MOMENT.format(wallClock(photo.takenAt)));
export const uploadedLabel = (photo: Photo): string => MOMENT.format(new Date(photo.uploadedAt));

const trim = (n: number): string => String(Math.round(n * 10) / 10);

export type Setting = { kind: "focal" | "aperture" | "shutter" | "iso"; text: string };

/** The four numbers a photographer reads first, as a camera shows them. */
export function exposure(photo: Photo): Setting[] {
  const exif = photo.exif ?? {};
  const out: Setting[] = [];
  if (typeof exif.focalLength === "number") out.push({ kind: "focal", text: `${trim(exif.focalLength)} mm` });
  if (typeof exif.fNumber === "number") out.push({ kind: "aperture", text: `ƒ/${trim(exif.fNumber)}` });
  if (typeof exif.exposureTime === "number" && exif.exposureTime > 0) {
    const t = exif.exposureTime;
    out.push({ kind: "shutter", text: t >= 1 ? `${trim(t)} s` : `1/${Math.round(1 / t)} s` });
  }
  if (typeof exif.iso === "number") out.push({ kind: "iso", text: `ISO ${exif.iso}` });
  return out;
}

export function camera(photo: Photo): string | null {
  const exif = photo.exif ?? {};
  const model = typeof exif.model === "string" ? exif.model : null;
  const make = typeof exif.make === "string" ? exif.make : null;
  if (model === null) return make;
  // Most cameras repeat the maker's name in the model.
  return make !== null && !model.toLowerCase().includes(make.toLowerCase()) ? `${make} ${model}` : model;
}

export const lens = (photo: Photo): string | null => (typeof photo.exif?.lens === "string" ? photo.exif.lens : null);

export function dimensions(photo: Photo): string | null {
  if (photo.width === null || photo.height === null) return null;
  return `${photo.width} × ${photo.height} (${trim((photo.width * photo.height) / 1_000_000)} MP)`;
}

export const fileSize = (photo: Photo): string => formatBytes(photo.bytes);

/** Width over height as shown, with a sane stand-in before the photo has been measured. */
export const aspect = (photo: Photo): number =>
  photo.width !== null && photo.height !== null && photo.height > 0 ? photo.width / photo.height : 3 / 2;
