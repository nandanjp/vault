import { createFileRoute } from "@tanstack/react-router";
import { EmptyPage } from "@/shell/empty-page.tsx";

export const Route = createFileRoute("/_app/favourites")({
  component: () => <EmptyPage title="Favourites" lead="The ones worth coming back to." note="Nothing marked yet." seed={23} />,
});
