import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ArrowLeftToLine, ArrowRightToLine, FolderMinus, Pencil, Plus } from "lucide-react";
import { useLayoutEffect, useRef, useState } from "react";
import { z } from "zod";
import { collectionQuery, useAddToCollection, useRemoveFromCollection, useReorderCollection, type CollectionDetail } from "@/collections/api.ts";
import { MOOD_LIMIT, MoodBoard } from "@/collections/board.tsx";
import { EditCollection } from "@/collections/edit-dialog.tsx";
import { MoodRoom } from "@/collections/mood-room.tsx";
import { PhotoPicker } from "@/collections/picker.tsx";
import { Lightbox } from "@/photos/lightbox.tsx";
import { Button, NotFound, Page, Tooltip } from "@kujoforall/paper-ui";
import { Loading } from "@/shell/states.tsx";

export const Route = createFileRoute("/_app/moods/$moodId")({
  validateSearch: z.object({ photo: z.string().optional() }),
  component: MoodPage,
});

function Mood({ mood, open }: { mood: CollectionDetail; open: string | undefined }) {
  const navigate = useNavigate();
  const remove = useRemoveFromCollection(mood.id);
  const reorder = useReorderCollection(mood.id);
  const add = useAddToCollection();
  const [picking, setPicking] = useState(false);
  const [editing, setEditing] = useState(false);

  const show = (id: string) => void navigate({ to: ".", search: (prev) => ({ ...prev, photo: id }), replace: true });
  const close = () => void navigate({ to: ".", search: (prev) => ({ ...prev, photo: undefined }), viewTransition: true });
  const count = mood.photos.length;
  const room = MOOD_LIMIT - count;

  // The board fills the window below itself. How far down the window it
  // starts depends on the header above it, which is measured, not guessed.
  const board = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = board.current;
    const main = el?.closest("main");
    if (el === null || el === undefined || main === null || main === undefined) return;
    const measure = () => {
      const top = el.getBoundingClientRect().top - main.getBoundingClientRect().top + main.scrollTop + main.getBoundingClientRect().top;
      // The header's height, plus the page's own bottom margin.
      el.style.setProperty("--board-top", `${Math.round(top) + 40}px`);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(main);
    return () => observer.disconnect();
  }, [mood.title, mood.description]);

  const move = (photoId: string, by: -1 | 1) => {
    const ids = mood.photos.map((p) => p.id);
    const at = ids.indexOf(photoId);
    const to = at + by;
    if (at === -1 || to < 0 || to >= ids.length) return;
    [ids[at], ids[to]] = [ids[to]!, ids[at]!];
    reorder.mutate(ids);
  };

  return (
    <Page className="pb-10">
      {/* One compact row, so the board gets the screen. */}
      <header className="mb-5 flex flex-wrap items-end gap-x-6 gap-y-3">
        <div className="min-w-0 flex-1">
          <p className="mb-1 text-sm font-medium text-accent-text">
            <Link to="/moods" className="hover:underline">
              Moods
            </Link>
          </p>
          <h1 className="truncate text-h1 text-ink @4xl:text-display">{mood.title}</h1>
          {mood.description !== "" && <p className="mt-1 max-w-prose truncate text-ink-secondary">{mood.description}</p>}
        </div>
        <div className="flex shrink-0 items-center gap-2 pb-1">
          <span className="mr-1 text-sm text-ink-tertiary tabular-nums">
            {count} of {MOOD_LIMIT}
          </span>
          <Button variant="primary" onClick={() => setPicking(true)} disabled={room === 0}>
            <Plus />
            Add photos
          </Button>
          <Button onClick={() => setEditing(true)}>
            <Pencil />
            Edit
          </Button>
        </div>
      </header>

      <div ref={board}>
        <MoodBoard photos={mood.photos} onAdd={() => setPicking(true)} onReorder={(ids) => reorder.mutate(ids)} />
      </div>

      <MoodRoom mood={mood} onPickMore={() => setPicking(true)} />

      {open !== undefined && (
        <Lightbox
          id={open}
          photos={mood.photos}
          onShow={show}
          onClose={close}
          actions={(photo) => {
            const at = mood.photos.findIndex((p) => p.id === photo.id);
            if (at === -1) return null;
            return (
              <>
                {/* A place earlier is a larger place: the first is the largest. */}
                <Tooltip content="Move to an earlier place" side="bottom">
                  <Button variant="ghost" size="icon" aria-label="Move to an earlier place" disabled={at === 0} onClick={() => move(photo.id, -1)}>
                    <ArrowLeftToLine />
                  </Button>
                </Tooltip>
                <Tooltip content="Move to a later place" side="bottom">
                  <Button variant="ghost" size="icon" aria-label="Move to a later place" disabled={at === count - 1} onClick={() => move(photo.id, 1)}>
                    <ArrowRightToLine />
                  </Button>
                </Tooltip>
                <Tooltip content="Remove from this mood" side="bottom">
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label="Remove from this mood"
                    onClick={() => {
                      const next = mood.photos[at + 1] ?? mood.photos[at - 1];
                      remove.mutate([photo.id]);
                      if (next !== undefined) show(next.id);
                      else close();
                    }}
                  >
                    <FolderMinus />
                  </Button>
                </Tooltip>
              </>
            );
          }}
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

      <EditCollection collection={mood} open={editing} onOpenChange={setEditing} onDeleted={() => void navigate({ to: "/moods" })} />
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
      <Page>
        <NotFound
          title="This mood doesn't exist"
          description="It may have been deleted."
          action={
            <Button asChild>
              <Link to="/moods">Back to moods</Link>
            </Button>
          }
        />
      </Page>
    );
  }
  if (mood.isPending) return <Page><Loading /></Page>;
  return mood.data === undefined ? null : <Mood mood={mood.data} open={photo} />;
}
