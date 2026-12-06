import { useQuery } from "@tanstack/react-query";
import { useRouter } from "@tanstack/react-router";
import { BookImage, Shapes, Upload } from "lucide-react";
import { useMemo } from "react";
import { Spotlight, type SpotlightItem } from "@kujoforall/paper-ui";
import { albumsQuery, moodsQuery } from "@/collections/api.ts";
import { openUpload } from "@/uploads/modal-store.ts";
import { DESTINATIONS } from "./sidebar.tsx";

const UPLOAD = "action:upload";

/* ⌘K: the kit's Spotlight over every page, album and mood, and the one thing
   the app is for (adding photos), as in endgame and medialogue. */
export function JumpTo({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const router = useRouter();
  const albums = useQuery(albumsQuery).data ?? [];
  const moods = useQuery(moodsQuery).data ?? [];

  const items: SpotlightItem[] = useMemo(
    () => [
      ...DESTINATIONS.map((d) => ({ key: d.href, label: d.title, icon: d.icon, group: "Go to" })),
      { key: UPLOAD, label: "Upload photos", icon: Upload, group: "Do", keywords: ["add", "import"] },
      ...albums.map((a) => ({ key: `/albums/${a.id}`, label: a.title, hint: "Album", icon: BookImage, group: "Albums" })),
      ...moods.map((m) => ({ key: `/moods/${m.id}`, label: m.title, hint: "Mood", icon: Shapes, group: "Moods" })),
    ],
    [albums, moods],
  );

  return (
    <Spotlight
      open={open}
      onOpenChange={onOpenChange}
      items={items}
      onPick={(item) => (item.key === UPLOAD ? openUpload() : void router.navigate({ to: item.key }))}
      placeholder="Jump to a page, an album or a mood"
      title="Jump to"
      empty="No page, album or mood by that name."
    />
  );
}
