import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { Images, Plus } from "lucide-react";
import { useState, type FormEvent } from "react";
import { albumsQuery, useCreateCollection } from "@/collections/api.ts";
import { RoughBox } from "@/sketch/rough.tsx";
import { Button } from "@/ui/button.tsx";
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/ui/dialog.tsx";
import { Field, Input } from "@/ui/input.tsx";

export const Route = createFileRoute("/_app/albums/")({ component: Albums });

function NewAlbum({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const navigate = useNavigate();
  const create = useCreateCollection("album");
  const [title, setTitle] = useState("");

  const submit = (event: FormEvent) => {
    event.preventDefault();
    create.mutate(title, {
      onSuccess: (album) => {
        onOpenChange(false);
        setTitle("");
        // Straight into it: an empty album's next step is adding photos.
        void navigate({ to: "/albums/$albumId", params: { albumId: album.id } });
      },
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm">
        <form onSubmit={submit}>
          <DialogHeader>
            <DialogTitle>New album</DialogTitle>
          </DialogHeader>
          <DialogBody>
            <Field label="Name" htmlFor="album-title" error={create.isError ? "The album could not be created. Try again." : undefined}>
              <Input id="album-title" autoFocus required maxLength={120} placeholder="Lisbon, October" value={title} onChange={(e) => setTitle(e.target.value)} />
            </Field>
          </DialogBody>
          <DialogFooter>
            <Button type="button" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" disabled={title.trim() === "" || create.isPending}>
              Create album
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function Albums() {
  const albums = useQuery(albumsQuery);
  const [creating, setCreating] = useState(false);

  return (
    <div className="mx-auto w-full max-w-6xl px-6 pt-8 pb-24 @4xl:px-12">
      <header className="flex items-end gap-4">
        <div className="min-w-0 flex-1">
          <h1 className="text-title text-ink">Albums</h1>
          <p className="mt-1 text-ink-secondary">Photos grouped by a trip, a place or a day.</p>
        </div>
        <Button onClick={() => setCreating(true)}>
          <Plus />
          New album
        </Button>
      </header>

      {albums.isError ? (
        <p className="mt-10 text-sm text-danger">The albums could not be loaded. Reload the page to try again.</p>
      ) : albums.isPending ? null : albums.data.length === 0 ? (
        <RoughBox pen={{ seed: 37, stroke: "var(--ink-tertiary)", dashed: true }} className="mt-10">
          <p className="px-6 py-16 text-center font-hand text-2xl text-ink-secondary">No albums yet. Start one with New album.</p>
        </RoughBox>
      ) : (
        // No cards: the cover is the object, and its name sits under it like
        // a label under a print.
        <ul className="mt-8 grid grid-cols-[repeat(auto-fill,minmax(13rem,1fr))] gap-x-5 gap-y-8">
          {albums.data.map((album) => (
            <li key={album.id}>
              <Link to="/albums/$albumId" params={{ albumId: album.id }} className="group block outline-offset-4">
                <div className="aspect-[4/3] overflow-hidden rounded-surface bg-surface-sunken shadow-xs">
                  {album.coverPhotoId !== null ? (
                    <img
                      src={`/media/${album.coverPhotoId}/thumb`}
                      alt=""
                      loading="lazy"
                      className="h-full w-full object-cover transition-[filter] duration-100 group-hover:brightness-[0.92]"
                    />
                  ) : (
                    <span className="flex h-full w-full items-center justify-center text-ink-disabled">
                      <Images className="size-6" />
                    </span>
                  )}
                </div>
                <p className="mt-2 truncate text-sm font-medium text-ink">{album.title}</p>
                <p className="text-caption text-ink-tertiary">
                  {album.count === 0 ? "Empty" : `${album.count.toLocaleString()} photo${album.count === 1 ? "" : "s"}`}
                </p>
              </Link>
            </li>
          ))}
        </ul>
      )}

      <NewAlbum open={creating} onOpenChange={setCreating} />
    </div>
  );
}
