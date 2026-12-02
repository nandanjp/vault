/**
 * The hard ceiling from ADR-0007: room for a 26 MB successor camera, and no
 * more. Imported by the browser too, so this file must import nothing.
 */
export const MAX_UPLOAD_BYTES = 32 * 1024 * 1024;
