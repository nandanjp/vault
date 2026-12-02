import * as DialogPrimitive from "@radix-ui/react-dialog";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { useEffect } from "react";
import { Button } from "@/ui/button.tsx";
import { monthCaption, type PublicPhoto } from "./api.ts";

/* One public photograph, large, on a dark surround. A visitor's version of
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
          className="dark fixed inset-0 z-50 flex animate-fade-in flex-col bg-surface text-ink outline-none"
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
                style={{
                  width: `min(100cqw, calc(100cqh * ${photo.width / photo.height}))`,
                  aspectRatio: photo.width / photo.height,
                  backgroundImage: `url(/media/${photo.id}/thumb)`,
                  backgroundSize: "cover",
                }}
              />
            )}
            {before !== undefined && (
              <Button
                variant="subtle"
                size="icon"
                aria-label="Previous photograph"
                onClick={() => onShow(before.id)}
                className="affordance absolute top-1/2 left-3 -translate-y-1/2 rounded-full bg-black/40 text-white backdrop-blur-sm hover:bg-black/60 max-md:opacity-100"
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
                className="affordance absolute top-1/2 right-3 -translate-y-1/2 rounded-full bg-black/40 text-white backdrop-blur-sm hover:bg-black/60 max-md:opacity-100"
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
