import { createFileRoute } from "@tanstack/react-router";
import { Heart } from "lucide-react";
import { z } from "zod";
import { PhotoPage } from "@/photos/page.tsx";

export const Route = createFileRoute("/_app/favourites")({
  validateSearch: z.object({ photo: z.string().optional() }),
  component: Favourites,
});

function Favourites() {
  const { photo } = Route.useSearch();
  return (
    <PhotoPage
      filter="favourites"
      // A selection, not an archive: no months, and a rhythm of tall and
      // short rows so the best ones get room.
      variant="editorial"
      title={
        <span className="inline-flex items-center gap-[0.3em]">
          Favourites
          <Heart className="size-[0.62em] fill-current text-tag-red-ink" />
        </span>
      }
      lead="The ones worth coming back to."
      empty={{ icon: Heart, title: "Nothing marked yet", description: "Press the heart on a photo to keep it here.", seed: 23 }}
      open={photo}
    />
  );
}
