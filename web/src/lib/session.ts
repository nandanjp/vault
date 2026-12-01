import { queryOptions, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "./api.ts";

/** Who is looking at the page. Asked once and kept until sign-in or sign-out changes it. */
export const sessionQuery = queryOptions({
  queryKey: ["session"],
  queryFn: async () => (await api.auth.me.$get()).json(),
  staleTime: Infinity,
});

export function useSignIn() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (password: string) => {
      const res = await api.auth.login.$post({ json: { password } });
      if (res.ok) return;
      if (res.status === 401) throw new Error("That password is not right.");
      if (res.status === 429) throw new Error("Too many attempts. Try again in a few minutes.");
      throw new Error("Could not sign in.");
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: sessionQuery.queryKey }),
  });
}

export function useSignOut() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => api.auth.logout.$post(),
    // Everything cached belonged to the owner.
    onSuccess: () => queryClient.clear(),
  });
}
