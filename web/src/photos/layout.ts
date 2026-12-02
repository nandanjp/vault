import type { Photo } from "./api.ts";
import { aspect, monthLabel } from "./format.ts";

export type Cell = { photo: Photo; width: number };
export type Line =
  | { kind: "month"; key: string; label: string; height: number }
  | { kind: "photos"; key: string; height: number; cells: Cell[] };

export const GAP = 4;
const MONTH_HEIGHT = 64;

// A panorama or a sliver would otherwise set the height of its whole row.
const clamped = (photo: Photo): number => Math.min(Math.max(aspect(photo), 0.5), 3);

/**
 * A contact sheet: photos in rows of one height, each row scaled so it fills
 * the width exactly, with a heading wherever the month changes — or, for an
 * album, no headings, because its order is the owner's and not the calendar's. Heights are
 * known before anything is drawn, which is what lets the list be virtualised
 * without measuring.
 */
export function layOut(photos: Photo[], width: number, targetHeight: number, byMonth = true): Line[] {
  const lines: Line[] = [];
  if (width <= 0) return lines;

  let month = "";
  let pending: Photo[] = [];
  let ratios = 0;

  const flush = (justify: boolean): void => {
    if (pending.length === 0) return;
    const room = width - GAP * (pending.length - 1);
    // The last row of a month keeps the target height and stays ragged;
    // stretching three photos across the page would blow them up.
    const height = justify ? room / ratios : Math.min(targetHeight, room / ratios);
    lines.push({
      kind: "photos",
      key: pending[0]!.id,
      height: Math.round(height) + GAP,
      cells: pending.map((photo) => ({ photo, width: height * clamped(photo) })),
    });
    pending = [];
    ratios = 0;
  };

  for (const photo of photos) {
    const photoMonth = photo.sortAt.slice(0, 7);
    if (byMonth && photoMonth !== month) {
      flush(false);
      month = photoMonth;
      lines.push({ kind: "month", key: month, label: monthLabel(month), height: MONTH_HEIGHT });
    }
    pending.push(photo);
    ratios += clamped(photo);
    if (ratios * targetHeight + GAP * (pending.length - 1) >= width) flush(true);
  }
  flush(false);
  return lines;
}
