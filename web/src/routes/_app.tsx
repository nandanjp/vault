import { createFileRoute, Outlet, redirect, useLocation } from "@tanstack/react-router";
import { sessionQuery } from "@/lib/session.ts";
import { Sidebar } from "@/shell/sidebar.tsx";
import { Topbar } from "@/shell/topbar.tsx";
import { AppShell } from "@/ui/app-shell.tsx";
import { DropZone } from "@/uploads/drop-zone.tsx";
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
  return (
    <>
      <AppShell routeKey={pathname} sidebar={(c) => <Sidebar {...c} />} topbar={(c) => <Topbar {...c} />}>
        <Outlet />
      </AppShell>
      <DropZone />
      <UploadTray />
    </>
  );
}
