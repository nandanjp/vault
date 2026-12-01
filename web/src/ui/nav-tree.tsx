import { ChevronRight, FileText, type LucideIcon } from "lucide-react";
import { useState, type ElementType } from "react";
import { cn } from "@/lib/utils.ts";

export type NavNode = { id: string; title: string; href: string; icon?: LucideIcon; children?: NavNode[] };

// Each entry keeps one of the nine tag colours for its icon, picked from its id, so
// a sidebar has some colour and an entry is recognisable by more than its name.
const ICON_COLORS = [
    "text-tag-gray-ink", "text-tag-brown-ink", "text-tag-orange-ink", "text-tag-yellow-ink", "text-tag-green-ink",
    "text-tag-blue-ink", "text-tag-purple-ink", "text-tag-pink-ink", "text-tag-red-ink",
];
function iconColor(id: string): string {
    let hash = 0;
    for (const ch of id) hash = (hash * 31 + ch.charCodeAt(0)) | 0;
    return ICON_COLORS[Math.abs(hash) % ICON_COLORS.length]!;
}

const holds = (node: NavNode, id: string): boolean => (node.children ?? []).some((c) => c.id === id || holds(c, id));

function Row({ node, depth, activeId, link: Link }: { node: NavNode; depth: number; activeId?: string; link: ElementType }) {
    const children = node.children ?? [];
    const [open, setOpen] = useState(activeId !== undefined && holds(node, activeId));
    const current = node.id === activeId;
    const Icon = node.icon ?? FileText;

    return (
        <li>
            <div
                className={cn(
                    "group flex h-[30px] items-center rounded-control pr-2 text-sm font-medium transition-colors duration-100",
                    current ? "bg-accent-tint text-accent-text" : "text-ink-secondary hover:bg-tint-hover",
                )}
                style={{ paddingLeft: 8 + depth * 16 }}
            >
                {/* The icon slot doubles as the toggle: on hover a parent's icon gives way
                    to its chevron, as in Notion. */}
                <span className="relative mr-1.5 flex size-5 shrink-0 items-center justify-center">
                    <Icon className={cn("size-4", iconColor(node.id), children.length > 0 && "group-hover:opacity-0")} />
                    {children.length > 0 && (
                        <button
                            type="button"
                            aria-label={open ? `Collapse ${node.title}` : `Expand ${node.title}`}
                            aria-expanded={open}
                            onClick={() => setOpen(!open)}
                            className="affordance absolute inset-0 flex items-center justify-center rounded-[3px] hover:bg-tint-active"
                        >
                            <ChevronRight className={cn("size-3.5 transition-transform duration-100", open && "rotate-90")} />
                        </button>
                    )}
                </span>
                <Link href={node.href} aria-current={current ? "page" : undefined} className="flex h-full min-w-0 flex-1 items-center outline-offset-[-2px]">
                    <span className="truncate">{node.title}</span>
                </Link>
            </div>
            {children.length > 0 && open && <NavTree nodes={children} depth={depth + 1} activeId={activeId} link={Link} />}
        </li>
    );
}

/* A sidebar's tree of destinations. The entry matching `activeId` is highlighted
   in the accent, and its ancestors start open. Pass your router's link as `link`.

   Put the tree inside something that is not itself a `group`, or use a named group
   there: the rows use `group` to reveal their chevrons. */
export function NavTree({
    nodes,
    activeId,
    depth = 0,
    link = "a",
}: {
    nodes: NavNode[];
    activeId?: string;
    depth?: number;
    link?: ElementType;
}) {
    return (
        <ul className="flex flex-col gap-px">
            {nodes.map((node) => (
                <Row key={node.id} node={node} depth={depth} activeId={activeId} link={link} />
            ))}
        </ul>
    );
}
