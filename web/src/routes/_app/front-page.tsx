import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ArrowLeftToLine, ArrowRightToLine, Globe } from "lucide-react";
import { z } from "zod";
import { AlbumGrid } from "@/collections/album-grid.tsx";
import { frontPageQuery, useArrangeFrontPage } from "@/photos/api.ts";
import { Lightbox } from "@/photos/lightbox.tsx";
import { Button, Page, PageHeader, Tooltip } from "@kujoforall/paper-ui";
import { Empty, Loading, LoadFailed } from "@/shell/states.tsx";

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
        <LoadFailed what="The front page" error={query.error} retry={() => void query.refetch()} />
      ) : query.isPending ? (
        <Loading />
      ) : photos.length === 0 ? (
        <Empty icon={Globe} title="Nothing is public" description="Open a photo and press the globe to put it on the front page." seed={61} />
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
