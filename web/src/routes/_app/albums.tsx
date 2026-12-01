import { createFileRoute } from "@tanstack/react-router";
import { EmptyPage } from "@/shell/empty-page.tsx";

export const Route = createFileRoute("/_app/albums")({
  component: () => <EmptyPage title="Albums" lead="Photos grouped by a trip, a place or a day." note="No albums yet." seed={37} />,
});
