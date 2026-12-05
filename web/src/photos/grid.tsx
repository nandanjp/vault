import { useInfiniteQuery } from "@tanstack/react-query";
import { useVirtualizer } from "@tanstack/react-virtual";
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { photosQuery, type Filter, type Photo } from "./api.ts";
import { editorialRhythm, GAP, layOut, rowHeightFor } from "./layout.ts";
import type { Selection } from "@kujoforall/paper-ui/hooks/use-selection";
import { Tile } from "./tile.tsx";
import { Page, PageHeader } from "@kujoforall/paper-ui";
import { Loading, LoadFailed } from "@/shell/states.tsx";

const photosWord = (n: number): string => `${n.toLocaleString()} photo${n === 1 ? "" : "s"}`;

/* The timeline: every photo, newest first, under the month it was taken.
   Only the rows near the viewport exist in the page, so a library of
   thousands scrolls like one of dozens. */
export function PhotoGrid({
  filter,
  variant = "timeline",
  title,
  lead,
  note,
  empty,
  actions,
  selection,
  children,
}: {
  filter: Filter;
  /** "timeline" is the archive, by month. "editorial" is a selection, laid out with a rhythm and no dates. */
  variant?: "timeline" | "editorial";
  title: ReactNode;
  lead: string;
  /** A standing remark under the heading, whatever the grid holds. */
  note?: ReactNode;
  /** Shown in place of the grid when there is nothing to show. */
  empty: ReactNode;
  /** Buttons beside the heading; handed the loaded photos. */
  actions?: (photos: Photo[]) => ReactNode;
  /** Set while photos are being picked. */
  selection?: Selection | null;
  /** The lightbox; handed the loaded photos so it can step through them. */
  children: (photos: Photo[]) => ReactNode;
}) {
  const query = useInfiniteQuery(photosQuery(filter));
  const photos = useMemo(() => query.data?.pages.flatMap((page) => page.photos) ?? [], [query.data]);
  const total = query.data?.pages[0]?.total;

  const list = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  // The shell's <main> is what scrolls; the list sits some way down inside it.
  const [scroller, setScroller] = useState<HTMLElement | null>(null);
  const [offset, setOffset] = useState(0);

  useLayoutEffect(() => {
    const el = list.current;
    if (el === null) return;
    const main = el.closest("main");
    setScroller(main);
    const measure = () => {
      setWidth(el.clientWidth);
      if (main !== null) setOffset(el.getBoundingClientRect().top - main.getBoundingClientRect().top + main.scrollTop);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [photos.length === 0]);

  const lines = useMemo(
    () => (variant === "editorial" ? layOut(photos, width, editorialRhythm(width), false) : layOut(photos, width, rowHeightFor(width))),
    [photos, width, variant],
  );

  const virtual = useVirtualizer({
    count: lines.length,
    getScrollElement: () => scroller,
    estimateSize: (index) => lines[index]!.height,
    getItemKey: (index) => lines[index]!.key,
    scrollMargin: offset,
    overscan: 6,
  });
  // Sizes come from the layout, not from measurement, so a new layout has to
  // be announced.
  useEffect(() => virtual.measure(), [lines, virtual]);

  const rows = virtual.getVirtualItems();
  const lastShown = rows.at(-1)?.index ?? 0;
  const { hasNextPage, isFetchingNextPage, fetchNextPage } = query;
  useEffect(() => {
    if (hasNextPage && !isFetchingNextPage && lastShown >= lines.length - 8) void fetchNextPage();
  }, [lastShown, lines.length, hasNextPage, isFetchingNextPage, fetchNextPage]);

  return (
    <Page>
      <PageHeader title={title} lead={total !== undefined && total > 0 ? photosWord(total) : lead} note={note} actions={photos.length > 0 ? actions?.(photos) : undefined} />

      {query.isError ? (
        <LoadFailed what="The photos" error={query.error} retry={() => void query.refetch()} />
      ) : query.isPending ? (
        <Loading />
      ) : photos.length === 0 ? (
        empty
      ) : (
        <div ref={list} className="relative" style={{ height: virtual.getTotalSize() }}>
          {rows.map((row) => {
            const line = lines[row.index]!;
            return (
              <div
                key={row.key}
                className="absolute top-0 left-0 w-full"
                style={{ height: row.size, transform: `translateY(${row.start - virtual.options.scrollMargin}px)` }}
              >
                {line.kind === "month" ? (
                  <h2 className="flex h-full items-end pb-2 text-h3 text-ink">{line.label}</h2>
                ) : (
                  <div className="flex" style={{ gap: GAP }}>
                    {line.cells.map((cell) => (
                      <Tile key={cell.photo.id} photo={cell.photo} width={cell.width} height={line.height - GAP} selection={selection} />
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {children(photos)}
    </Page>
  );
}
