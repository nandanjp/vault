import { queryOptions } from "@tanstack/react-query";
import type { InferResponseType } from "hono/client";
import { api } from "@/lib/api.ts";

export type PublicPhoto = InferResponseType<typeof api.public.photos.$get, 200>["photos"][number];

/** What anyone may see: the photos the owner has put on the front page. */
export const publicPhotosQuery = queryOptions({
  queryKey: ["public-photos"],
  queryFn: async () => {
    const res = await api.public.photos.$get();
    if (!res.ok) throw new Error(`public photos answered ${res.status}`);
    return (await res.json()).photos;
  },
});

const MONTH = new Intl.DateTimeFormat(undefined, { month: "long", year: "numeric" });

/** "2026-10" → "October 2026", for a polaroid's caption. */
export function monthCaption(photo: PublicPhoto): string {
  if (photo.takenMonth === null) return "";
  const [year, month] = photo.takenMonth.split("-").map(Number) as [number, number];
  return MONTH.format(new Date(year, month - 1, 1));
}
