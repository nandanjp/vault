import { useSyncExternalStore } from "react";

/* Which photo was last opened. Opening a photo grows it out of its tile, and
   closing shrinks it back: the browser pairs the two by a shared
   view-transition name, and only one element may carry that name at a time.
   This says which tile it is. */
let active: string | null = null;
const listeners = new Set<() => void>();

export function setActivePhoto(id: string): void {
  if (active === id) return;
  active = id;
  for (const listener of listeners) listener();
}

const subscribe = (listener: () => void): (() => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

export const useActivePhoto = (): string | null => useSyncExternalStore(subscribe, () => active);
