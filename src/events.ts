import { EventEmitter } from "node:events";

export type PhotoStatus = "processing" | "ready" | "failed";
export type PhotoEvent = { id: string; status: PhotoStatus };

const bus = new EventEmitter();
// One listener per open event stream; a handful of tabs is not a leak.
bus.setMaxListeners(0);

export const publishPhoto = (event: PhotoEvent): void => void bus.emit("photo", event);

export function onPhoto(listener: (event: PhotoEvent) => void): () => void {
  bus.on("photo", listener);
  return () => bus.off("photo", listener);
}

/** Open event streams hold connections the listener would otherwise wait on at shutdown. */
export const closeStreams = (): void => void bus.emit("close");

export function onClose(listener: () => void): () => void {
  bus.once("close", listener);
  return () => bus.off("close", listener);
}
