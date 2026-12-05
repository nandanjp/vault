import * as DialogPrimitive from "@radix-ui/react-dialog";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { useEffect, useRef, type CSSProperties } from "react";
import { setActivePhoto } from "@/photos/active.ts";
import { cn } from "@kujoforall/paper-ui/lib/utils";
import { Button } from "@kujoforall/paper-ui";
import { monthCaption, type PublicPhoto } from "./api.ts";

/* One public photograph, large, on the page's own surface. A visitor's version of
   the owner's lightbox: the picture, the month, and a way to the next one.
   No details, no actions. */
export function PublicViewer({
  id,
  photos,
  onShow,
  onClose,
}: {
  id: string;
  photos: PublicPhoto[];
  onShow: (id: string) => void;
  onClose: () => void;
}) {
  const index = photos.findIndex((p) => p.id === id);
  const photo = photos[index];
  const before = index > 0 ? photos[index - 1] : undefined;
  const after = index !== -1 ? photos[index + 1] : undefined;

  // Closing shrinks the photograph back into whichever print it is now on.
  useEffect(() => setActivePhoto(id), [id]);

  // Which way the last step went, so the next photograph arrives from that side.
  const lastIndex = useRef(index);
  const from = index >= lastIndex.current ? 1 : -1;
  const stepped = lastIndex.current !== index;
  useEffect(() => {
    lastIndex.current = index;
  }, [index]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "ArrowLeft" && before !== undefined) onShow(before.id);
      if (event.key === "ArrowRight" && after !== undefined) onShow(after.id);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  useEffect(() => {
    for (const next of [after, before]) if (next !== undefined) new Image().src = `/media/${next.id}/display`;
  }, [before, after]);

  return (
    <DialogPrimitive.Root open onOpenChange={(open) => !open && onClose()}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Content
          aria-describedby={undefined}
          onOpenAutoFocus={(event) => {
            event.preventDefault();
            (event.currentTarget as HTMLElement).focus();
          }}
          className="fixed inset-0 z-50 flex flex-col bg-surface text-ink outline-none"
        >
          <DialogPrimitive.Title className="sr-only">Photograph{photo ? `, ${monthCaption(photo)}` : ""}</DialogPrimitive.Title>
          <header className="flex h-12 shrink-0 items-center gap-1 px-2">
            <Button variant="ghost" size="icon" aria-label="Close" onClick={onClose}>
              <X />
            </Button>
            <span className="min-w-0 flex-1 truncate px-1 text-sm text-ink-secondary">{photo !== undefined && monthCaption(photo)}</span>
          </header>

          <div className="group relative flex min-h-0 flex-1 items-center justify-center p-2 [container-type:size] md:p-6">
            {photo === undefined ? (
              <p className="text-sm text-ink-secondary">This photograph is not on the wall any more.</p>
            ) : (
              <img
                key={photo.id}
                src={`/media/${photo.id}/display`}
                alt={`Photograph${monthCaption(photo) ? ` from ${monthCaption(photo)}` : ""}`}
                style={
                  {
                    width: `min(100cqw, calc(100cqh * ${photo.width / photo.height}))`,
                    aspectRatio: photo.width / photo.height,
                    backgroundImage: `url(/media/${photo.id}/thumb)`,
                    backgroundSize: "cover",
                    viewTransitionName: "shared",
                    "--from": from,
                  } as CSSProperties
                }
                // Only a step slides in; the first arrives by growing out of its print.
                className={cn("rounded-[6px] shadow-md", stepped && "animate-step-in")}
              />
            )}
            {before !== undefined && (
              <Button
                variant="subtle"
                size="icon"
                aria-label="Previous photograph"
                onClick={() => onShow(before.id)}
                className="affordance absolute top-1/2 left-3 -translate-y-1/2 rounded-full bg-surface-overlay shadow-sm hover:bg-surface-overlay max-md:opacity-100"
              >
                <ChevronLeft />
              </Button>
            )}
            {after !== undefined && (
              <Button
                variant="subtle"
                size="icon"
                aria-label="Next photograph"
                onClick={() => onShow(after.id)}
                className="affordance absolute top-1/2 right-3 -translate-y-1/2 rounded-full bg-surface-overlay shadow-sm hover:bg-surface-overlay max-md:opacity-100"
              >
                <ChevronRight />
              </Button>
            )}
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
