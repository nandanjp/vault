import { useLocation } from "@tanstack/react-router";
import { Menu } from "lucide-react";
import type { ShellControls } from "@/ui/app-shell.tsx";
import { Button } from "@/ui/button.tsx";
import { Tooltip } from "@/ui/tooltip.tsx";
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
      <span className="truncate px-1 text-sm text-ink">{destinationFor(pathname)?.title}</span>
    </header>
  );
}
