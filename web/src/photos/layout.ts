import type { Photo } from "./api.ts";
import { aspect, monthLabel } from "./format.ts";

export type Cell = { photo: Photo; width: number };
export type Line =
  | { kind: "month"; key: string; label: string; height: number }
  | { kind: "photos"; key: string; height: number; cells: Cell[] };

// Room between photographs, so each reads as its own print.
export const GAP = 12;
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
/**
 * How tall a row aims to be, from the room there is. A fixed height puts five
 * photos across a laptop and five across a phone; this keeps it to about one
 * and a half on a phone, three on a tablet and four on a wide screen.
 */
export const rowHeightFor = (width: number): number => Math.round(Math.min(300, Math.max(170, width / 4.6)));

/** One height for every row, or a rhythm: a height chosen by the row's number. */
export type RowHeight = number | ((row: number) => number);

/**
 * A magazine's rhythm instead of a contact sheet's: every fourth row is a tall
 * one holding one or two photos, and the rows between alternate a little
 * taller and a little shorter than usual. For pages that are a selection,
 * not an archive.
 */
export const editorialRhythm =
  (width: number): ((row: number) => number) =>
  (row) => {
    const base = rowHeightFor(width);
    if (row % 4 === 0) return Math.round(Math.min(560, Math.max(base * 1.5, width * 0.4)));
    return Math.round(base * (row % 2 === 1 ? 1.2 : 0.95));
  };

export function layOut(photos: Photo[], width: number, rowHeight: RowHeight, byMonth = true): Line[] {
  const lines: Line[] = [];
  if (width <= 0) return lines;

  let month = "";
  let pending: Photo[] = [];
  let ratios = 0;
  let row = 0;
  const target = (): number => (typeof rowHeight === "number" ? rowHeight : rowHeight(row));

  const flush = (justify: boolean): void => {
    if (pending.length === 0) return;
    const room = width - GAP * (pending.length - 1);
    // The last row of a month keeps the target height and stays ragged;
    // stretching three photos across the page would blow them up.
    const height = justify ? room / ratios : Math.min(target(), room / ratios);
    lines.push({
      kind: "photos",
      key: pending[0]!.id,
      height: Math.round(height) + GAP,
      cells: pending.map((photo) => ({ photo, width: height * clamped(photo) })),
    });
    pending = [];
    ratios = 0;
    row += 1;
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
    if (ratios * target() + GAP * (pending.length - 1) >= width) flush(true);
  }
  flush(false);
  return lines;
}
