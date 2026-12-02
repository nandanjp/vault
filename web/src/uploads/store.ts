import { useSyncExternalStore } from "react";
import { MAX_UPLOAD_BYTES } from "../../../src/uploads/limits.ts";
import { api } from "@/lib/api.ts";

/* The upload queue (ADR-0007). It lives outside React and outside the query
   cache: uploads must survive navigation, and fetch cannot report progress.

   A file moves through:  waiting → hashing → hashed → queued → uploading →
   processing → ready.  It can leave that path as `duplicate` (the server
   already holds it), `rejected` (it will never be accepted) or `failed`
   (worth trying again). `retrying` is the pause before an automatic second
   attempt: its own state, so that nothing else in the queue mistakes the
   file for one that has not been started. */

export type UploadState =
  | "waiting"
  | "hashing"
  | "hashed"
  | "queued"
  | "uploading"
  | "retrying"
  | "processing"
  | "ready"
  | "duplicate"
  | "rejected"
  | "failed";

export type Upload = {
  key: number;
  name: string;
  size: number;
  state: UploadState;
  /** 0 to 1, while uploading. */
  progress: number;
  photoId?: string;
  message?: string;
};

type Item = Upload & { file: File; sha?: string; attempts: number };

// A guess at what a home uplink and the tunnel handle well; a constant to tune.
const PARALLEL_UPLOADS = 3;
const MAX_ATTEMPTS = 3;

const items: Item[] = [];
let nextKey = 1;
let snapshot: Upload[] = [];
const listeners = new Set<() => void>();

// Progress events arrive many times a second per upload; one render per frame is plenty.
let scheduled = false;
function changed(): void {
  if (scheduled) return;
  scheduled = true;
  requestAnimationFrame(() => {
    scheduled = false;
    snapshot = items.map(({ key, name, size, state, progress, photoId, message }) => ({
      key, name, size, state, progress, photoId, message,
    }));
    for (const listener of listeners) listener();
  });
}

const set = (item: Item, patch: Partial<Item>): void => {
  Object.assign(item, patch);
  changed();
};

const ACTIVE: UploadState[] = ["waiting", "hashing", "hashed", "queued", "uploading", "retrying"];
export const isActive = (state: UploadState): boolean => ACTIVE.includes(state);

// Binary megabytes, to agree with the limit as it is stated to the owner.
const megabytes = (bytes: number): string => `${(bytes / (1024 * 1024)).toFixed(1)} MB`;

const sentence = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1);

export function addFiles(files: File[]): void {
  if (files.length === 0) return;
  for (const file of files) {
    const item: Item = { key: nextKey++, file, name: file.name, size: file.size, state: "waiting", progress: 0, attempts: 0 };
    // The browser's own idea of the type is enough to turn away a PNG early;
    // the server checks the bytes.
    const refused = refusal(file);
    if (refused !== undefined) Object.assign(item, { state: "rejected", message: refused });
    items.push(item);
  }
  changed();
  watchProcessing();
  void hashNext();
}

// ── Hashing: one file at a time, because each is read whole into memory. ──

let hashing = false;
async function hashNext(): Promise<void> {
  if (hashing) return;
  const item = items.find((i) => i.state === "waiting");
  if (item === undefined) return;
  hashing = true;
  set(item, { state: "hashing" });
  try {
    const digest = await crypto.subtle.digest("SHA-256", await item.file.arrayBuffer());
    const sha = [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
    if (items.some((other) => other !== item && other.sha === sha && other.state !== "rejected")) {
      set(item, { sha, state: "duplicate", message: "Same as another file in this batch" });
    } else {
      set(item, { sha, state: "hashed" });
      scheduleCheck();
    }
  } catch {
    set(item, { state: "failed", message: "Could not read the file" });
  }
  hashing = false;
  void hashNext();
}

// ── Pre-flight: ask which hashes the server lacks, a batch at a time. ──

let checkTimer: ReturnType<typeof setTimeout> | undefined;
function scheduleCheck(): void {
  checkTimer ??= setTimeout(() => {
    checkTimer = undefined;
    void check();
  }, 50);
}

async function serverLacks(hashes: string[]): Promise<Set<string>> {
  const res = await api.uploads.check.$post({ json: { hashes } });
  if (!res.ok) throw new Error(`check answered ${res.status}`);
  return new Set((await res.json()).missing);
}

async function check(): Promise<void> {
  const batch = items.filter((i) => i.state === "hashed");
  if (batch.length === 0) return;
  // Claimed before the request, so a second check cannot pick them up again.
  for (const item of batch) item.state = "queued";
  try {
    const missing = await serverLacks(batch.map((i) => i.sha!));
    for (const item of batch) {
      if (!missing.has(item.sha!)) set(item, { state: "duplicate", message: "Already in the library" });
    }
  } catch {
    // The check is an optimisation. Without it the uploads still go, and the
    // server answers for any it already holds.
  }
  changed();
  pump();
}

// ── Uploading: a small pool, with progress, retried on failures worth retrying. ──

let uploading = 0;
function pump(): void {
  while (uploading < PARALLEL_UPLOADS) {
    const item = items.find((i) => i.state === "queued");
    if (item === undefined) return;
    uploading += 1;
    void upload(item).finally(() => {
      uploading -= 1;
      pump();
    });
  }
}

type Outcome = { status: number; body: { id?: string; duplicate?: boolean; error?: string } };

function send(item: Item): Promise<Outcome> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", `/api/uploads/${item.sha}?filename=${encodeURIComponent(item.name)}`);
    xhr.responseType = "json";
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) set(item, { progress: e.loaded / e.total });
    };
    xhr.onload = () => resolve({ status: xhr.status, body: xhr.response ?? {} });
    xhr.onerror = xhr.ontimeout = xhr.onabort = () => reject(new Error("network"));
    xhr.send(item.file);
  });
}

const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

async function upload(item: Item): Promise<void> {
  set(item, { state: "uploading", progress: 0, message: undefined });
  item.attempts += 1;

  let outcome: Outcome | undefined;
  try {
    outcome = await send(item);
  } catch {
    // A dropped connection says nothing about whether the server kept the
    // file — the response may be what was lost. Ask before sending it again.
    try {
      if (!(await serverLacks([item.sha!])).has(item.sha!)) {
        return set(item, { state: "duplicate", progress: 1, message: "Already in the library" });
      }
    } catch {
      // Still offline; fall through to the retry.
    }
  }

  if (outcome !== undefined && outcome.status < 300 && outcome.body.id !== undefined) {
    const photoId = outcome.body.id;
    if (outcome.body.duplicate === true) return set(item, { state: "duplicate", progress: 1, photoId, message: "Already in the library" });
    set(item, { state: "processing", progress: 1, photoId });
    // The event may have beaten the response here.
    return applyStatus(photoId, earlyStatus.get(photoId));
  }

  if (outcome?.status === 401) return set(item, { state: "failed", message: "Signed out. Sign in again and retry." });
  // The server looked at the file and will say the same thing next time.
  if (outcome !== undefined && [400, 413, 415, 422].includes(outcome.status)) {
    return set(item, { state: "rejected", message: sentence(outcome.body.error ?? `refused (${outcome.status})`) });
  }

  if (item.attempts < MAX_ATTEMPTS) {
    set(item, { state: "retrying", message: `Connection lost. Attempt ${item.attempts + 1} of ${MAX_ATTEMPTS} shortly.`, progress: 0 });
    await sleep(1500 * item.attempts);
    // Past hashing already, so straight back into the queue.
    return set(item, { state: "queued", message: undefined });
  }
  set(item, { state: "failed", message: outcome === undefined ? "Connection lost" : `Server error (${outcome.status})` });
}

// ── Processing: one event stream says when each photo is ready. ──

type Status = "processing" | "ready" | "failed";
const earlyStatus = new Map<string, Status>();

function applyStatus(photoId: string, status: Status | undefined): void {
  if (status === undefined || status === "processing") return;
  const item = items.find((i) => i.photoId === photoId);
  if (item === undefined) return void earlyStatus.set(photoId, status);
  earlyStatus.delete(photoId);
  if (item.state !== "processing") return;
  set(item, status === "ready" ? { state: "ready" } : { state: "failed", message: "Uploaded, but processing failed" });
  for (const listener of settledListeners) listener();
}

const settledListeners = new Set<() => void>();

/** Called when an uploaded photo finishes processing, so the library can show it. */
export function onPhotoSettled(listener: () => void): () => void {
  settledListeners.add(listener);
  return () => settledListeners.delete(listener);
}

let stream: EventSource | undefined;
function watchProcessing(): void {
  if (stream !== undefined) return;
  stream = new EventSource("/api/events");
  stream.addEventListener("photo", (event) => {
    const { id, status } = JSON.parse((event as MessageEvent<string>).data) as { id: string; status: Status };
    applyStatus(id, status);
  });
  // Also fires after a reconnect, when events have been missed: ask for
  // whatever is still shown as processing (ADR-0006).
  stream.addEventListener("open", () => {
    for (const item of items) {
      if (item.state !== "processing" || item.photoId === undefined) continue;
      void api.photos[":id"]
        .$get({ param: { id: item.photoId } })
        .then(async (res) => (res.ok ? applyStatus(item.photoId!, (await res.json()).status) : undefined))
        .catch(() => undefined);
    }
  });
}

// ── What the interface may do. ──

export function retry(key: number): void {
  const item = items.find((i) => i.key === key);
  if (item === undefined || item.state !== "failed") return;
  item.attempts = 0;
  if (item.photoId !== undefined) {
    // Uploaded fine; it is the processing that needs another go.
    set(item, { state: "processing", message: undefined });
    void api.photos[":id"].retry.$post({ param: { id: item.photoId } });
  } else if (item.sha !== undefined) {
    set(item, { state: "hashed", message: undefined });
    scheduleCheck();
  } else {
    set(item, { state: "waiting", message: undefined });
    void hashNext();
  }
}

/** Drops everything that has reached an end; work in flight stays. */
export function clearSettled(): void {
  for (let i = items.length - 1; i >= 0; i--) {
    if (!isActive(items[i]!.state) && items[i]!.state !== "processing") items.splice(i, 1);
  }
  changed();
}

const subscribe = (listener: () => void): (() => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

export const useUploads = (): Upload[] => useSyncExternalStore(subscribe, () => snapshot);

/** The file behind a row, for drawing its preview. Gone once the row is cleared. */
export const fileOf = (key: number): File | undefined => items.find((i) => i.key === key)?.file;

/** The same checks the queue makes on arrival, for saying so before anything is sent. */
export function refusal(file: File): string | undefined {
  if (file.type !== "image/jpeg") return "Not a JPEG";
  if (file.size > MAX_UPLOAD_BYTES) return `${megabytes(file.size)} is over the 32 MB limit`;
  return undefined;
}

// Leaving mid-batch abandons whatever has not been sent.
window.addEventListener("beforeunload", (event) => {
  if (items.some((i) => isActive(i.state))) event.preventDefault();
});
