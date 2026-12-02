import { useQuery } from "@tanstack/react-query";
import { FolderPlus, Globe, Heart, Trash2, X } from "lucide-react";
import { useEffect, useState } from "react";
import { MOOD_LIMIT } from "../../../src/collections/limits.ts";
import { albumsQuery, moodsQuery, useAddToCollection, type Collection } from "@/collections/api.ts";
import { Button } from "@/ui/button.tsx";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/ui/dialog.tsx";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuTrigger } from "@/ui/dropdown-menu.tsx";
import { useBulk } from "./api.ts";

export type Selection = { ids: Set<string>; toggle: (id: string, range: boolean) => void };

/** Which photos are picked, and picking a run of them with Shift. `order` is every id on the page, in order. */
export function useSelection(order: string[]): { selection: Selection | null; start: () => void; stop: () => void } {
  const [ids, setIds] = useState<Set<string> | null>(null);
  const [anchor, setAnchor] = useState<string | null>(null);

  const stop = () => {
    setIds(null);
    setAnchor(null);
  };
  useEffect(() => {
    if (ids === null) return;
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && stop();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [ids === null]);

  const toggle = (id: string, range: boolean) => {
    setIds((prev) => {
      const next = new Set(prev);
      const from = anchor === null ? -1 : order.indexOf(anchor);
      const to = order.indexOf(id);
      if (range && from !== -1 && to !== -1) {
        // Everything between the last photo pressed and this one joins it.
        for (const between of order.slice(Math.min(from, to), Math.max(from, to) + 1)) next.add(between);
      } else if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
    setAnchor(id);
  };

  return { selection: ids === null ? null : { ids, toggle }, start: () => setIds(new Set()), stop };
}

/* What can be done to the photos picked, in a bar that rises from the bottom
   of the window while any are. */
export function SelectionBar({ selection, onDone }: { selection: Selection; onDone: () => void }) {
  const ids = [...selection.ids];
  const n = ids.length;
  const { patch, remove } = useBulk();
  const add = useAddToCollection();
  const albums = useQuery(albumsQuery);
  const moods = useQuery(moodsQuery);
  const [confirming, setConfirming] = useState(false);
  const busy = patch.isPending || remove.isPending || add.isPending;
  const photos = `${n} photo${n === 1 ? "" : "s"}`;

  const item = (collection: Collection) => {
    const room = collection.kind === "mood" ? MOOD_LIMIT - collection.count : Infinity;
    return (
      <DropdownMenuItem key={collection.id} disabled={n > room} onSelect={() => add.mutate({ id: collection.id, photoIds: ids }, { onSuccess: onDone })}>
        <span className="min-w-0 flex-1 truncate">{collection.title}</span>
        {collection.kind === "mood" && <span className="text-caption text-ink-tertiary tabular-nums">{n > room ? `Room for ${room}` : `${collection.count} of ${MOOD_LIMIT}`}</span>}
      </DropdownMenuItem>
    );
  };

  return (
    <>
      <div
        role="toolbar"
        aria-label="Selected photos"
        // Centred over the page, not the window, so it clears the sidebar.
        className="fixed bottom-5 left-[calc(50%+var(--sidebar-w,0px)/2)] z-40 flex max-w-[calc(100vw-2rem)] -translate-x-1/2 animate-slide-in items-center gap-1 rounded-overlay bg-surface-overlay py-1.5 pr-1.5 pl-4 shadow-popover"
      >
        <span className="mr-2 text-sm font-medium whitespace-nowrap text-ink tabular-nums" aria-live="polite">
          {n === 0 ? "Pick some photos" : `${photos} selected`}
        </span>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="sm" disabled={n === 0 || busy}>
              <FolderPlus />
              Add to
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent side="top" align="center" className="max-h-80 w-60 overflow-y-auto">
            {albums.data?.length === 0 && moods.data?.length === 0 && <p className="px-2 py-1.5 text-sm text-ink-tertiary">No albums or moods yet.</p>}
            {albums.data !== undefined && albums.data.length > 0 && <DropdownMenuLabel>Albums</DropdownMenuLabel>}
            {albums.data?.map(item)}
            {moods.data !== undefined && moods.data.length > 0 && <DropdownMenuLabel>Moods</DropdownMenuLabel>}
            {moods.data?.map(item)}
          </DropdownMenuContent>
        </DropdownMenu>
        <Button variant="ghost" size="sm" disabled={n === 0 || busy} onClick={() => patch.mutate({ ids, change: { favourite: true } }, { onSuccess: onDone })}>
          <Heart />
          Favourite
        </Button>
        <Button variant="ghost" size="sm" disabled={n === 0 || busy} onClick={() => patch.mutate({ ids, change: { public: true } }, { onSuccess: onDone })}>
          <Globe />
          Front page
        </Button>
        <Button variant="danger-ghost" size="sm" disabled={n === 0 || busy} onClick={() => setConfirming(true)}>
          <Trash2 />
          Delete
        </Button>
        <Button variant="ghost" size="icon-sm" aria-label="Stop selecting" onClick={onDone} className="ml-1">
          <X />
        </Button>
      </div>

      <Dialog open={confirming} onOpenChange={setConfirming}>
        <DialogContent showClose={false} className="max-w-sm">
          <DialogHeader className="pr-5">
            <DialogTitle>Delete {photos}?</DialogTitle>
            <DialogDescription>They and their original files are removed from the server. This cannot be undone.</DialogDescription>
          </DialogHeader>
          {remove.isError && <p className="px-5 pt-3 text-sm text-danger">{remove.error.message}. Try again.</p>}
          <DialogFooter className="mt-4">
            <Button onClick={() => setConfirming(false)}>Cancel</Button>
            <Button
              variant="danger"
              disabled={remove.isPending}
              onClick={() =>
                remove.mutate(ids, {
                  onSuccess: () => {
                    setConfirming(false);
                    onDone();
                  },
                })
              }
            >
              {remove.isPending ? "Deleting…" : `Delete ${photos}`}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
