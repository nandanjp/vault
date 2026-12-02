import { useLocation } from "@tanstack/react-router";
import { Menu, Upload } from "lucide-react";
import type { ShellControls } from "@/ui/app-shell.tsx";
import { Button } from "@/ui/button.tsx";
import { Tooltip } from "@/ui/tooltip.tsx";
import { openUpload } from "@/uploads/modal-store.ts";
import { destinationFor } from "./sidebar.tsx";

export function Topbar({ sidebarOpen, openSidebar }: ShellControls) {
  const { pathname } = useLocation();

  return (
    <header className="flex h-11 items-center gap-1 px-3">
      {!sidebarOpen && (
        <Tooltip content="Open sidebar" shortcut="⌘\" side="right">
          <Button variant="ghost" size="icon-sm" aria-label="Open sidebar" onClick={openSidebar}>
            <Menu />
          </Button>
        </Tooltip>
      )}
      <span className="min-w-0 flex-1 truncate px-1 text-sm text-ink">{destinationFor(pathname)?.title}</span>
      {/* The one filled button in the frame: adding photos is what the app is for. */}
      <Button variant="primary" size="sm" onClick={() => openUpload()}>
        <Upload />
        Upload
      </Button>
    </header>
  );
}
