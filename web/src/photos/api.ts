import { infiniteQueryOptions, queryOptions, useMutation, useQueryClient, type InfiniteData } from "@tanstack/react-query";
import type { InferResponseType } from "hono/client";
import { api } from "@/lib/api.ts";

type Page = InferResponseType<typeof api.photos.$get, 200>;
export type Photo = Page["photos"][number];
export type Filter = "all" | "favourites" | "public";

/** Every cached list starts with this, so one call reaches all of them. */
const LISTS = ["photos"] as const;
// Albums hold photos too. Spelled out here, not imported, so the two modules
// do not import each other.
const COLLECTIONS = ["collections"] as const;

export const photosQuery = (filter: Filter) =>
  infiniteQueryOptions({
    queryKey: [...LISTS, filter],
    queryFn: async ({ pageParam }) => {
      const res = await api.photos.$get({
        query: {
          cursor: pageParam,
          favourite: filter === "favourites" ? "true" : undefined,
          public: filter === "public" ? "true" : undefined,
        },
      });
      if (!res.ok) throw new Error(`photos answered ${res.status}`);
      return res.json();
    },
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.next ?? undefined,
  });

/** One photo by id, for a lightbox opened on a photo the list has not reached. */
export const photoQuery = (id: string) =>
  queryOptions({
    queryKey: ["photo", id],
    queryFn: async () => {
      const res = await api.photos[":id"].$get({ param: { id } });
      if (!res.ok) throw new Error(`photo answered ${res.status}`);
      return res.json();
    },
    // A photo that is not there will not be there on the fourth ask either.
    retry: false,
  });

type Lists = InfiniteData<Page>;

/** Rewrites one photo wherever a list or an album has it; returning null drops it. */
function editEverywhere(queryClient: ReturnType<typeof useQueryClient>, id: string, edit: (photo: Photo) => Photo | null): void {
  const rewrite = (photos: Photo[]): Photo[] =>
    photos.flatMap((photo) => {
      if (photo.id !== id) return [photo];
      const edited = edit(photo);
      return edited === null ? [] : [edited];
    });
  queryClient.setQueriesData<{ photos: Photo[] }>({ queryKey: [...COLLECTIONS, "detail"] }, (album) =>
    album === undefined ? album : { ...album, photos: rewrite(album.photos) },
  );
  queryClient.setQueriesData<Lists>({ queryKey: LISTS }, (data) =>
    data === undefined
      ? data
      : {
          ...data,
          pages: data.pages.map((page) => ({
            ...page,
            photos: rewrite(page.photos),
          })),
        },
  );
}

/** Flipped on screen at once; the server's answer only matters if it disagrees. */
export function useSetFavourite() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, favourite }: { id: string; favourite: boolean }) => {
      const res = await api.photos[":id"].$patch({ param: { id }, json: { favourite } });
      if (!res.ok) throw new Error(`favourite answered ${res.status}`);
    },
    onMutate: ({ id, favourite }) => {
      editEverywhere(queryClient, id, (photo) => ({ ...photo, favourite }));
      queryClient.setQueryData(photoQuery(id).queryKey, (photo) => (photo === undefined ? photo : { ...photo, favourite }));
    },
    // Success or failure, the lists are re-read: the Favourites list gains or
    // loses a member, and a failed change is put back.
    onSettled: () => Promise.all([queryClient.invalidateQueries({ queryKey: LISTS }), queryClient.invalidateQueries({ queryKey: COLLECTIONS })]),
  });
}

/** Puts a photo on the front page or takes it off. Shown at once, like the heart. */
export function useSetPublic() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, isPublic }: { id: string; isPublic: boolean }) => {
      const res = await api.photos[":id"].$patch({ param: { id }, json: { public: isPublic } });
      if (!res.ok) throw new Error(`public answered ${res.status}`);
    },
    onMutate: ({ id, isPublic }) => {
      editEverywhere(queryClient, id, (photo) => ({ ...photo, public: isPublic }));
      queryClient.setQueryData(photoQuery(id).queryKey, (photo) => (photo === undefined ? photo : { ...photo, public: isPublic }));
    },
    onSettled: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: LISTS }),
        queryClient.invalidateQueries({ queryKey: COLLECTIONS }),
        // The front page's own list, in case it is open in this tab's history.
        queryClient.invalidateQueries({ queryKey: ["public-photos"] }),
      ]),
  });
}

export function useDeletePhoto() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const res = await api.photos[":id"].$delete({ param: { id } });
      if (!res.ok && res.status !== 404) throw new Error(`delete answered ${res.status}`);
    },
    onSuccess: (_data, id) => {
      editEverywhere(queryClient, id, () => null);
      queryClient.removeQueries({ queryKey: photoQuery(id).queryKey });
      // An album may have lost a photo, a count and a cover.
      return Promise.all([queryClient.invalidateQueries({ queryKey: LISTS }), queryClient.invalidateQueries({ queryKey: COLLECTIONS })]);
    },
  });
}

/* Several photos at once, from a selection. Each is its own request: there
   are tens of them at most, and one failing should not undo the rest. */
export function useBulk() {
  const queryClient = useQueryClient();
  const refresh = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: LISTS }),
      queryClient.invalidateQueries({ queryKey: COLLECTIONS }),
      queryClient.invalidateQueries({ queryKey: ["public-photos"] }),
    ]);
  const each = (ids: string[], call: (id: string) => Promise<{ ok: boolean }>) =>
    Promise.all(ids.map(call)).then((results) => {
      const failed = results.filter((r) => !r.ok).length;
      if (failed > 0) throw new Error(`${failed} of ${ids.length} could not be changed`);
    });

  const patch = useMutation({
    mutationFn: ({ ids, change }: { ids: string[]; change: { favourite?: boolean; public?: boolean } }) =>
      each(ids, (id) => api.photos[":id"].$patch({ param: { id }, json: change })),
    onSettled: refresh,
  });
  const remove = useMutation({
    mutationFn: (ids: string[]) => each(ids, (id) => api.photos[":id"].$delete({ param: { id } })),
    onSettled: refresh,
  });
  return { patch, remove };
}

/**
 * The front page as the owner arranges it. Cached beside the albums, not the
 * lists: like an album it is a short, ordered set of photos read whole, and
 * living there means a favourite or a delete elsewhere reaches it too.
 */
export const frontPageQuery = queryOptions({
  queryKey: [...COLLECTIONS, "detail", "front-page"],
  queryFn: async () => {
    const res = await api.photos["front-page"].$get();
    if (!res.ok) throw new Error(`front page answered ${res.status}`);
    return res.json();
  },
});

/** The new order shows at once; the server is told afterwards. */
export function useArrangeFrontPage() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (photoIds: string[]) => {
      const res = await api.photos["front-page"].order.$put({ json: { photoIds } });
      if (!res.ok) throw new Error(`arrange answered ${res.status}`);
    },
    onMutate: (photoIds) => {
      queryClient.setQueryData(frontPageQuery.queryKey, (data) => {
        if (data === undefined) return data;
        const byId = new Map(data.photos.map((photo) => [photo.id, photo]));
        return { photos: photoIds.flatMap((id) => byId.get(id) ?? []) };
      });
    },
    onSettled: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: frontPageQuery.queryKey }),
        queryClient.invalidateQueries({ queryKey: ["public-photos"] }),
      ]),
  });
}

export function useRetryPhoto() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.photos[":id"].retry.$post({ param: { id } }),
    onSettled: () => queryClient.invalidateQueries({ queryKey: LISTS }),
  });
}

export const invalidatePhotoLists = (queryClient: ReturnType<typeof useQueryClient>) =>
  queryClient.invalidateQueries({ queryKey: LISTS });
