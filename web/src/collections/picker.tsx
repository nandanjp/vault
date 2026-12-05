import { useInfiniteQuery } from "@tanstack/react-query";
import { Check, Images } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { photosQuery } from "@/photos/api.ts";
import { cn } from "@kujoforall/paper-ui/lib/utils";
import { Button, Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, EmptyState } from "@kujoforall/paper-ui";
import { Loading, LoadFailed } from "@/shell/states.tsx";

/* Choose photos from the library to put somewhere. Square crops here, unlike
   the library: the job is to recognise and tick, not to look. Photos already
   in the destination are shown ticked and cannot be chosen again. */
export function PhotoPicker({
  open,
  onOpenChange,
  title,
  alreadyIn,
  onAdd,
  pending,
  room,
  error,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  alreadyIn: Set<string>;
  onAdd: (photoIds: string[]) => void;
  pending: boolean;
  /** How many more the destination can take; unlimited when absent. */
  room?: number;
  error?: string;
}) {
  const query = useInfiniteQuery({ ...photosQuery("all"), enabled: open });
  const photos = query.data?.pages.flatMap((page) => page.photos).filter((photo) => photo.status === "ready") ?? [];
  // In the order they were ticked, which becomes their order in the album.
  const [chosen, setChosen] = useState<string[]>([]);
  useEffect(() => {
    if (open) setChosen([]);
  }, [open]);

  const { hasNextPage, isFetchingNextPage, fetchNextPage } = query;
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = end.current;
    if (el === null || !hasNextPage) return;
    const observer = new IntersectionObserver((entries) => {
      if (entries[0]?.isIntersecting && !isFetchingNextPage) void fetchNextPage();
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [hasNextPage, isFetchingNextPage, fetchNextPage, photos.length]);

  const full = room !== undefined && chosen.length >= room;
  const toggle = (id: string) =>
    setChosen((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : room !== undefined && prev.length >= room ? prev : [...prev, id]));

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[85dvh] max-w-3xl flex-col overflow-hidden">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>
            {room === undefined
              ? "Newest first. Photos already here are ticked."
              : full
                ? "That fills it. Untick one to choose another."
                : `Room for ${room - chosen.length} more.`}
          </DialogDescription>
        </DialogHeader>

        <div className="mt-4 min-h-0 flex-1 overflow-y-auto px-5 pb-4">
          {query.isError ? (
            <LoadFailed what="The library" error={query.error} retry={() => void query.refetch()} />
          ) : query.isPending ? (
            <Loading className="mt-0 grid-cols-[repeat(auto-fill,minmax(7rem,1fr))]" />
          ) : photos.length === 0 ? (
            <EmptyState compact icon={Images} title="The library is empty" description="Upload some photos first." />
          ) : (
            <ul className="grid grid-cols-[repeat(auto-fill,minmax(7rem,1fr))] gap-1">
              {photos.map((photo) => {
                const here = alreadyIn.has(photo.id);
                const picked = chosen.includes(photo.id);
                return (
                  <li key={photo.id}>
                    <button
                      type="button"
                      disabled={here || (full && !picked)}
                      aria-pressed={picked}
                      aria-label={`${here ? "Already added: " : picked ? "Chosen: " : "Choose "}${photo.filename}`}
                      onClick={() => toggle(photo.id)}
                      className="relative block aspect-square w-full overflow-hidden bg-surface-sunken outline-offset-[-2px] disabled:cursor-default"
                    >
                      <img
                        src={`/media/${photo.id}/thumb`}
                        alt=""
                        loading="lazy"
                        decoding="async"
                        className={cn("h-full w-full object-cover transition-[opacity,transform] duration-(--duration-fast)", (here || (full && !picked)) && "opacity-35", picked && "scale-90")}
                      />
                      {(here || picked) && (
                        <span
                          className={cn(
                            "absolute top-1.5 right-1.5 flex size-5 items-center justify-center rounded-full",
                            picked ? "bg-accent text-accent-ink" : "bg-ink-tertiary text-surface",
                          )}
                        >
                          <Check className="size-3.5" />
                        </span>
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
          <div ref={end} className="h-px" />
        </div>

        <DialogFooter>
          {error !== undefined && <p className="mr-auto text-sm text-danger">{error}</p>}
          <Button onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button variant="primary" disabled={chosen.length === 0 || pending} onClick={() => onAdd(chosen)}>
            {chosen.length === 0 ? "Add photos" : `Add ${chosen.length} photo${chosen.length === 1 ? "" : "s"}`}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
