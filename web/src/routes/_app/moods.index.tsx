import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { Plus, Shapes } from "lucide-react";
import { useState } from "react";
import { moodsQuery } from "@/collections/api.ts";
import { MiniBoard, MOOD_LIMIT } from "@/collections/board.tsx";
import { NewCollection } from "@/collections/edit-dialog.tsx";
import { Button, Page, PageHeader } from "@kujoforall/paper-ui";
import { Empty, Loading, LoadFailed } from "@/shell/states.tsx";

export const Route = createFileRoute("/_app/moods/")({ component: Moods });

function Moods() {
  const moods = useQuery(moodsQuery);
  const navigate = useNavigate();
  const [creating, setCreating] = useState(false);

  return (
    <Page>
      <PageHeader
        title="Moods"
        lead="Ten photos that share a feeling."
        actions={
          <Button onClick={() => setCreating(true)}>
            <Plus />
            New mood
          </Button>
        }
      />

      {moods.isError ? (
        <LoadFailed what="The moods" error={moods.error} retry={() => void moods.refetch()} />
      ) : moods.isPending ? (
        <Loading shape="cards" />
      ) : moods.data.length === 0 ? (
        <Empty icon={Shapes} title="No moods yet" description="A board of a few photos that go together. Start one with New mood." seed={41} />
      ) : (
        <ul className="mt-4 grid grid-cols-[repeat(auto-fill,minmax(20rem,1fr))] gap-x-8 gap-y-10">
          {moods.data.map((mood) => (
            <li key={mood.id}>
              <Link to="/moods/$moodId" params={{ moodId: mood.id }} className="group block outline-offset-8">
                <div className="rounded-[16px] bg-surface-raised p-2 shadow-sm transition-[box-shadow,translate] duration-(--duration-base) ease-out-notion group-hover:-translate-y-0.5 group-hover:shadow-md">
                  <MiniBoard photoIds={mood.preview} />
                </div>
                <div className="mt-3 flex items-baseline gap-3">
                  <p className="min-w-0 flex-1 truncate text-h3 text-ink">{mood.title}</p>
                  <p className="shrink-0 text-sm text-ink-tertiary tabular-nums">
                    {mood.count} of {MOOD_LIMIT}
                  </p>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}

      <NewCollection kind="mood" open={creating} onOpenChange={setCreating} onCreated={(id) => void navigate({ to: "/moods/$moodId", params: { moodId: id } })} />
    </Page>
  );
}
