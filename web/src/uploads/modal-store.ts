import { useSyncExternalStore } from "react";

/* Whether the upload dialog is open, and the files chosen in it that have not
   been sent yet. Outside React, because the things that open it are scattered:
   the button in the top bar, a drop anywhere on the window, the tray. */
type State = { open: boolean; staged: File[] };

let state: State = { open: false, staged: [] };
const listeners = new Set<() => void>();

function set(next: Partial<State>): void {
  state = { ...state, ...next };
  for (const listener of listeners) listener();
}

// The same photo chosen twice is one photo. Name, size and date together are
// as good as a hash here and cost nothing.
const same = (a: File, b: File): boolean => a.name === b.name && a.size === b.size && a.lastModified === b.lastModified;

/** Opens the dialog; with files, opens it on them. */
export const openUpload = (files: File[] = []): void => stage(files, true);

export function stage(files: File[], open = state.open): void {
  const fresh = files.filter((file, i) => !state.staged.some((s) => same(s, file)) && files.findIndex((f) => same(f, file)) === i);
  set({ open, staged: [...state.staged, ...fresh] });
}

export const unstage = (file: File): void => set({ staged: state.staged.filter((s) => s !== file) });
export const clearStaged = (): void => set({ staged: [] });
export const closeUpload = (): void => set({ open: false });

const subscribe = (listener: () => void): (() => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

export const useUploadDialog = (): State => useSyncExternalStore(subscribe, () => state);
