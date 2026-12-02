import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { Plus } from "lucide-react";
import { useState, type FormEvent } from "react";
import { moodsQuery, useCreateCollection, type Collection } from "@/collections/api.ts";
import { MOOD_LIMIT } from "@/collections/board.tsx";
import { RoughBox } from "@/sketch/rough.tsx";
import { Button } from "@/ui/button.tsx";
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/ui/dialog.tsx";
import { Field, Input } from "@/ui/input.tsx";

export const Route = createFileRoute("/_app/moods/")({ component: Moods });

function NewMood({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const navigate = useNavigate();
  const create = useCreateCollection("mood");
  const [title, setTitle] = useState("");

  const submit = (event: FormEvent) => {
    event.preventDefault();
    create.mutate(title, {
      onSuccess: (mood) => {
        onOpenChange(false);
        setTitle("");
        void navigate({ to: "/moods/$moodId", params: { moodId: mood.id } });
      },
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm">
        <form onSubmit={submit}>
          <DialogHeader>
            <DialogTitle>New mood</DialogTitle>
          </DialogHeader>
          <DialogBody>
            <Field
              label="Name"
              htmlFor="mood-title"
              hint="The feeling the ten photos share."
              error={create.isError ? "The mood could not be created. Try again." : undefined}
            >
              <Input id="mood-title" autoFocus required maxLength={120} placeholder="Blue hour" value={title} onChange={(e) => setTitle(e.target.value)} />
            </Field>
          </DialogBody>
          <DialogFooter>
            <Button type="button" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" disabled={title.trim() === "" || create.isPending}>
              Create mood
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/* A mood in miniature: its photos as a strip of ten, so how full it is can be
   read without a number. */
function Strip({ mood }: { mood: Collection }) {
  return (
    <div className="grid grid-cols-10 gap-0.5 overflow-hidden rounded-surface">
      {Array.from({ length: MOOD_LIMIT }, (_, index) => {
        const id = mood.preview[index];
        return (
          <div key={index} className="aspect-[2/3] bg-surface-sunken">
            {id !== undefined && (
              <img src={`/media/${id}/thumb`} alt="" loading="lazy" className="h-full w-full object-cover transition-[filter] duration-100 group-hover:brightness-[0.92]" />
            )}
          </div>
        );
      })}
    </div>
  );
}

function Moods() {
  const moods = useQuery(moodsQuery);
  const [creating, setCreating] = useState(false);

  return (
    <div className="mx-auto w-full max-w-4xl px-6 pt-8 pb-24 @4xl:px-12">
      <header className="flex items-end gap-4">
        <div className="min-w-0 flex-1">
          <h1 className="text-title text-ink">Moods</h1>
          <p className="mt-1 text-ink-secondary">Ten photos that share a feeling.</p>
        </div>
        <Button onClick={() => setCreating(true)}>
          <Plus />
          New mood
        </Button>
      </header>

      {moods.isError ? (
        <p className="mt-10 text-sm text-danger">The moods could not be loaded. Reload the page to try again.</p>
      ) : moods.isPending ? null : moods.data.length === 0 ? (
        <RoughBox pen={{ seed: 41, stroke: "var(--ink-tertiary)", dashed: true }} className="mt-10">
          <p className="px-6 py-16 text-center font-hand text-2xl text-ink-secondary">No moods yet. Start one with New mood.</p>
        </RoughBox>
      ) : (
        <ul className="mt-8 flex flex-col gap-8">
          {moods.data.map((mood) => (
            <li key={mood.id}>
              <Link to="/moods/$moodId" params={{ moodId: mood.id }} className="group block outline-offset-4">
                <div className="mb-2 flex items-baseline gap-3">
                  <p className="min-w-0 truncate text-h3 text-ink">{mood.title}</p>
                  <p className="shrink-0 text-sm text-ink-tertiary tabular-nums">
                    {mood.count} of {MOOD_LIMIT}
                  </p>
                </div>
                <Strip mood={mood} />
              </Link>
            </li>
          ))}
        </ul>
      )}

      <NewMood open={creating} onOpenChange={setCreating} />
    </div>
  );
}
