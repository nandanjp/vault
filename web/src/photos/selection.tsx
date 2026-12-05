import { useQuery } from "@tanstack/react-query";
import { FolderPlus, Globe, Heart, Trash2 } from "lucide-react";
import { MOOD_LIMIT } from "../../../src/collections/limits.ts";
import { albumsQuery, moodsQuery, useAddToCollection, type Collection } from "@/collections/api.ts";
import { Button, DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuTrigger, SelectionBar as KitSelectionBar, useConfirm, useToast } from "@kujoforall/paper-ui";
import type { Selection } from "@kujoforall/paper-ui/hooks/use-selection";
import { useBulk } from "./api.ts";

/* What can be done to the photos picked: the kit's SelectionBar (centred over
   the page, clear of the sidebar), with this app's actions. Picking is the kit's
   useSelection, used by the page. */
export function SelectionBar({ selection, onDone }: { selection: Selection; onDone: () => void }) {
  const ids = [...selection.ids];
  const n = ids.length;
  const { patch, remove } = useBulk();
  const add = useAddToCollection();
  const albums = useQuery(albumsQuery);
  const moods = useQuery(moodsQuery);
  const confirm = useConfirm();
  const toast = useToast();
  const busy = patch.isPending || remove.isPending || add.isPending;
  const photos = `${n} photo${n === 1 ? "" : "s"}`;

  const deleteAll = async () => {
    const yes = await confirm({
      title: `Delete ${photos}?`,
      description: "They and their original files are removed from the server. This cannot be undone.",
      confirmLabel: `Delete ${photos}`,
      danger: true,
    });
    if (!yes) return;
    remove.mutate(ids, {
      onSuccess: onDone,
      onError: (error) => toast({ tone: "error", message: `${error.message}. Nothing was deleted.`, action: { label: "Try again", onAction: deleteAll } }),
    });
  };

  const item = (collection: Collection) => {
    const room = collection.kind === "mood" ? MOOD_LIMIT - collection.count : Infinity;
    return (
      <DropdownMenuItem key={collection.id} disabled={n > room} onSelect={() => add.mutate({ id: collection.id, photoIds: ids }, { onSuccess: onDone })}>
        <span className="min-w-0 flex-1 truncate">{collection.title}</span>
        {collection.kind === "mood" && <span className="text-caption text-ink-tertiary tabular-nums">{n > room ? `Room for ${room}` : `${collection.count} of ${MOOD_LIMIT}`}</span>}
      </DropdownMenuItem>
    );
  };

  return (
    <KitSelectionBar count={n} noun="photo" empty="Pick some photos" onDone={onDone}>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="sm" disabled={n === 0 || busy}>
            <FolderPlus />
            Add to
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent side="top" align="center" className="max-h-80 w-60 overflow-y-auto">
          {albums.data?.length === 0 && moods.data?.length === 0 && <p className="px-2 py-1.5 text-sm text-ink-tertiary">No albums or moods yet.</p>}
          {albums.data !== undefined && albums.data.length > 0 && <DropdownMenuLabel>Albums</DropdownMenuLabel>}
          {albums.data?.map(item)}
          {moods.data !== undefined && moods.data.length > 0 && <DropdownMenuLabel>Moods</DropdownMenuLabel>}
          {moods.data?.map(item)}
        </DropdownMenuContent>
      </DropdownMenu>
      <Button variant="ghost" size="sm" disabled={n === 0 || busy} onClick={() => patch.mutate({ ids, change: { favourite: true } }, { onSuccess: onDone })}>
        <Heart />
        Favourite
      </Button>
      <Button variant="ghost" size="sm" disabled={n === 0 || busy} onClick={() => patch.mutate({ ids, change: { public: true } }, { onSuccess: onDone })}>
        <Globe />
        Front page
      </Button>
      <Button variant="danger-ghost" size="sm" disabled={n === 0 || busy} onClick={deleteAll}>
        <Trash2 />
        Delete
      </Button>
    </KitSelectionBar>
  );
}
