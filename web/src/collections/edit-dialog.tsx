import { AlignLeft, CalendarPlus, Image, Images, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "@/ui/button.tsx";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/ui/dialog.tsx";
import { Property, PropertyList, quietField } from "@/ui/property.tsx";
import { useCreateCollection, useDeleteCollection, useUpdateCollection, type Collection, type Kind } from "./api.ts";

const NOUN: Record<Kind, string> = { album: "album", mood: "mood" };
const EXAMPLE: Record<Kind, string> = { album: "Lisbon, October", mood: "Blue hour" };
const ADDED = new Intl.DateTimeFormat(undefined, { day: "numeric", month: "long", year: "numeric" });

/* An album's or a mood's fields, as a record: a large name, then properties
   with a quiet label on the left and no boxes until a value is hovered or
   focused. Each field saves when it is left, so there is nothing to submit;
   the button only closes. */
export function EditCollection({
  collection,
  open,
  onOpenChange,
  onDeleted,
}: {
  collection: Collection;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onDeleted: () => void;
}) {
  const noun = NOUN[collection.kind];
  const update = useUpdateCollection(collection.id);
  const remove = useDeleteCollection(collection.id, onDeleted);
  const [title, setTitle] = useState(collection.title);
  const [description, setDescription] = useState(collection.description);
  const [confirming, setConfirming] = useState(false);
  useEffect(() => {
    if (open) {
      setTitle(collection.title);
      setDescription(collection.description);
      setConfirming(false);
    }
  }, [open, collection.title, collection.description]);

  const saveTitle = () => {
    const next = title.trim();
    // A name cannot be emptied; an empty one goes back to what it was.
    if (next === "") setTitle(collection.title);
    else if (next !== collection.title) update.mutate({ title: next });
  };
  const saveDescription = () => {
    const next = description.trim();
    if (next !== collection.description) update.mutate({ description: next });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl p-5 sm:p-9" aria-describedby={undefined}>
        <DialogTitle asChild>
          <input
            aria-label="Name"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            onBlur={saveTitle}
            onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
            maxLength={120}
            className="mb-4 w-full bg-transparent pr-8 text-h1 text-accent-text outline-none placeholder:text-ink-tertiary"
          />
        </DialogTitle>
        <DialogDescription className="sr-only">Details for this {noun}</DialogDescription>

        <PropertyList>
          <Property icon={AlignLeft} label="Description">
            <textarea
              aria-label="Description"
              rows={2}
              value={description}
              placeholder={collection.kind === "mood" ? "What ties them together" : "Empty"}
              onChange={(e) => setDescription(e.target.value)}
              onBlur={saveDescription}
              maxLength={2000}
              className={`${quietField} resize-none`}
            />
          </Property>
          <Property icon={Images} label="Photos">
            <span className="px-1.5 text-sm text-ink">
              {collection.count.toLocaleString()}
              {collection.kind === "mood" && " of 10"}
            </span>
          </Property>
          {collection.kind === "album" && (
            <Property icon={Image} label="Cover">
              {collection.coverPhotoId !== null ? (
                <span className="flex items-center gap-2 px-1.5">
                  <img src={`/media/${collection.coverPhotoId}/thumb`} alt="" className="h-9 w-12 rounded-[4px] object-cover" />
                  <span className="text-sm text-ink-tertiary">Change it from a photo's own view.</span>
                </span>
              ) : (
                <span className="px-1.5 text-sm text-ink-tertiary">The first photo, once there is one.</span>
              )}
            </Property>
          )}
          <Property icon={CalendarPlus} label="Created">
            <span className="px-1.5 text-sm text-ink">{ADDED.format(new Date(collection.createdAt))}</span>
          </Property>
        </PropertyList>

        <div className="mt-8 flex items-center gap-2">
          {confirming ? (
            <>
              <span className="min-w-0 flex-1 text-sm text-ink-secondary">Its photos stay in the library.</span>
              <Button onClick={() => setConfirming(false)}>Keep it</Button>
              <Button variant="danger" disabled={remove.isPending} onClick={() => remove.mutate()}>
                Delete {noun}
              </Button>
            </>
          ) : (
            <>
              <Button variant="danger-ghost" onClick={() => setConfirming(true)}>
                <Trash2 />
                Delete {noun}
              </Button>
              <span className="flex-1" />
              <Button variant="primary" onClick={() => onOpenChange(false)}>
                Done
              </Button>
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

/* The same record, before it exists: only a name, and a button that makes it. */
export function NewCollection({
  kind,
  open,
  onOpenChange,
  onCreated,
}: {
  kind: Kind;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreated: (id: string) => void;
}) {
  const noun = NOUN[kind];
  const create = useCreateCollection(kind);
  const [title, setTitle] = useState("");
  useEffect(() => {
    if (open) setTitle("");
  }, [open]);

  const submit = () => {
    if (title.trim() === "" || create.isPending) return;
    create.mutate(title, {
      onSuccess: (made) => {
        onOpenChange(false);
        onCreated(made.id);
      },
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl p-5 sm:p-9" aria-describedby={undefined}>
        <DialogTitle asChild>
          <input
            aria-label="Name"
            autoFocus
            value={title}
            placeholder={`Name the new ${noun}`}
            onChange={(e) => setTitle(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && submit()}
            maxLength={120}
            className="mb-2 w-full bg-transparent pr-8 text-h1 text-accent-text outline-none placeholder:text-ink-tertiary"
          />
        </DialogTitle>
        <p className="text-sm text-ink-tertiary">
          {kind === "mood" ? "Ten photos that share a feeling. Something like" : "Photos grouped by a trip, a place or a day. Something like"} “{EXAMPLE[kind]}”.
        </p>
        {create.isError && <p className="mt-3 text-sm text-danger">It could not be created. Try again.</p>}
        <div className="mt-8 flex justify-end gap-2">
          <Button onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button variant="primary" disabled={title.trim() === "" || create.isPending} onClick={submit}>
            Create {noun}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
