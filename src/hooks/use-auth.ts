import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";

import { supabase } from "@/integrations/supabase/client";

export const AUTH_KEY = ["auth-user"] as const;

export function useAuthUser() {
  const { data, isPending } = useQuery({
    queryKey: AUTH_KEY,
    queryFn: async () => (await supabase.auth.getSession()).data.session?.user ?? null,
    staleTime: Infinity,
  });
  // The session lives in the browser, so the first render matches the server (signed out).
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  return { user: mounted ? (data ?? null) : null, loading: !mounted || isPending };
}

export function useSignOut() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  return async () => {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    queryClient.setQueryData(AUTH_KEY, null);
    await navigate({ to: "/", replace: true });
  };
}
