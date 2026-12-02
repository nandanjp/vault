/*
 * The steps a photo needs before it can be shown at all. Any other step is an
 * extra: a photo is listed, public and "ready" without it, and whatever uses
 * its output has to cope with it not being there yet.
 *
 * The distinction is what makes adding a step safe. A new required step would
 * hide the whole library while it was backfilled; a new extra is filled in
 * behind a library that carries on as it was.
 */
const REQUIRED = ["exif", "thumbnail", "display"];

/** SQL to narrow a `photo_steps s` subquery to the steps that gate a photo. */
export const REQUIRED_ONLY = `s.step IN (${REQUIRED.map((step) => `'${step}'`).join(", ")})`;
