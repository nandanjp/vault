import { queryOptions, useMutation, useQueryClient } from "@tanstack/react-query";
import type { InferResponseType } from "hono/client";
import { api } from "@/lib/api.ts";

export type Album = InferResponseType<typeof api.collections.$get, 200>["collections"][number];
export type AlbumDetail = InferResponseType<(typeof api.collections)[":id"]["$get"], 200>;

/** Everything about collections is cached under this, so one call refreshes it all. */
export const COLLECTIONS = ["collections"] as const;

/** Throws on anything but success, so a mutation's error state means what it says. */
function must<T extends { ok: boolean; status: number }>(res: T, what: string): T {
  if (!res.ok) throw new Error(`${what} answered ${res.status}`);
  return res;
}

export const albumsQuery = queryOptions({
  queryKey: [...COLLECTIONS, "list", "album"],
  queryFn: async () => {
    const res = await api.collections.$get({ query: { kind: "album" } });
    if (!res.ok) throw new Error(`albums answered ${res.status}`);
    return (await res.json()).collections;
  },
});

export const albumQuery = (id: string) =>
  queryOptions({
    queryKey: [...COLLECTIONS, "detail", id],
    queryFn: async () => {
      const res = await api.collections[":id"].$get({ param: { id } });
      if (!res.ok) throw new Error(`album answered ${res.status}`);
      return res.json();
    },
    retry: false,
  });

/** Most changes touch both the album and the list that summarises it; re-read both. */
function useAlbumMutation<V>(mutationFn: (variables: V) => Promise<unknown>) {
  const queryClient = useQueryClient();
  return useMutation({ mutationFn, onSettled: () => queryClient.invalidateQueries({ queryKey: COLLECTIONS }) });
}

export const useCreateAlbum = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (title: string) => {
      const res = await api.collections.$post({ json: { kind: "album", title } });
      if (!res.ok) throw new Error(`create album answered ${res.status}`);
      return res.json();
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: COLLECTIONS }),
  });
};

export const useUpdateAlbum = (id: string) =>
  useAlbumMutation(async (changes: { title?: string; description?: string; coverPhotoId?: string | null }) =>
    must(await api.collections[":id"].$patch({ param: { id }, json: changes }), "update album"),
  );

/**
 * `onDeleted` runs here and not as a callback to mutate(): the page showing
 * the album unmounts as soon as it is gone, and callbacks given to mutate()
 * are dropped when their component unmounts.
 */
export function useDeleteAlbum(id: string, onDeleted: () => void) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => must(await api.collections[":id"].$delete({ param: { id } }), "delete album"),
    onSuccess: () => {
      onDeleted();
      // Forgotten, not re-read: asking again would only fetch a 404.
      queryClient.removeQueries({ queryKey: albumQuery(id).queryKey });
      return queryClient.invalidateQueries({ queryKey: [...COLLECTIONS, "list"] });
    },
  });
}

/** Takes the album id per call, because the lightbox adds to whichever album is picked. */
export const useAddToAlbum = () =>
  useAlbumMutation(async ({ id, photoIds }: { id: string; photoIds: string[] }) =>
    must(await api.collections[":id"].photos.$post({ param: { id }, json: { photoIds } }), "add to album"),
  );

export const useRemoveFromAlbum = (id: string) =>
  useAlbumMutation(async (photoIds: string[]) =>
    must(await api.collections[":id"].photos.$delete({ param: { id }, json: { photoIds } }), "remove from album"),
  );

/** The new order shows at once; the server is told afterwards. */
export function useReorderAlbum(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (photoIds: string[]) => must(await api.collections[":id"].order.$put({ param: { id }, json: { photoIds } }), "reorder album"),
    onMutate: (photoIds) => {
      queryClient.setQueryData(albumQuery(id).queryKey, (album) => {
        if (album === undefined) return album;
        const byId = new Map(album.photos.map((photo) => [photo.id, photo]));
        return { ...album, photos: photoIds.flatMap((photoId) => byId.get(photoId) ?? []) };
      });
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: COLLECTIONS }),
  });
}
