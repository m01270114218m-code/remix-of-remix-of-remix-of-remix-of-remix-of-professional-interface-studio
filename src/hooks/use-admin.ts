import { useQuery } from "@tanstack/react-query";

import { useAuthUser } from "@/hooks/use-auth";
import { fetchIsAdmin, keys } from "@/lib/rooms-data";

/** Whether the signed-in account is a manager. Only decides what to show; the database enforces the actions. */
export function useIsAdmin() {
  const { user, loading } = useAuthUser();
  const userId = user?.id ?? "";
  const admin = useQuery({ queryKey: keys.isAdmin(userId), queryFn: () => fetchIsAdmin(userId), enabled: !!user });
  return { isAdmin: !!user && admin.data === true, loading: loading || (!!user && admin.isPending) };
}
