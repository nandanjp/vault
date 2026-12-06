import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { Link, useNavigate } from "@tanstack/react-router";
import { Plus, Replace, Shapes } from "lucide-react";
import { useState } from "react";
import {
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuItem,
  DropdownMenuTrigger,
  EmptyState,
  Image,
  ImageCard,
  ImageCardButton,
  ImageCardTitle,
  Section,
  Shelf,
  Text,
  Tooltip,
  useToast,
} from "@kujoforall/paper-ui";
import { photosQuery } from "@/photos/api.ts";
import { moodsQuery, useAddToCollection, useSwapInCollection, type CollectionDetail } from "./api.ts";
import { MiniBoard, MOOD_LIMIT } from "./board.tsx";
import { NewCollection } from "./edit-dialog.tsx";

const SUGGESTIONS = 24;

/* Under a mood's board, where the screen would otherwise be empty: photos from
   the library to add (or, once the board is full, to swap in for one on it), and
   the other moods, with a way to start another. All the kit's parts. */
export function MoodRoom({ mood, onPickMore }: { mood: CollectionDetail; onPickMore: () => void }) {
  return (
    <div className="mt-14 flex flex-col gap-12">
      <FromLibrary mood={mood} onPickMore={onPickMore} />
      <OtherMoods current={mood.id} />
    </div>
  );
}

function FromLibrary({ mood, onPickMore }: { mood: CollectionDetail; onPickMore: () => void }) {
  const toast = useToast();
  const add = useAddToCollection();
  const swap = useSwapInCollection(mood.id);
  const photos = useInfiniteQuery(photosQuery("all")).data?.pages.flatMap((page) => page.photos) ?? [];
  const inMood = new Set(mood.photos.map((p) => p.id));
  const candidates = photos.filter((p) => p.status === "ready" && !inMood.has(p.id)).slice(0, SUGGESTIONS);
  const full = mood.photos.length >= MOOD_LIMIT;
  const failed = (what: string) => () => toast({ tone: "error", message: `${what} didn't work. Try again.` });
  if (candidates.length === 0) return null;

  return (
    <Shelf
      title="From your library"
      description={full ? "The board is full: swap one of these in for a photo on it." : "Add one to the board, or choose several."}
      itemClassName="w-32 sm:w-36"
      action={
        full ? undefined : (
          <Button variant="ghost" size="sm" onClick={onPickMore}>
            Choose several
          </Button>
        )
      }
    >
      {candidates.map((photo) => (
        <ImageCard
          key={photo.id}
          topRight={
            full ? (
              <DropdownMenu>
                <Tooltip content="Swap in" side="top">
                  <DropdownMenuTrigger asChild>
                    <ImageCardButton always aria-label={`Swap ${photo.filename} in for a photo on the board`}>
                      <Replace />
                    </ImageCardButton>
                  </DropdownMenuTrigger>
                </Tooltip>
                <DropdownMenuContent align="end" className="max-h-80 w-56 overflow-y-auto">
                  <DropdownMenuLabel>In place of</DropdownMenuLabel>
                  {mood.photos.map((out, index) => (
                    <DropdownMenuItem
                      key={out.id}
                      onSelect={() => swap.mutate({ out: out.id, into: photo.id, order: mood.photos.map((p) => p.id) }, { onError: failed("Swapping it in") })}
                    >
                      <Image src={`/media/${out.id}/thumb`} alt="" className="size-7 shrink-0 rounded-small" />
                      {index === 0 ? "Place 1, the largest" : `Place ${index + 1}`}
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>
            ) : (
              <Tooltip content="Add to this mood" side="top">
                <ImageCardButton
                  always
                  aria-label={`Add ${photo.filename} to ${mood.title}`}
                  disabled={add.isPending}
                  onClick={() => add.mutate({ id: mood.id, photoIds: [photo.id] }, { onError: failed("Adding it") })}
                >
                  <Plus />
                </ImageCardButton>
              </Tooltip>
            )
          }
        >
          <Image src={`/media/${photo.id}/thumb`} alt="" loading="lazy" ratio="square" className="rounded-none" />
        </ImageCard>
      ))}
    </Shelf>
  );
}

function OtherMoods({ current }: { current: string }) {
  const navigate = useNavigate();
  const [creating, setCreating] = useState(false);
  const others = (useQuery(moodsQuery).data ?? []).filter((m) => m.id !== current);
  const start = (
    <Button onClick={() => setCreating(true)}>
      <Plus />
      New mood
    </Button>
  );

  return (
    <>
      {others.length === 0 ? (
        <Section title="Other moods">
          <EmptyState compact icon={Shapes} title="This is your only mood" description="Start another for a different feeling: a season, a place, a colour." action={start} />
        </Section>
      ) : (
        <Shelf title="Other moods" itemClassName="w-64" action={start}>
          {others.map((m) => (
            <ImageCard
              key={m.id}
              className="bg-surface-raised p-2 shadow-sm"
              caption={
                <>
                  <ImageCardTitle asChild>
                    <Link to="/moods/$moodId" params={{ moodId: m.id }}>
                      {m.title}
                    </Link>
                  </ImageCardTitle>
                  <Text tone="tertiary" size="sm" className="tabular-nums">
                    {m.count} of {MOOD_LIMIT}
                  </Text>
                </>
              }
            >
              <MiniBoard photoIds={m.preview} />
            </ImageCard>
          ))}
        </Shelf>
      )}
      <NewCollection kind="mood" open={creating} onOpenChange={setCreating} onCreated={(id) => void navigate({ to: "/moods/$moodId", params: { moodId: id } })} />
    </>
  );
}
