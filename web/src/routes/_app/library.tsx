import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { PhotoPage } from "@/photos/page.tsx";
import { Images } from "lucide-react";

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
      empty={{ icon: Images, title: "No photos yet", description: "Drop some anywhere on the page, or press Upload.", seed: 11 }}
      open={photo}
    />
  );
}
