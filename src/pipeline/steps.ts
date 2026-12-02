import exifReader from "exif-reader";
import { mkdir, rename, writeFile } from "node:fs/promises";
import sharp from "sharp";
import { db } from "../db/client.ts";
import { derivedDir, derivedPath, originalPath, type Derivative } from "../storage/store.ts";

// libvips keeps an operation cache sized for a busy image server. One
// owner's library is better served by giving the memory back.
sharp.cache(false);
// One thread per image. Measured on 24 MP JPEGs: the same speed as the
// default at two photos in parallel, for about 60 MB less at the peak.
sharp.concurrency(1);

type Photo = { id: string; sha256: string };

/** Written under a temporary name first, so a reader never sees half a file. */
async function writeDerived(sha256: string, kind: Derivative, data: Buffer): Promise<void> {
  await mkdir(derivedDir(sha256), { recursive: true });
  const final = derivedPath(sha256, kind);
  await writeFile(`${final}.part`, data);
  await rename(`${final}.part`, final);
}

// Metadata is dropped by default, so no derivative carries GPS or a serial
// number (ADR-0008). rotate() bakes the EXIF orientation into the pixels first.
const resized = (sha256: string, width: number, height: number) =>
  sharp(originalPath(sha256)).rotate().resize({ width, height, fit: "inside", withoutEnlargement: true });

/** Bound by height, so a grid row of thumbnails shares one height whatever their shape. */
async function thumbnail({ sha256 }: Photo): Promise<void> {
  await writeDerived(sha256, "thumb", await resized(sha256, 1200, 400).webp({ quality: 78 }).toBuffer());
}

/**
 * Between the two: for a column on the front page, where the thumbnail is too
 * small to stay sharp and the display copy is several times what is needed.
 * An extra, not a required step (see required.ts).
 */
async function medium({ sha256 }: Photo): Promise<void> {
  await writeDerived(sha256, "medium", await resized(sha256, 1280, 1280).webp({ quality: 80 }).toBuffer());
}

const DISPLAY_MAX_BYTES = 1_000_000;
// Measured: 24 MP of pure noise lands just under the ceiling at the first
// rung, so real photographs should never leave it. The rest is the guarantee.
const DISPLAY_QUALITIES = [82, 74, 66, 58, 50, 40];

async function display({ sha256 }: Photo): Promise<void> {
  for (const quality of DISPLAY_QUALITIES) {
    const data = await resized(sha256, 2048, 2048).webp({ quality }).toBuffer();
    if (data.byteLength <= DISPLAY_MAX_BYTES) return writeDerived(sha256, "display", data);
  }
  throw new Error(`display copy is over ${DISPLAY_MAX_BYTES} bytes at every quality`);
}

// EXIF dates have no zone. The parser reads them as UTC, so the UTC fields
// are the camera's wall clock.
const wallClock = (date: unknown): string | null =>
  date instanceof Date && !Number.isNaN(date.getTime()) ? date.toISOString().slice(0, 19) : null;

const text = (value: unknown): string | undefined =>
  typeof value === "string" && value.trim() !== "" ? value.trim() : undefined;
const number = (value: unknown): number | undefined =>
  typeof value === "number" && Number.isFinite(value) ? value : undefined;

async function exif({ id, sha256 }: Photo): Promise<void> {
  const meta = await sharp(originalPath(sha256)).metadata();
  // Orientations 5-8 are the rotated ones: what the viewer sees is the swap.
  const turned = (meta.orientation ?? 1) >= 5;
  const width = turned ? meta.height : meta.width;
  const height = turned ? meta.width : meta.height;

  let takenAt: string | null = null;
  let summary: Record<string, string | number> = {};
  if (meta.exif !== undefined) {
    // A damaged EXIF block must not fail a photo that decodes fine.
    try {
      const tags = exifReader(meta.exif);
      takenAt = wallClock(tags.Photo?.DateTimeOriginal) ?? wallClock(tags.Image?.DateTime);
      const fields = {
        make: text(tags.Image?.Make),
        model: text(tags.Image?.Model),
        lens: text(tags.Photo?.LensModel),
        fNumber: number(tags.Photo?.FNumber),
        exposureTime: number(tags.Photo?.ExposureTime),
        iso: number(tags.Photo?.ISOSpeedRatings),
        focalLength: number(tags.Photo?.FocalLength),
      };
      summary = Object.fromEntries(Object.entries(fields).filter(([, v]) => v !== undefined)) as typeof summary;
    } catch {
      summary = {};
    }
  }

  db()
    .prepare("UPDATE photos SET width = ?, height = ?, taken_at = ?, exif = ? WHERE id = ?")
    .run(width, height, takenAt, JSON.stringify(summary), id);
}

/**
 * Every step reads the original and overwrites its own output, so running one
 * twice is harmless. Adding an entry here is all a new step needs: at boot,
 * every photo gains a pending row for it (ADR-0006).
 */
export const STEPS: Record<string, (photo: Photo) => Promise<void>> = { exif, thumbnail, display, medium };
