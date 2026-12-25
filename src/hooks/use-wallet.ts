import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";

import { useAuthUser } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";
import { fetchCoinBalance, fetchDiamondBalance, fetchFrame, fetchVip, keys } from "@/lib/rooms-data";
import type { ProfileCatalogAsset } from "@/lib/rooms-data";

function useWalletRealtime(userId: string, channelSuffix: string) {
  const queryClient = useQueryClient();
  useEffect(() => {
    if (!userId) return;
    const channel = supabase
      .channel("wallet-sync-" + userId + "-" + channelSuffix)
      .on("postgres_changes", { event: "*", schema: "public", table: "wallets", filter: "user_id=eq." + userId }, () => {
        void queryClient.invalidateQueries({ queryKey: keys.coinBalance(userId) });
        void queryClient.invalidateQueries({ queryKey: keys.diamondBalance(userId) });
      })
      .subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, [userId, channelSuffix, queryClient]);
}

export function useRechargeRealtime(userId: string) {
  const queryClient = useQueryClient();
  useEffect(() => {
    if (!userId) return;
    const channel = (supabase as any)
      .channel("recharge-sync-" + userId)
      .on("postgres_changes", { event: "*", schema: "public", table: "recharge_requests", filter: "user_id=eq." + userId }, () => {
        void queryClient.invalidateQueries({ queryKey: keys.myRecharges(userId) });
      })
      .subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, [userId, queryClient]);
}

export function useWalletTransactionsRealtime(userId: string, currency: "coins" | "diamonds") {
  const queryClient = useQueryClient();
  useEffect(() => {
    if (!userId) return;
    const channel = (supabase as any)
      .channel("wallet-transactions-sync-" + userId + "-" + currency)
      .on("postgres_changes", { event: "*", schema: "public", table: "wallet_transactions", filter: "user_id=eq." + userId }, () => {
        void queryClient.invalidateQueries({ queryKey: keys.walletTransactions(userId, currency) });
      })
      .subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, [userId, currency, queryClient]);
}

/** The signed-in account's gold coin balance; zero while signed out or loading. */
export function useCoinBalance(): number {
  const { user } = useAuthUser();
  const userId = user?.id ?? "";
  useWalletRealtime(userId, "coins");
  const balance = useQuery({ queryKey: keys.coinBalance(userId), queryFn: () => fetchCoinBalance(userId), enabled: !!user });
  return user ? (balance.data ?? 0) : 0;
}

/** The signed-in account's diamond balance; zero while signed out or loading. */
export function useDiamondBalance(): number {
  const { user } = useAuthUser();
  const userId = user?.id ?? "";
  useWalletRealtime(userId, "diamonds");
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
