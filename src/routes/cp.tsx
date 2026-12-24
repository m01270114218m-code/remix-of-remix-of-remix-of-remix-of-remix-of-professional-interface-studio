import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ChevronRight, CircleHelp, Heart, Meh } from "lucide-react";
import { toast } from "sonner";
import { useGoBack } from "@/hooks/use-back";

import mask from "@/assets/mask.webp";
import { ConfirmCard } from "@/components/rooms/confirm-card";
import { useAuthUser } from "@/hooks/use-auth";
import { screenHead } from "@/lib/head";
import { acceptCp, fetchCp, fetchCpPending, keys, removeCp } from "@/lib/rooms-data";

export const Route = createFileRoute("/cp")({
  head: () => screenHead("المنزل CP", "منزل CP: شريكك والاعترافات التي وصلتك أو أرسلتها."),
  component: CpHome,
});

const small = "grid h-8 place-items-center rounded-full px-3 text-sm disabled:opacity-50";

function CpHome() {
  const goBack = useGoBack();
  const { user } = useAuthUser();
  const userId = user?.id ?? "";
  const queryClient = useQueryClient();
  const [ending, setEnding] = useState(false);
  const cp = useQuery({ queryKey: keys.cp(userId), queryFn: () => fetchCp(userId), enabled: !!user });
  const pending = useQuery({ queryKey: keys.cpPending(userId), queryFn: () => fetchCpPending(userId), enabled: !!user });

  const act = useMutation({
    mutationFn: async (job: { run: () => Promise<void>; done: string }) => {
      await job.run();
      return job.done;
    },
    onSuccess: async (done) => {
      toast(done);
      await queryClient.invalidateQueries({ queryKey: ["cp"] });
    },
    onError: () => toast.error("تعذّر تنفيذ الطلب، حاول مرة أخرى"),
  });

  const partner = cp.data;
  const list = partner ? [] : (pending.data ?? []);

  return (
    <div className="min-h-dvh bg-stage">
      <main className="mx-auto min-h-dvh w-full max-w-[480px] bg-surface pb-10 font-sans text-ink">
        <section className="cp-sky flex aspect-square flex-col text-on-media">
          <header className="grid grid-cols-[1fr_auto_1fr] items-center px-2.5 pt-[calc(env(safe-area-inset-top)+0.75rem)]">
            <Link to="/" search={{ tab: "me" }} onClick={goBack} aria-label="رجوع" className="grid size-9 place-items-center justify-self-start">
              <ChevronRight className="size-7" strokeWidth={2.6} />
            </Link>
            <h1 className="text-[17px] font-bold">المنزل CP</h1>
            <button
              type="button"
              aria-label="ما هو CP؟"
              onClick={() => toast("افتح ملف صديقك واضغط علامة + بجانب صورته لترسل اعترافًا")}
              className="grid size-9 place-items-center justify-self-end"
            >
              <CircleHelp className="size-6" />
            </button>
          </header>
          {partner ? (
            <Link to="/profile/$userId" params={{ userId: partner.id }} className="m-auto flex flex-col items-center gap-3">
              <span className="frame-gold relative size-24 rounded-full p-[3px]">
                <img src={partner.avatar ?? mask} alt="" referrerPolicy="no-referrer" className="size-full rounded-full object-cover" />
                <span className="absolute -bottom-1.5 left-1/2 grid size-7 -translate-x-1/2 place-items-center rounded-full bg-female">
                  <Heart className="size-4" fill="currentColor" />
                </span>
              </span>
              <span className="max-w-64 truncate text-lg font-bold">{partner.name}</span>
              <span className="text-sm text-on-media/75">شريكك في CP</span>
            </Link>
          ) : (
            <div className="mt-auto pb-8 text-center">
              <p className="flex items-center justify-center gap-2 text-lg font-bold">
                <Meh className="size-6 text-gold" />
                ليس لديك CP الآن
              </p>
              <p className="mt-3 text-sm text-on-media/75">يمكنك بدء اعتراف لأصدقائك المشتركين</p>
            </div>
          )}
        </section>

        {partner ? (
          <div className="px-6 pt-8">
            <button type="button" onClick={() => setEnding(true)} className="h-11 w-full rounded-full border border-destructive text-base text-destructive">
              إنهاء العلاقة
            </button>
          </div>
        ) : list.length > 0 ? (
          <ul className="space-y-2 px-3 pt-5">
            {list.map((l) => (
              <li key={`${l.requesterId}-${l.partnerId}`} className="grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-2 rounded-lg bg-page p-2.5">
                <Link to="/profile/$userId" params={{ userId: l.id }} className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3">
                  <img src={l.avatar ?? mask} alt="" referrerPolicy="no-referrer" loading="lazy" className="size-11 rounded-full object-cover" />
                  <span className="min-w-0">
                    <span className="block truncate text-[15px]">{l.name}</span>
                    <span className="block text-xs text-ink-soft">{l.direction === "incoming" ? "أرسل لك اعترافًا" : "في انتظار ردّه"}</span>
                  </span>
                </Link>
                {l.direction === "incoming" ? (
                  <button
                    type="button"
                    disabled={act.isPending}
                    onClick={() => act.mutate({ run: () => acceptCp(l.requesterId, userId), done: "أصبحتما CP" })}
                    aria-label={`قبول ${l.name}`}
                    className={`${small} bg-teal text-on-media`}
                  >
                    قبول
                  </button>
                ) : (
                  <span />
                )}
                <button
                  type="button"
                  disabled={act.isPending}
                  onClick={() => act.mutate({ run: () => removeCp(l.requesterId, l.partnerId), done: l.direction === "incoming" ? "تم رفض الاعتراف" : "تم إلغاء الاعتراف" })}
                  aria-label={`${l.direction === "incoming" ? "رفض" : "إلغاء"} ${l.name}`}
                  className={`${small} border border-chip-border`}
                >
                  {l.direction === "incoming" ? "رفض" : "إلغاء"}
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <section className="px-6 py-12 text-center">
            <p className="text-[15px] leading-7 text-ink-soft">لا يوجد حاليا صديق واحد في العلاقة المتبادلة ، غير قادر على الاعتراف</p>
            <Link to="/" search={{}} className="mx-auto mt-6 grid h-11 w-40 place-items-center rounded-full bg-teal text-sm text-on-media">
              لقاء أصدقاء جدد
            </Link>
          </section>
        )}

        <ConfirmCard
          open={ending}
          onOpenChange={setEnding}
          message={<>هل تؤكد إنهاء علاقة CP مع {partner?.name}؟</>}
          confirmLabel="تاكيد الإنهاء"
          onConfirm={() => (partner ? act.mutate({ run: () => removeCp(partner.requesterId, partner.partnerId), done: "انتهت علاقة CP" }) : null)}
        />
      </main>
    </div>
  );
}
