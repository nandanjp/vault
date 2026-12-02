import { useQuery } from "@tanstack/react-query";
import { Link, useLocation, useRouter } from "@tanstack/react-router";
import { BookImage, ChevronsLeft, Globe, Heart, Images, LogOut, Moon, Shapes, Sun, type LucideIcon } from "lucide-react";
import type { ComponentPropsWithoutRef } from "react";
import { albumsQuery, moodsQuery } from "@/collections/api.ts";
import { useSignOut } from "@/lib/session.ts";
import { useTheme } from "@/lib/theme.ts";
import { ColourPicker } from "./colour-picker.tsx";
import { Wordmark } from "./logo.tsx";
import { SidebarFrame, type ShellControls } from "@/ui/app-shell.tsx";
import { Button } from "@/ui/button.tsx";
import { NavTree, type NavNode } from "@/ui/nav-tree.tsx";
import { Tooltip } from "@/ui/tooltip.tsx";

export const DESTINATIONS: NavNode[] = [
  { id: "library", title: "Library", href: "/library", icon: Images },
  { id: "favourites", title: "Favourites", href: "/favourites", icon: Heart },
  { id: "albums", title: "Albums", href: "/albums", icon: BookImage },
  { id: "moods", title: "Moods", href: "/moods", icon: Shapes },
  { id: "front-page", title: "Front page", href: "/front-page", icon: Globe },
];

export const destinationFor = (pathname: string): NavNode | undefined =>
  DESTINATIONS.find((d) => pathname === d.href || pathname.startsWith(`${d.href}/`));

// NavTree speaks `href`; the router's Link speaks `to`.
function NavLink({ href, ...props }: ComponentPropsWithoutRef<"a">) {
  return <Link to={href} {...props} />;
}

function FooterAction({ icon: Icon, onClick, children }: { icon: LucideIcon; onClick: () => void; children: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex h-[30px] w-full items-center gap-1.5 rounded-control px-2 text-sm font-medium text-ink-secondary transition-colors duration-100 hover:bg-tint-hover"
    >
      <span className="flex size-5 items-center justify-center">
        <Icon className="size-4" />
      </span>
      {children}
    </button>
  );
}

export function Sidebar({ closeSidebar }: ShellControls) {
  const { pathname } = useLocation();
  const router = useRouter();
  const { theme, toggle } = useTheme();
  const signOut = useSignOut();

  // Each album and mood is a page of its own, so each gets a line under its kind.
  const albums = useQuery(albumsQuery).data ?? [];
  const moods = useQuery(moodsQuery).data ?? [];
  const under = { albums, moods } as const;
  const nodes = DESTINATIONS.map((node) => {
    const children = under[node.id as keyof typeof under];
    return children === undefined
      ? node
      : { ...node, children: children.map((c) => ({ id: `page:${c.id}`, title: c.title, href: `${node.href}/${c.id}` })) };
  });
  const here = [...albums.map((a) => ({ ...a, href: `/albums/${a.id}` })), ...moods.map((m) => ({ ...m, href: `/moods/${m.id}` }))].find(
    (c) => pathname === c.href,
  );

  return (
    <SidebarFrame
      label="Library"
      header={
        <>
          <Link to="/" className="min-w-0 flex-1 truncate text-sm">
            <Wordmark />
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
        <>
          <ColourPicker />
          <FooterAction icon={theme === "dark" ? Sun : Moon} onClick={toggle}>
            {theme === "dark" ? "Light mode" : "Dark mode"}
          </FooterAction>
          <FooterAction icon={LogOut} onClick={() => signOut.mutate(undefined, { onSuccess: () => router.navigate({ to: "/" }) })}>
            Sign out
          </FooterAction>
        </>
      }
    >
      <div className="mt-1">
        {/* A branch decides whether it starts open when it mounts. Keyed on the
            open page, so arriving at an album or a mood opens its branch. */}
        <NavTree key={here?.id ?? "none"} nodes={nodes} activeId={here !== undefined ? `page:${here.id}` : destinationFor(pathname)?.id} link={NavLink} />
      </div>
    </SidebarFrame>
  );
}
