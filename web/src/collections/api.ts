import { queryOptions, useMutation, useQueryClient } from "@tanstack/react-query";
import type { InferResponseType } from "hono/client";
import { api } from "@/lib/api.ts";

/** An album or a mood, as the lists show it. */
export type Collection = InferResponseType<typeof api.collections.$get, 200>["collections"][number];
export type Kind = Collection["kind"];
export type CollectionDetail = InferResponseType<(typeof api.collections)[":id"]["$get"], 200>;

/** Everything about collections is cached under this, so one call refreshes it all. */
export const COLLECTIONS = ["collections"] as const;

/** Throws on anything but success, so a mutation's error state means what it says. */
function must<T extends { ok: boolean; status: number }>(res: T, what: string): T {
  if (!res.ok) throw new Error(`${what} answered ${res.status}`);
  return res;
}

const listQuery = (kind: Kind) =>
  queryOptions({
    queryKey: [...COLLECTIONS, "list", kind],
    queryFn: async () => {
      const res = await api.collections.$get({ query: { kind } });
      if (!res.ok) throw new Error(`${kind}s answered ${res.status}`);
      return (await res.json()).collections;
    },
  });

export const albumsQuery = listQuery("album");
export const moodsQuery = listQuery("mood");

export const collectionQuery = (id: string) =>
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
function useCollectionMutation<V>(mutationFn: (variables: V) => Promise<unknown>) {
  const queryClient = useQueryClient();
  return useMutation({ mutationFn, onSettled: () => queryClient.invalidateQueries({ queryKey: COLLECTIONS }) });
}

export const useCreateCollection = (kind: Kind) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (title: string) => {
      const res = await api.collections.$post({ json: { kind, title } });
      if (!res.ok) throw new Error(`create ${kind} answered ${res.status}`);
      return res.json();
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: COLLECTIONS }),
  });
};

export const useUpdateCollection = (id: string) =>
  useCollectionMutation(async (changes: { title?: string; description?: string; coverPhotoId?: string | null }) =>
    must(await api.collections[":id"].$patch({ param: { id }, json: changes }), "update album"),
  );

/**
 * `onDeleted` runs here and not as a callback to mutate(): the page showing
 * the album unmounts as soon as it is gone, and callbacks given to mutate()
 * are dropped when their component unmounts.
 */
export function useDeleteCollection(id: string, onDeleted: () => void) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => must(await api.collections[":id"].$delete({ param: { id } }), "delete album"),
    onSuccess: () => {
      onDeleted();
      // Forgotten, not re-read: asking again would only fetch a 404.
      queryClient.removeQueries({ queryKey: collectionQuery(id).queryKey });
      return queryClient.invalidateQueries({ queryKey: [...COLLECTIONS, "list"] });
    },
  });
}

/** Takes the album id per call, because the lightbox adds to whichever album is picked. */
export const useAddToCollection = () =>
  useCollectionMutation(async ({ id, photoIds }: { id: string; photoIds: string[] }) =>
    must(await api.collections[":id"].photos.$post({ param: { id }, json: { photoIds } }), "add photos"),
  );

export const useRemoveFromCollection = (id: string) =>
  useCollectionMutation(async (photoIds: string[]) =>
    must(await api.collections[":id"].photos.$delete({ param: { id }, json: { photoIds } }), "remove from album"),
  );

/** The new order shows at once; the server is told afterwards. */
export function useReorderCollection(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (photoIds: string[]) => must(await api.collections[":id"].order.$put({ param: { id }, json: { photoIds } }), "reorder album"),
    onMutate: (photoIds) => {
      queryClient.setQueryData(collectionQuery(id).queryKey, (album) => {
        if (album === undefined) return album;
        const byId = new Map(album.photos.map((photo) => [photo.id, photo]));
        return { ...album, photos: photoIds.flatMap((photoId) => byId.get(photoId) ?? []) };
      });
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: COLLECTIONS }),
  });
}

/** One photo out of a full mood and another into its place: removed, added, then put where the first was, so the board keeps its emphasis. */
export const useSwapInCollection = (id: string) =>
  useCollectionMutation(async ({ out, into, order }: { out: string; into: string; order: string[] }) => {
    must(await api.collections[":id"].photos.$delete({ param: { id }, json: { photoIds: [out] } }), "remove from mood");
    must(await api.collections[":id"].photos.$post({ param: { id }, json: { photoIds: [into] } }), "add to mood");
    must(await api.collections[":id"].order.$put({ param: { id }, json: { photoIds: order.map((p) => (p === out ? into : p)) } }), "reorder mood");
  });
