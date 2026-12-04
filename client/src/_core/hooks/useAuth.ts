import { startLogin } from "@/const";
import { trpc } from "@/lib/trpc";
import { useCallback, useEffect } from "react";

type UseAuthOptions = {
  redirectOnUnauthenticated?: boolean;
  redirectPath?: string;
};

export function useAuth(options?: UseAuthOptions) {
  const { redirectOnUnauthenticated = false, redirectPath } = options ?? {};
  const utils = trpc.useUtils();
  const meQuery = trpc.auth.me.useQuery(undefined, {
    retry: false,
    refetchOnWindowFocus: false,
    staleTime: 30_000,
  });
  const logoutMutation = trpc.auth.logout.useMutation();
  const logout = useCallback(async () => {
    // A failed network request is not proof that the server revoked the session.
    await utils.auth.me.cancel();
    await logoutMutation.mutateAsync();
    utils.auth.me.setData(undefined, null);
    utils.career.load.reset();
    try {
      localStorage.removeItem("manus-runtime-user-info");
      sessionStorage.removeItem("manus-cookie");
    } catch {}
  }, [logoutMutation, utils]);

  const user = meQuery.data ?? null;
  useEffect(() => {
    if (!redirectOnUnauthenticated || meQuery.isLoading || user) return;
    if (redirectPath) {
      if (window.location.pathname !== redirectPath) window.location.assign(redirectPath);
    } else startLogin();
  }, [redirectOnUnauthenticated, redirectPath, meQuery.isLoading, user]);

  return {
    user,
    loading: meQuery.isLoading || logoutMutation.isPending,
    error: meQuery.error ?? logoutMutation.error ?? null,
    isAuthenticated: Boolean(user),
    refresh: () => meQuery.refetch(),
    logout,
  };
}
