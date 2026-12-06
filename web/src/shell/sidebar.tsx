import { useQuery } from "@tanstack/react-query";
import { Link, useLocation, useRouter } from "@tanstack/react-router";
import {
  AccentPicker,
  NavTree,
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
  type NavNode,
} from "@kujoforall/paper-ui";
import { BookImage, Globe, Heart, Images, LogOut, Search, Shapes } from "lucide-react";
import { formatShortcut } from "@kujoforall/paper-ui/lib/keys";
import { useEffect, type ComponentPropsWithoutRef } from "react";
import { albumsQuery, moodsQuery } from "@/collections/api.ts";
import { useSignOut } from "@/lib/session.ts";
import { Wordmark } from "./logo.tsx";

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

/* The kit's sidebar (inside the kit's SidebarProvider, in routes/_app): the
   destinations, with each album and mood as a page of its own under its kind,
   the colour theme and sign-out at the foot. A drawer on a phone, closed again
   when a page is chosen. */
export function AppSidebar({ onSearch }: { onSearch: () => void }) {
  const { pathname } = useLocation();
  const router = useRouter();
  const signOut = useSignOut();
  const { setOpenMobile } = useSidebar();
  useEffect(() => setOpenMobile(false), [pathname, setOpenMobile]);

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
    <Sidebar label="Library">
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton asChild tooltip="vault">
              <Link to="/library">
                <Wordmark />
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
          <SidebarMenuItem>
            <SidebarMenuButton tooltip="Search" onClick={onSearch}>
              <Search />
              <span>Search</span>
            </SidebarMenuButton>
            <SidebarMenuBadge className="max-md:hidden">{formatShortcut("mod+k")}</SidebarMenuBadge>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>
      <SidebarContent className="px-2">
        {/* Arriving at an album or a mood opens its branch (the kit's NavTree does
            that itself); branches opened by hand stay open as pages change. */}
        <NavTree nodes={nodes} activeId={here !== undefined ? `page:${here.id}` : destinationFor(pathname)?.id} link={NavLink} />
      </SidebarContent>
      <SidebarFooter>
        <AccentPicker />
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton tooltip="Sign out" onClick={() => signOut.mutate(undefined, { onSuccess: () => router.navigate({ to: "/" }) })}>
              <LogOut />
              <span>Sign out</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
    </Sidebar>
  );
}
