import { createFileRoute } from "@tanstack/react-router";
import { EmptyPage } from "@/shell/empty-page.tsx";

export const Route = createFileRoute("/_app/moods")({
  component: () => <EmptyPage title="Moods" lead="Ten photos that share a feeling." note="No moods yet." seed={41} />,
});
