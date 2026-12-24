import { useState, type FormEvent } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Search } from "lucide-react";
import { toast } from "sonner";

import { FamilyLogo } from "@/components/rooms/bits";
import { icon3d } from "@/components/rooms/icons3d";
import { RecordsScreen } from "@/components/rooms/records-screen";
import { SignInGate } from "@/components/rooms/settings-screen";
import { screenHead } from "@/lib/head";
import { canRequestAfterExit, fetchAgencyExit, fetchMyAgency, fetchMyAgencyRequests, findAgency, keys, removeAgencyRequest, requestAgency } from "@/lib/rooms-data";

export const Route = createFileRoute("/agency/join")({
  head: () => screenHead("بيانات المضيف", "ابحث عن وكالة برقمها وأرسل طلب انضمام كمضيف."),
  component: () => (
    <RecordsScreen title="بيانات المضيف" tinted>
      <SignInGate>{(userId) => <Join userId={userId} />}</SignInGate>
    </RecordsScreen>
  ),
});

function Join({ userId }: { userId: string }) {
  const queryClient = useQueryClient();
  const [text, setText] = useState("");
  const [wanted, setWanted] = useState<number | null>(null);
  const mine = useQuery({ queryKey: keys.myAgency(userId), queryFn: () => fetchMyAgency(userId) });
  const requests = useQuery({ queryKey: keys.myAgencyRequests(userId), queryFn: () => fetchMyAgencyRequests(userId) });
  const exit = useQuery({ queryKey: keys.agencyExit(userId), queryFn: () => fetchAgencyExit(userId) });
  const found = useQuery({ queryKey: [...keys.agencies, "find", wanted], queryFn: () => findAgency(wanted ?? 0), enabled: wanted !== null });
  const mayRequest = exit.isSuccess && canRequestAfterExit(exit.data, new Date());

  const toggle = useMutation({
    mutationFn: (v: { id: string; asked: boolean }) => (v.asked ? removeAgencyRequest(userId, v.id) : requestAgency(userId, v.id)),
    onSuccess: (_d, v) => toast(v.asked ? "تم إلغاء الطلب" : "تم إرسال طلبك إلى الوكيل"),
    onError: () => toast.error("تعذّر إرسال الطلب"),
    onSettled: () => queryClient.invalidateQueries({ queryKey: keys.agencies }),
  });

  const search = (e: FormEvent) => {
    e.preventDefault();
    const id = Number(text.trim());
    if (!Number.isInteger(id) || id <= 0) return toast("أدخل ID الوكالة بالأرقام");
    return setWanted(id);
  };

  const agency = found.data;
  const asked = !!agency && !!requests.data?.includes(agency.id);

  return (
    <div className="px-3.5 pt-4">
      <form onSubmit={search} className="grid grid-cols-[minmax(0,1fr)_auto] gap-2">
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          inputMode="numeric"
          placeholder="الرجاء ادخال ID الوكالة"
          aria-label="ID الوكالة"
          className="h-11 min-w-0 rounded-full bg-surface px-4 text-base shadow-sm outline-hidden ring-1 ring-chip-border focus:ring-teal"
        />
        <button type="submit" aria-label="بحث عن وكالة" className="btn-teal grid size-11 place-items-center rounded-full text-gold-light">
          <Search className="size-5" />
        </button>
      </form>

      <div className="flex min-h-[38dvh] flex-col items-center justify-center py-6">
        {mine.data ? (
          <div className="text-center">
            <p className="text-[15px]">أنت في وكالة «{mine.data.agency.name}» بالفعل.</p>
            <Link to="/agency" className="btn-gold mx-auto mt-3 grid h-11 w-44 place-items-center rounded-full">
              دخول وكالتي
            </Link>
          </div>
        ) : wanted !== null && found.isFetching ? (
          <p className="text-sm text-ink-soft">جارٍ البحث…</p>
        ) : agency ? (
          <div className="grid w-full grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 rounded-2xl bg-surface p-3 shadow-sm ring-1 ring-gold/50">
            <FamilyLogo url={agency.logo_url} name={agency.name} className="size-14 rounded-xl text-2xl" />
            <div className="min-w-0">
              <p className="truncate font-bold">{agency.name}</p>
              <p className="truncate text-xs text-ink-soft">
                ID:{agency.public_id} · {agency.hosts} مضيف
              </p>
            </div>
            {agency.owner_id === userId ? null : (
              <button
                type="button"
                disabled={toggle.isPending || (!asked && !mayRequest)}
                onClick={() => toggle.mutate({ id: agency.id, asked })}
                className="btn-gold h-9 rounded-full px-4 text-sm disabled:opacity-50"
              >
                {asked ? "إلغاء الطلب" : "طلب"}
              </button>
            )}
          </div>
        ) : (
          <>
            <img src={icon3d.agency} alt="" className="size-28 object-contain opacity-40" />
            <p className="mt-2 text-[15px] text-ink-soft">{wanted === null ? "لا نتائج البحث الان" : "لا توجد وكالة بهذا الرقم"}</p>
          </>
        )}
        {!mine.data && exit.isSuccess && !mayRequest ? <p className="mt-3 text-center text-sm text-destructive">خرجت من وكالة اليوم، يمكنك الانضمام ابتداءً من الغد.</p> : null}
      </div>

      <section className="rounded-2xl bg-page p-4 text-sm leading-7">
        <h2 className="font-bold">معلومات الحوالة:</h2>
        <p>1. النقل المتفق عليه: يتفق المضيف مع الوكيل فيخرجه من الوكالة، ويمكنه الانضمام إلى وكالة أخرى بحرية في اليوم التالي ليوم الخروج.</p>
        <p>2. النقل الإجباري: يمكن للمضيف الخروج في أي وقت، ويمكنه الانضمام إلى وكالة أخرى في اليوم التالي ليوم الخروج.</p>
      </section>
    </div>
  );
}
