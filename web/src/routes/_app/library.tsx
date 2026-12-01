import { createFileRoute } from "@tanstack/react-router";
import { EmptyPage } from "@/shell/empty-page.tsx";

export const Route = createFileRoute("/_app/library")({
  component: () => <EmptyPage title="Library" lead="Every photo, by the date it was taken." note="No photos yet." seed={11} />,
});
