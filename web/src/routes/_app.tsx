import { createFileRoute, Outlet, useLocation } from "@tanstack/react-router";
import { Sidebar } from "@/shell/sidebar.tsx";
import { Topbar } from "@/shell/topbar.tsx";
import { AppShell } from "@/ui/app-shell.tsx";

// The owner's side of the app. Pathless: it adds the frame, not a URL segment.
export const Route = createFileRoute("/_app")({ component: AppLayout });

function AppLayout() {
  const { pathname } = useLocation();
  return (
    <AppShell routeKey={pathname} sidebar={(c) => <Sidebar {...c} />} topbar={(c) => <Topbar {...c} />}>
      <Outlet />
    </AppShell>
  );
}
