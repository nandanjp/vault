import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { FolderMinus, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { z } from "zod";
import {
  collectionQuery,
  useAddToCollection,
  useDeleteCollection,
  useRemoveFromCollection,
  useReorderCollection,
  useUpdateCollection,
  type CollectionDetail,
} from "@/collections/api.ts";
import { MOOD_LIMIT, MoodBoard } from "@/collections/board.tsx";
import { PhotoPicker } from "@/collections/picker.tsx";
import { Lightbox } from "@/photos/lightbox.tsx";
import { Page } from "@/shell/page.tsx";
import { Button } from "@/ui/button.tsx";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/ui/dialog.tsx";
import { QuietField } from "@/ui/quiet-field.tsx";
import { Tooltip } from "@/ui/tooltip.tsx";

export const Route = createFileRoute("/_app/moods/$moodId")({
  validateSearch: z.object({ photo: z.string().optional() }),
  component: MoodPage,
});

function Mood({ mood, open }: { mood: CollectionDetail; open: string | undefined }) {
  const navigate = useNavigate();
  const update = useUpdateCollection(mood.id);
  const remove = useRemoveFromCollection(mood.id);
  const reorder = useReorderCollection(mood.id);
  const add = useAddToCollection();
  const deleteMood = useDeleteCollection(mood.id, () => void navigate({ to: "/moods" }));
  const [picking, setPicking] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const show = (id: string) => void navigate({ to: ".", search: (prev) => ({ ...prev, photo: id }), replace: true });
  const close = () => void navigate({ to: ".", search: (prev) => ({ ...prev, photo: undefined }), viewTransition: true });
  const count = mood.photos.length;
  const room = MOOD_LIMIT - count;

  return (
    <Page>
      <header className="mx-auto mb-6 flex max-w-[calc((100dvh-15rem)*1.5)] items-start gap-4 px-1 max-sm:max-w-none">
        <div className="min-w-0 flex-1">
          <QuietField
            label="Mood name"
            value={mood.title}
            onSave={(title) => title !== "" && update.mutate({ title })}
            className="text-display text-ink"
          />
          <QuietField
            label="Description"
            value={mood.description}
            placeholder="What ties them together"
            onSave={(description) => update.mutate({ description })}
            className="mt-1 text-body text-ink-secondary"
          />
        </div>
        <div className="flex shrink-0 items-center gap-1 pt-2">
          <span className="mr-2 text-sm text-ink-tertiary tabular-nums">
            {count} of {MOOD_LIMIT}
          </span>
          <Button onClick={() => setPicking(true)} disabled={room === 0}>
            <Plus />
            Add photos
          </Button>
          <Tooltip content="Delete mood">
            <Button variant="ghost" size="icon" aria-label="Delete mood" onClick={() => setDeleting(true)}>
              <Trash2 />
            </Button>
          </Tooltip>
        </div>
      </header>

      <MoodBoard photos={mood.photos} onAdd={() => setPicking(true)} onReorder={(ids) => reorder.mutate(ids)} />

      {open !== undefined && (
        <Lightbox
          id={open}
          photos={mood.photos}
          onShow={show}
          onClose={close}
          actions={(photo) =>
            mood.photos.some((p) => p.id === photo.id) && (
              <Tooltip content="Remove from this mood" side="bottom">
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label="Remove from this mood"
                  onClick={() => {
                    const at = mood.photos.findIndex((p) => p.id === photo.id);
                    const next = mood.photos[at + 1] ?? mood.photos[at - 1];
                    remove.mutate([photo.id]);
                    if (next !== undefined) show(next.id);
                    else close();
                  }}
                >
                  <FolderMinus />
                </Button>
              </Tooltip>
            )
          }
        />
      )}

      <PhotoPicker
        open={picking}
        onOpenChange={(next) => {
          setPicking(next);
          add.reset();
        }}
        title={`Add to ${mood.title}`}
        alreadyIn={new Set(mood.photos.map((p) => p.id))}
        room={room}
        pending={add.isPending}
        error={add.isError ? "They could not be added. The mood may have filled up in another tab." : undefined}
        onAdd={(photoIds) => add.mutate({ id: mood.id, photoIds }, { onSuccess: () => setPicking(false) })}
      />

      <Dialog open={deleting} onOpenChange={setDeleting}>
        <DialogContent showClose={false} className="max-w-sm">
          <DialogHeader className="pr-5">
            <DialogTitle>Delete this mood?</DialogTitle>
            <DialogDescription>{mood.title} is removed. Its photos stay in the library.</DialogDescription>
          </DialogHeader>
          <DialogFooter className="mt-4">
            <Button onClick={() => setDeleting(false)}>Cancel</Button>
            <Button variant="danger" disabled={deleteMood.isPending} onClick={() => deleteMood.mutate()}>
              Delete mood
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Page>
  );
}

function MoodPage() {
  const { moodId } = Route.useParams();
  const { photo } = Route.useSearch();
  const mood = useQuery(collectionQuery(moodId));

  // An album's id under /moods would otherwise be drawn as a board.
  if (mood.isError || (mood.data !== undefined && mood.data.kind !== "mood")) {
    return (
      <div className="px-6 pt-10">
        <p className="text-sm text-ink-secondary">This mood does not exist. It may have been deleted.</p>
        <Button asChild className="mt-4">
          <Link to="/moods">Back to moods</Link>
        </Button>
      </div>
    );
  }
  return mood.data === undefined ? null : <Mood mood={mood.data} open={photo} />;
}
