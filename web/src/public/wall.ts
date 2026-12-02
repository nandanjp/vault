import type { PublicPhoto } from "./api.ts";

/* Two arrangements of the same photographs, and every number needed to move
   from one to the other.

   The board is where a photo ends up: Pinterest columns, each photo at its
   own shape, dealt out across the columns in order like cards. That reads
   left to right, and a last row that is not full starts at the left.
   (Putting each photo in the shortest column packs tighter, but drops the
   last photo wherever there is room, which is usually on the right.)

   The pile is where it starts: tossed on a table, turned a little, smaller,
   overlapping its neighbours. Nothing here is random. A photo's place in the
   pile comes from its position in the list, so the pile is the same pile on
   every visit and every resize. */

export const GAP = 22;
/** Room under each photo on the board for its month. */
export const CAPTION = 30;

export type Place = {
  photo: PublicPhoto;
  /** On the board: top-left corner and size. */
  x: number;
  y: number;
  w: number;
  h: number;
  /** In the pile: where its centre lies, how far it is turned, how much smaller. */
  pileX: number;
  pileY: number;
  turn: number;
  shrink: number;
  /** How long it waits before leaving the pile, as a share of the whole move. */
  wait: number;
  /** Stacking in the pile: the newest photograph lies on top. */
  layer: number;
};

export function columnsFor(width: number): number {
  return Math.max(2, Math.min(5, Math.floor(width / 300)));
}

// The golden angle: successive points never line up, so a spiral of them
// fills a disc evenly — an even scatter with no dice.
const GOLDEN = 2.39996;

export function layOutWall(photos: PublicPhoto[], width: number, pileCentreY: number, viewport: number): { places: Place[]; height: number } {
  if (width <= 0) return { places: [], height: 0 };
  const columns = columnsFor(width);
  const columnWidth = (width - GAP * (columns - 1)) / columns;
  const heights = Array.from({ length: columns }, () => 0);
  // A wall with fewer photographs than columns would hang them all on the
  // left. The columns that are used are centred instead.
  const used = Math.min(columns, photos.length);
  const inset = (width - (used * columnWidth + GAP * (used - 1))) / 2;

  // The pile is a low ellipse, wider than tall, like prints fanned on a desk.
  const reachX = Math.min(width * 0.3, 380);
  const reachY = Math.min(viewport * 0.14, 130);
  const longEdge = Math.max(150, Math.min(width * 0.26, 250));
  // Past this many, more prints only bury the ones beneath.
  const inPile = Math.min(photos.length, 16);

  const places = photos.map((photo, index): Place => {
    const column = index % columns;
    const h = columnWidth * (photo.height / photo.width);
    const x = inset + column * (columnWidth + GAP);
    const y = heights[column]!;
    heights[column] = y + h + CAPTION + GAP;

    const slot = index % inPile;
    const angle = slot * GOLDEN;
    const distance = Math.sqrt((slot + 0.5) / inPile);
    return {
      photo,
      x,
      y,
      w: columnWidth,
      h,
      pileX: width / 2 + Math.cos(angle) * reachX * distance,
      pileY: pileCentreY + Math.sin(angle) * reachY * distance,
      // Between -13 and 13 degrees, spread by a stride that never repeats early.
      turn: ((index * 47) % 27) - 13,
      shrink: longEdge / Math.max(columnWidth, h),
      wait: (index % 10) * 0.035,
      layer: photos.length - index,
    };
  });

  return { places, height: Math.max(...heights) - GAP };
}
