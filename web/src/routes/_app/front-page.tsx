import { createFileRoute, Link } from "@tanstack/react-router";
import { z } from "zod";
import { PhotoPage } from "@/photos/page.tsx";

export const Route = createFileRoute("/_app/front-page")({
  validateSearch: z.object({ photo: z.string().optional() }),
  component: FrontPage,
});

/* Everything a stranger can see, in one place, so it never has to be worked
   out by looking for badges in the library. */
function FrontPage() {
  const { photo } = Route.useSearch();
  return (
    <PhotoPage
      filter="public"
      title="Front page"
      lead="What anyone can see."
      note={
        <>
          Shown to anyone on{" "}
          <Link to="/" className="underline decoration-ink-tertiary underline-offset-2 hover:text-ink-secondary">
            the front page
          </Link>
          , most recently added first. Visitors get the picture and the month it was taken, never the original file.
        </>
      }
      emptyNote="Nothing is public. Open a photo and press the globe."
      seed={61}
      open={photo}
    />
  );
}
