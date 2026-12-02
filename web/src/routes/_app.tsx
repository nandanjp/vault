import { useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Outlet, redirect, useLocation } from "@tanstack/react-router";
import { useEffect } from "react";
import { invalidatePhotoLists } from "@/photos/api.ts";
import { sessionQuery } from "@/lib/session.ts";
import { Sidebar } from "@/shell/sidebar.tsx";
import { Topbar } from "@/shell/topbar.tsx";
import { AppShell } from "@/ui/app-shell.tsx";
import { DropZone } from "@/uploads/drop-zone.tsx";
import { onPhotoSettled } from "@/uploads/store.ts";
import { UploadDialog } from "@/uploads/modal.tsx";
import { UploadTray } from "@/uploads/tray.tsx";

// The owner's side of the app. Pathless: it adds the frame, not a URL segment.
export const Route = createFileRoute("/_app")({
  // A courtesy, not the access control: the server refuses the data either way.
  beforeLoad: async ({ context, location }) => {
    const session = await context.queryClient.ensureQueryData(sessionQuery);
    if (!session.owner) throw redirect({ to: "/login", search: { next: location.href } });
  },
  component: AppLayout,
});

function AppLayout() {
  const { pathname } = useLocation();
  const queryClient = useQueryClient();

  // An upload that lands or finishes processing changes what the lists hold.
  // A batch settles in bursts, so the refetch waits for a quiet moment.
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const off = onPhotoSettled(() => {
      clearTimeout(timer);
      timer = setTimeout(() => void invalidatePhotoLists(queryClient), 400);
    });
    return () => {
      off();
      clearTimeout(timer);
    };
  }, [queryClient]);

  return (
    <>
      <AppShell routeKey={pathname} sidebar={(c) => <Sidebar {...c} />} topbar={(c) => <Topbar {...c} />}>
        <Outlet />
      </AppShell>
      <DropZone />
      <UploadTray />
      <UploadDialog />
    </>
  );
}
