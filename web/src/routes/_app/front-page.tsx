import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ArrowLeftToLine, ArrowRightToLine } from "lucide-react";
import { z } from "zod";
import { AlbumGrid } from "@/collections/album-grid.tsx";
import { frontPageQuery, useArrangeFrontPage } from "@/photos/api.ts";
import { Lightbox } from "@/photos/lightbox.tsx";
import { Page, PageHeader } from "@/shell/page.tsx";
import { RoughBox } from "@/sketch/rough.tsx";
import { Button } from "@/ui/button.tsx";
import { Tooltip } from "@/ui/tooltip.tsx";

export const Route = createFileRoute("/_app/front-page")({
  validateSearch: z.object({ photo: z.string().optional() }),
  component: FrontPage,
});

/* Everything a stranger can see, in the order they see it, so it never has to
   be worked out by looking for badges in the library. The order here is the
   order there: the first photos are the top of the pile and the top of the
   board. */
function FrontPage() {
  const { photo: open } = Route.useSearch();
  const navigate = useNavigate();
  const query = useQuery(frontPageQuery);
  const arrange = useArrangeFrontPage();
  const photos = query.data?.photos ?? [];

  const show = (id: string) => void navigate({ to: ".", search: (prev) => ({ ...prev, photo: id }), replace: true });
  const close = () => void navigate({ to: ".", search: (prev) => ({ ...prev, photo: undefined }), viewTransition: true });
  const move = (photoId: string, by: -1 | 1) => {
    const ids = photos.map((p) => p.id);
    const at = ids.indexOf(photoId);
    const to = at + by;
    if (at === -1 || to < 0 || to >= ids.length) return;
    [ids[at], ids[to]] = [ids[to]!, ids[at]!];
    arrange.mutate(ids);
  };

  return (
    <Page>
      <PageHeader
        title="Front page"
        lead={photos.length > 0 ? `${photos.length.toLocaleString()} photo${photos.length === 1 ? "" : "s"}, for anyone` : "What anyone can see."}
        note={
          <>
            Shown on{" "}
            <Link to="/" className="underline decoration-ink-tertiary underline-offset-2 hover:text-ink-secondary">
              the front page
            </Link>{" "}
            in this order. Drag a photo to move it; the first ones lie on top of the pile. Visitors get the picture and the month it was taken,
            never the original file.
          </>
        }
        actions={
          <Button asChild>
            <Link to="/">View it</Link>
          </Button>
        }
      />

      {query.isError ? (
        <p className="mt-10 text-sm text-danger">The front page could not be loaded. Reload to try again.</p>
      ) : query.isPending ? null : photos.length === 0 ? (
        <RoughBox pen={{ seed: 61, stroke: "var(--ink-tertiary)", dashed: true }} className="mt-2">
          <p className="px-6 py-16 text-center font-hand text-2xl text-ink-secondary">Nothing is public. Open a photo and press the globe.</p>
        </RoughBox>
      ) : (
        <AlbumGrid photos={photos} onReorder={(ids) => arrange.mutate(ids)} />
      )}

      {open !== undefined && (
        <Lightbox
          id={open}
          photos={photos}
          onShow={show}
          onClose={close}
          actions={(photo) => {
            const at = photos.findIndex((p) => p.id === photo.id);
            if (at === -1) return null;
            return (
              <>
                <Tooltip content="Move earlier on the front page" side="bottom">
                  <Button variant="ghost" size="icon" aria-label="Move earlier on the front page" disabled={at === 0} onClick={() => move(photo.id, -1)}>
                    <ArrowLeftToLine />
                  </Button>
                </Tooltip>
                <Tooltip content="Move later on the front page" side="bottom">
                  <Button variant="ghost" size="icon" aria-label="Move later on the front page" disabled={at === photos.length - 1} onClick={() => move(photo.id, 1)}>
                    <ArrowRightToLine />
                  </Button>
                </Tooltip>
              </>
            );
          }}
        />
      )}
    </Page>
  );
}
