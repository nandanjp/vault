import { useNavigate } from "@tanstack/react-router";
import type { ReactNode } from "react";
import type { Filter } from "./api.ts";
import { CheckCheck, type LucideIcon } from "lucide-react";
import { useRef } from "react";
import { Button } from "@kujoforall/paper-ui";
import type { Photo } from "./api.ts";
import { PhotoGrid } from "./grid.tsx";
import { useSelection } from "@kujoforall/paper-ui/hooks/use-selection";
import { SelectionBar } from "./selection.tsx";
import { Lightbox } from "./lightbox.tsx";
import { Empty } from "@/shell/states.tsx";

/* A timeline and the lightbox over it, shared by Library and Favourites.
   Which photo is open lives in the URL, so it can be linked to, and Back
   closes it. */
export function PhotoPage({
  filter,
  variant,
  title,
  lead,
  note,
  empty,
  open,
}: {
  filter: Filter;
  variant?: "timeline" | "editorial";
  title: ReactNode;
  lead: string;
  note?: ReactNode;
  /** What an empty page says: the kit's EmptyState, in a frame of this seed. */
  empty: { icon: LucideIcon; title: string; description: string; seed: number };
  open: string | undefined;
}) {
  const navigate = useNavigate();
  // Stepping replaces the entry, so Back leaves the lightbox in one press
  // however many photos were looked at.
  const show = (id: string) => void navigate({ to: ".", search: (prev) => ({ ...prev, photo: id }), replace: true });
  const close = () => void navigate({ to: ".", search: (prev) => ({ ...prev, photo: undefined }), viewTransition: true });

  // The grid owns the photos; the selection needs their order for Shift.
  const order = useRef<string[]>([]);
  const { selection, start, stop } = useSelection(order.current);

  return (
    <PhotoGrid
      filter={filter}
      variant={variant}
      title={title}
      lead={lead}
      note={note}
      selection={selection}
      actions={(photos: Photo[]) => {
        order.current = photos.map((p) => p.id);
        return (
          <Button onClick={selection === null ? start : stop} className={selection !== null ? "bg-tint-active" : undefined}>
            <CheckCheck />
            {selection === null ? "Select" : "Done"}
          </Button>
        );
      }}
      empty={
        <Empty {...empty} />
      }
    >
      {(photos) => (
        <>
          {open !== undefined && <Lightbox id={open} photos={photos} onShow={show} onClose={close} />}
          {selection !== null && <SelectionBar selection={selection} onDone={stop} />}
        </>
      )}
    </PhotoGrid>
  );
}
