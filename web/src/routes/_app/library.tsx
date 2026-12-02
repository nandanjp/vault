import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { PhotoPage } from "@/photos/page.tsx";

export const Route = createFileRoute("/_app/library")({
  validateSearch: z.object({ photo: z.string().optional() }),
  component: Library,
});

function Library() {
  const { photo } = Route.useSearch();
  return (
    <PhotoPage
      filter="all"
      title="Library"
      lead="Every photo, by the date it was taken."
      emptyNote="No photos yet. Drop some anywhere."
      seed={11}
      open={photo}
    />
  );
}
