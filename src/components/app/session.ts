import { useAuthUser } from "@/hooks/use-auth";

/** The admin console reads the authenticated Supabase user ID only. */
export function useAuth() {
  const { user, loading } = useAuthUser();
  return user ? { userId: user.id, user, loading } : undefined;
}
