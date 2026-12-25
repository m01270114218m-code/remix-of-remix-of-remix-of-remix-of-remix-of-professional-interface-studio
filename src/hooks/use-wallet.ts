import { useQuery } from "@tanstack/react-query";

import { useAuthUser } from "@/hooks/use-auth";
import { fetchCoinBalance, fetchDiamondBalance, fetchFrame, fetchVip, keys } from "@/lib/rooms-data";
import type { ProfileCatalogAsset } from "@/lib/rooms-data";

/** The signed-in account's gold coin balance; zero while signed out or loading. */
export function useCoinBalance(): number {
  const { user } = useAuthUser();
  const userId = user?.id ?? "";
  const balance = useQuery({ queryKey: keys.coinBalance(userId), queryFn: () => fetchCoinBalance(userId), enabled: !!user });
  return user ? (balance.data ?? 0) : 0;
}

/** The signed-in account's diamond balance; zero while signed out or loading. */
export function useDiamondBalance(): number {
  const { user } = useAuthUser();
  const userId = user?.id ?? "";
  const balance = useQuery({ queryKey: keys.diamondBalance(userId), queryFn: () => fetchDiamondBalance(userId), enabled: !!user });
  return user ? (balance.data ?? 0) : 0;
}

/** The running VIP level of any account; zero when it has none. */
export function useVipLevel(userId: string | undefined): number {
  const vip = useQuery({ queryKey: keys.vip(userId ?? ""), queryFn: () => fetchVip(userId ?? ""), enabled: !!userId });
  return userId ? (vip.data?.level ?? 0) : 0;
}

/** The picture of the frame any account wears around its avatar; null when it has none. */
export function useFrame(userId: string | undefined): ProfileCatalogAsset | null {
  const frame = useQuery({ queryKey: keys.frame(userId ?? ""), queryFn: () => fetchFrame(userId ?? ""), enabled: !!userId });
  return userId ? (frame.data ?? null) : null;
}
