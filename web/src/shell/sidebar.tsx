import { Link, useLocation } from "@tanstack/react-router";
import { BookImage, ChevronsLeft, Heart, Images, Moon, Shapes, Sun } from "lucide-react";
import type { ComponentPropsWithoutRef } from "react";
import { useTheme } from "@/lib/theme.ts";
import { SidebarFrame, type ShellControls } from "@/ui/app-shell.tsx";
import { Button } from "@/ui/button.tsx";
import { NavTree, type NavNode } from "@/ui/nav-tree.tsx";
import { Tooltip } from "@/ui/tooltip.tsx";

export const DESTINATIONS: NavNode[] = [
  { id: "library", title: "Library", href: "/library", icon: Images },
  { id: "favourites", title: "Favourites", href: "/favourites", icon: Heart },
  { id: "albums", title: "Albums", href: "/albums", icon: BookImage },
  { id: "moods", title: "Moods", href: "/moods", icon: Shapes },
];

export const destinationFor = (pathname: string): NavNode | undefined =>
  DESTINATIONS.find((d) => pathname === d.href || pathname.startsWith(`${d.href}/`));

// NavTree speaks `href`; the router's Link speaks `to`.
function NavLink({ href, ...props }: ComponentPropsWithoutRef<"a">) {
  return <Link to={href} {...props} />;
}

export function Sidebar({ closeSidebar }: ShellControls) {
  const { pathname } = useLocation();
  const { theme, toggle } = useTheme();
  const ThemeIcon = theme === "dark" ? Sun : Moon;

  return (
    <SidebarFrame
      label="Library"
      header={
        <>
          <Link to="/" className="min-w-0 flex-1 truncate text-sm font-semibold text-ink">
            vault
          </Link>
          <Tooltip content="Close sidebar" shortcut="⌘\">
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label="Close sidebar"
              onClick={closeSidebar}
              className="text-ink-tertiary opacity-0 transition-opacity group-hover/sidebar:opacity-100 focus-visible:opacity-100 max-md:opacity-100"
            >
              <ChevronsLeft />
            </Button>
          </Tooltip>
        </>
      }
      footer={
        <button
          type="button"
          onClick={toggle}
          className="flex h-[30px] w-full items-center gap-1.5 rounded-control px-2 text-sm font-medium text-ink-secondary transition-colors duration-100 hover:bg-tint-hover"
        >
          <span className="flex size-5 items-center justify-center">
            <ThemeIcon className="size-4" />
          </span>
          {theme === "dark" ? "Light mode" : "Dark mode"}
        </button>
      }
    >
      <div className="mt-1">
        <NavTree nodes={DESTINATIONS} activeId={destinationFor(pathname)?.id} link={NavLink} />
      </div>
    </SidebarFrame>
  );
}
