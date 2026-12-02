import { createFileRoute } from "@tanstack/react-router";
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
      title="Favourites"
      lead="The ones worth coming back to."
      emptyNote="Nothing marked yet. Press the heart on a photo."
      seed={23}
      open={photo}
    />
  );
}
