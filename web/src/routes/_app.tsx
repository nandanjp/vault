import { useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Outlet, redirect, useLocation } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { invalidatePhotoLists } from "@/photos/api.ts";
import { sessionQuery } from "@/lib/session.ts";
import { AppSidebar, destinationFor } from "@/shell/sidebar.tsx";
import { openUpload } from "@/uploads/modal-store.ts";
import { Button, HeaderBar, SidebarInset, SidebarProvider, SidebarTrigger, ThemeToggle, useSpotlightShortcut } from "@kujoforall/paper-ui";
import { JumpTo } from "@/shell/jump-to.tsx";
import { Upload } from "lucide-react";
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
  const [jumping, setJumping] = useState(false);
  useSpotlightShortcut(() => setJumping((open) => !open));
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
      {/* The kit's sidebar app: the column collapses with ⌘\ and is a drawer on a phone. */}
      <SidebarProvider storageKey="vault-sidebar">
        <AppSidebar onSearch={() => setJumping(true)} />
        <SidebarInset>
          <HeaderBar
            end={
              <>
                <ThemeToggle />
                {/* The one filled button in the frame: adding photos is what the app is for. */}
                <Button variant="primary" size="sm" onClick={() => openUpload()}>
                  <Upload />
                  Upload
                </Button>
              </>
            }
          >
            <SidebarTrigger />
            <span className="min-w-0 flex-1 truncate px-1 text-sm text-ink">{destinationFor(pathname)?.title}</span>
          </HeaderBar>
          {/* Each page rises in as it arrives (the kit's rise-in), as in endgame and
              medialogue. Keyed by the path, so a new page plays it and opening a photo
              (the same path, with ?photo) does not. */}
          <div key={pathname} className="animate-rise-in">
            <Outlet />
          </div>
        </SidebarInset>
      </SidebarProvider>
      <JumpTo open={jumping} onOpenChange={setJumping} />
      <DropZone />
      <UploadTray />
      <UploadDialog />
    </>
  );
}
