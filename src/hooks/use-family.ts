import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { useAuthUser } from "@/hooks/use-auth";
import { addFamilyMember, familyJoinState, fetchMyFamily, fetchMyFamilyRequests, keys, removeFamilyRequest, requestFamily, type FamilyJoin } from "@/lib/rooms-data";

type Joinable = { id: string; approval_required: boolean; members: number };

/** The signed-in account's family, its pending requests, and the join / request / withdraw action for any family. */
export function useFamilyJoin() {
  const { user, loading } = useAuthUser();
  const userId = user?.id ?? "";
  const queryClient = useQueryClient();
  const mine = useQuery({ queryKey: keys.myFamily(userId), queryFn: () => fetchMyFamily(userId), enabled: !!user });
  const requests = useQuery({ queryKey: keys.myFamilyRequests(userId), queryFn: () => fetchMyFamilyRequests(userId), enabled: !!user });

  const stateOf = (family: Joinable): FamilyJoin => familyJoinState(family, mine.data?.id ?? null, requests.data?.includes(family.id) ?? false);

  const act = useMutation({
    mutationFn: async (family: Joinable) => {
      const state = stateOf(family);
      if (state === "join") await addFamilyMember(family.id, userId);
      else if (state === "request") await requestFamily(family.id, userId);
      else if (state === "requested") await removeFamilyRequest(family.id, userId);
      return state;
    },
    onSuccess: async (state) => {
      toast(state === "join" ? "تم الانضمام إلى العائلة" : state === "request" ? "تم إرسال طلب الانضمام" : "تم إلغاء الطلب");
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: keys.families }),
        queryClient.invalidateQueries({ queryKey: keys.myFamily(userId) }),
        queryClient.invalidateQueries({ queryKey: keys.myFamilyRequests(userId) }),
      ]);
    },
    onError: () => toast.error("تعذّر تنفيذ الطلب، حاول مرة أخرى"),
  });

  return { user, loading, myFamily: mine.data ?? null, ready: !user || (!mine.isPending && !requests.isPending), stateOf, act };
}

export const JOIN_LABEL: Record<FamilyJoin, string> = {
  member: "عائلتي",
  elsewhere: "طلب",
  full: "ممتلئة",
  join: "انضمام",
  request: "طلب",
  requested: "تم الطلب",
};
