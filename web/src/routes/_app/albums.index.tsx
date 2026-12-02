import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { Images, Plus } from "lucide-react";
import { useState } from "react";
import { albumsQuery } from "@/collections/api.ts";
import { NewCollection } from "@/collections/edit-dialog.tsx";
import { Page, PageHeader } from "@/shell/page.tsx";
import { RoughBox } from "@/sketch/rough.tsx";
import { Button } from "@/ui/button.tsx";

export const Route = createFileRoute("/_app/albums/")({ component: Albums });

function Albums() {
  const albums = useQuery(albumsQuery);
  const navigate = useNavigate();
  const [creating, setCreating] = useState(false);

  return (
    <Page>
      <PageHeader
        title="Albums"
        lead="Photos grouped by a trip, a place or a day."
        actions={
          <Button onClick={() => setCreating(true)}>
            <Plus />
            New album
          </Button>
        }
      />

      {albums.isError ? (
        <p className="mt-10 text-sm text-danger">The albums could not be loaded. Reload the page to try again.</p>
      ) : albums.isPending ? null : albums.data.length === 0 ? (
        <RoughBox pen={{ seed: 37, stroke: "var(--ink-tertiary)", dashed: true }} className="mt-2">
          <p className="px-6 py-16 text-center font-hand text-2xl text-ink-secondary">No albums yet. Start one with New album.</p>
        </RoughBox>
      ) : (
        <ul className="mt-4 grid grid-cols-[repeat(auto-fill,minmax(17rem,1fr))] gap-x-8 gap-y-12">
          {albums.data.map((album, index) => (
            <li key={album.id}>
              <Link to="/albums/$albumId" params={{ albumId: album.id }} className="group block outline-offset-8">
                {/* A stack of prints: two sheets behind the cover, each turned a
                    little, which straighten and spread when the stack is hovered. */}
                <div className="relative aspect-[4/3]">
                  <span
                    aria-hidden
                    className="absolute inset-0 rounded-[14px] bg-surface-overlay shadow-md transition-transform duration-200 ease-out-notion group-hover:rotate-[5deg]"
                    style={{ transform: `rotate(${index % 2 === 0 ? 3.2 : -3.2}deg) translateY(2px)` }}
                  />
                  <span
                    aria-hidden
                    className="absolute inset-0 rounded-[14px] bg-surface-overlay shadow-md transition-transform duration-200 ease-out-notion group-hover:-rotate-[3deg]"
                    style={{ transform: `rotate(${index % 2 === 0 ? -1.8 : 1.8}deg)` }}
                  />
                  <div className="relative h-full overflow-hidden rounded-[14px] bg-surface-sunken shadow-md transition-transform duration-200 ease-out-notion group-hover:-translate-y-1">
                    {album.coverPhotoId !== null ? (
                      <img src={`/media/${album.coverPhotoId}/medium`} alt="" loading="lazy" className="h-full w-full object-cover" />
                    ) : (
                      <span className="flex h-full w-full items-center justify-center text-ink-disabled">
                        <Images className="size-7" />
                      </span>
                    )}
                  </div>
                </div>
                <p className="mt-4 truncate text-h3 text-ink">{album.title}</p>
                <p className="text-sm text-ink-tertiary">
                  {album.count === 0 ? "Empty" : `${album.count.toLocaleString()} photo${album.count === 1 ? "" : "s"}`}
                </p>
              </Link>
            </li>
          ))}
        </ul>
      )}

      {/* Straight into it: an empty album's next step is adding photos. */}
      <NewCollection kind="album" open={creating} onOpenChange={setCreating} onCreated={(id) => void navigate({ to: "/albums/$albumId", params: { albumId: id } })} />
    </Page>
  );
}
