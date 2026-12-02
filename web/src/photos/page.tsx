import { useNavigate } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { RoughBox } from "@/sketch/rough.tsx";
import type { Filter } from "./api.ts";
import { PhotoGrid } from "./grid.tsx";
import { Lightbox } from "./lightbox.tsx";

/* A timeline and the lightbox over it, shared by Library and Favourites.
   Which photo is open lives in the URL, so it can be linked to, and Back
   closes it. */
export function PhotoPage({
  filter,
  variant,
  title,
  lead,
  note,
  emptyNote,
  seed,
  open,
}: {
  filter: Filter;
  variant?: "timeline" | "editorial";
  title: ReactNode;
  lead: string;
  note?: ReactNode;
  emptyNote: string;
  seed: number;
  open: string | undefined;
}) {
  const navigate = useNavigate();
  // Stepping replaces the entry, so Back leaves the lightbox in one press
  // however many photos were looked at.
  const show = (id: string) => void navigate({ to: ".", search: (prev) => ({ ...prev, photo: id }), replace: true });
  const close = () => void navigate({ to: ".", search: (prev) => ({ ...prev, photo: undefined }), viewTransition: true });

  return (
    <PhotoGrid
      filter={filter}
      variant={variant}
      title={title}
      lead={lead}
      note={note}
      empty={
        <RoughBox pen={{ seed, stroke: "var(--ink-tertiary)", dashed: true }} className="mt-2">
          <p className="px-6 py-16 text-center font-hand text-2xl text-ink-secondary">{emptyNote}</p>
        </RoughBox>
      }
    >
      {(photos) => open !== undefined && <Lightbox id={open} photos={photos} onShow={show} onClose={close} />}
    </PhotoGrid>
  );
}
