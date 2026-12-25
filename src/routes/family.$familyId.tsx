import { useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { BarChart3, ChevronLeft, ChevronRight, Crown, Settings } from "lucide-react";
import { toast } from "sonner";
import { useGoBack } from "@/hooks/use-back";

import hall from "@/assets/family-hall.webp";
import crest from "@/assets/gift-crest.webp";
import mask from "@/assets/mask.webp";
import { EmptyPanel, FamilyLogo } from "@/components/rooms/bits";
import { MomentFeed } from "@/components/rooms/moment-feed";
import { ConfirmCard } from "@/components/rooms/confirm-card";
import { useIsAdmin } from "@/hooks/use-admin";
import { JOIN_LABEL, useFamilyJoin } from "@/hooks/use-family";
import { screenHead } from "@/lib/head";
import { deleteFamily, fetchFamilies, fetchFamily, fetchFamilyRooms, keys, removeFamilyMember } from "@/lib/rooms-data";

type Tab = "status";

export const Route = createFileRoute("/family/$familyId")({
  validateSearch: (search: Record<string, unknown>): { tab?: Tab } => (search["tab"] === "status" ? { tab: "status" } : {}),
  head: () => screenHead("العائلة", "صفحة العائلة: الإعلان، غرف الأعضاء، ترتيب الأعضاء والحالات."),
  component: FamilyPage,
});

const tabs: { label: string; tab?: Tab }[] = [{ label: "الصفحة الرئيسية" }, { label: "الحالات", tab: "status" }];

// Family experience comes from gifts sent inside the family, which are not built yet, so every family is at level 1.
const EXPERIENCE: number = 0;
const LEVEL: number = 1;

const floating = "flex h-12 w-full items-center justify-center gap-2 rounded-full bg-teal-deep text-base font-bold text-gold-light shadow-lg ring-1 ring-gold/50 disabled:opacity-60";
const heading = "text-[15px] text-on-media/75";

function FamilyPage() {
  const goBack = useGoBack();
  const { familyId } = Route.useParams();
  const { tab } = Route.useSearch();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user, ready, stateOf, act } = useFamilyJoin();
  const { isAdmin } = useIsAdmin();
  const [confirm, setConfirm] = useState<"delete" | "leave" | null>(null);

  const family = useQuery({ queryKey: keys.family(familyId), queryFn: () => fetchFamily(familyId) });
  const f = family.data;
  const owner = !!user && f?.owner_id === user.id;
  const memberIds = f?.members.map((m) => m.id) ?? [];
  const ranking = useQuery({ queryKey: keys.families, queryFn: fetchFamilies });
  const rooms = useQuery({ queryKey: keys.familyRooms(familyId), queryFn: () => fetchFamilyRooms(memberIds), enabled: !!f });
  const place = (ranking.data?.findIndex((x) => x.id === familyId) ?? -1) + 1;

  const manage = useMutation({
    mutationFn: async (job: { run: () => Promise<void>; done: string }) => {
      await job.run();
      return job;
    },
    onSuccess: async (job) => {
      toast(job.done);
      await queryClient.invalidateQueries({ queryKey: keys.families });
      await navigate({ to: "/family", search: {}, replace: true });
    },
    onError: () => toast.error("تعذّر تنفيذ الطلب، حاول مرة أخرى"),
  });

  const back = (
    <Link to="/family" search={{}} onClick={goBack} aria-label="رجوع" className="grid size-9 place-items-center">
      <ChevronRight className="size-7" strokeWidth={2.6} />
    </Link>
  );

  if (!f)
    return (
      <div className="min-h-dvh bg-stage">
        <main className="mx-auto min-h-dvh w-full max-w-[480px] bg-hall px-2.5 pt-[calc(env(safe-area-inset-top)+0.75rem)] font-sans text-on-media">
          {back}
          {family.isPending ? (
            <p className="py-10 text-center text-sm text-on-media/80">جارٍ التحميل…</p>
          ) : family.isError ? (
            <p role="alert" className="py-10 text-center text-sm">
              تعذّر تحميل العائلة، أعد المحاولة لاحقًا.
            </p>
          ) : (
            <div className="px-1 py-8">
              <EmptyPanel text="هذه العائلة غير موجودة" />
            </div>
          )}
        </main>
      </div>
    );

  const joinable = { id: f.id, approval_required: f.approval_required, members: f.members.length };
  const state = stateOf(joinable);

  return (
    <div className="min-h-dvh bg-stage">
      <main className="relative mx-auto min-h-dvh w-full max-w-[480px] overflow-x-clip bg-hall pb-[calc(env(safe-area-inset-bottom)+6rem)] font-sans text-on-media">
        <section className="relative aspect-square bg-cover bg-bottom" style={{ backgroundImage: `url(${hall})` }} aria-label="العائلة">
          <div className="absolute inset-x-0 bottom-0 h-16 bg-linear-to-t from-hall to-transparent" />
          <div className="relative flex h-full flex-col">
            <header className="flex items-center justify-between px-2.5 pt-[calc(env(safe-area-inset-top)+0.75rem)]">
              {back}
              {owner ? (
                <Link to="/family/$familyId/settings" params={{ familyId: f.id }} aria-label="إعدادات العائلة" className="grid size-9 place-items-center">
                  <Settings className="size-6" />
                </Link>
              ) : null}
            </header>
            <div className="flex min-h-0 flex-1 flex-col items-center justify-end px-4 pb-5 text-center">
              <div className="relative grid size-40 place-items-center">
                <span className="frame-gold absolute size-28 rotate-45 rounded-xl shadow-lg" aria-hidden="true" />
                <span className="frame-gold relative rounded-xl p-1 shadow-lg">
                  <FamilyLogo url={f.logo_url} name={f.name} className="size-28 rounded-lg text-5xl" />
                </span>
              </div>
              <h1 className="mt-1 w-full truncate text-xl font-bold text-outline-dark">{f.name}</h1>
              <p className="text-base text-on-media/90" dir="ltr">
                ID:{f.public_id}
              </p>
              <p className="w-full truncate text-sm text-on-media/90">{f.statement || "لا يوجد بيان حتى الآن"}</p>
            </div>
          </div>
        </section>

        <section className="relative mx-3 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-2xl bg-hall-card p-3 shadow-lg" aria-label="تجربة العائلة">
          <div className="min-w-0">
            <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2">
              <h2 className="truncate text-lg font-bold">تجربة عائلية كاملة</h2>
              {place > 0 ? (
                <span className="grid h-8 w-7 place-items-center rounded-b-md bg-sun text-sm font-bold" aria-label={`الترتيب ${place}`}>
                  {place}
                </span>
              ) : null}
            </div>
            <Link to="/family" search={{}} className="inline-flex items-center gap-0.5 text-sm">
              الترتيب هذا الشهر
              <ChevronLeft className="size-4" strokeWidth={2.6} />
            </Link>
            <div
              role="progressbar"
              aria-label="تجربة العائلة"
              aria-valuemin={0}
              aria-valuenow={EXPERIENCE}
              className="mt-2 grid h-4 place-items-center rounded-full bg-on-media/25 text-[10px] leading-none"
            >
              {EXPERIENCE}
            </div>
            <div className="mt-0.5 flex justify-between text-xs">
              <span dir="ltr">Lv.{LEVEL}</span>
              <span dir="ltr">Lv.{LEVEL + 1}</span>
            </div>
          </div>
          <img src={crest} alt="" className="size-24 shrink-0 object-contain drop-shadow-lg" />
        </section>

        <section className="mt-5 min-h-[45dvh] rounded-t-[2rem] border-t-2 border-gold/70 bg-hall-panel px-3 pb-6 pt-5">
          <nav className="flex items-end gap-6" aria-label="أقسام العائلة">
            {tabs.map((t) => {
              const active = t.tab === tab;
              return (
                <Link
                  key={t.label}
                  to="/family/$familyId"
                  params={{ familyId: f.id }}
                  search={t.tab ? { tab: t.tab } : {}}
                  replace
                  aria-current={active ? "page" : undefined}
                  className={`relative pb-2.5 text-lg ${active ? "font-bold" : "text-on-media/85"}`}
                >
                  {t.label}
                  {active ? <span className="absolute bottom-0 left-1/2 h-0.5 w-5 -translate-x-1/2 rounded-full bg-on-media" aria-hidden="true" /> : null}
                </Link>
              );
            })}
          </nav>

          {tab === "status" ? (
            <div className="mt-4">
              <MomentFeed group={{ key: `family:${f.id}`, ids: memberIds }} emptyText="لا توجد حالات من أعضاء العائلة بعد" />
            </div>
          ) : (
            <>
              <h2 className={`mt-4 ${heading}`}>إعلان العائلة</h2>
              <p className="mt-2 min-h-32 whitespace-pre-wrap break-words rounded-xl bg-hall-box p-4 text-[15px] leading-6">{f.announcement || "لا يوجد إعلان حتى الآن"}</p>

              <h2 className={`mt-5 ${heading}`}>غرفة العائلة</h2>
              {rooms.data && rooms.data.length > 0 ? (
                <ul className="no-scrollbar -mx-3 mt-2 flex gap-2.5 overflow-x-auto px-3">
                  {rooms.data.map((r) => (
                    <li key={r.id} className="w-24 shrink-0">
                      <img src={r.cover ?? mask} alt="" referrerPolicy="no-referrer" loading="lazy" className="size-24 rounded-xl object-cover ring-1 ring-on-media/20" />
                      <p className="mt-1 truncate text-center text-xs">{r.name}</p>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-2 text-sm text-on-media/70">{rooms.isPending ? "جارٍ التحميل…" : "لا توجد غرف لأعضاء العائلة بعد"}</p>
              )}

              <h2 className={`mt-5 ${heading}`}>ترتيب العضو في الشهر</h2>
              <ol className="mt-2 grid grid-cols-3 gap-2">
                {f.members.map((m, i) => (
                  <li key={m.id}>
                    <Link to="/profile/$userId" params={{ userId: m.id }} className="flex flex-col items-center rounded-xl bg-hall-box px-1.5 pb-2.5 pt-2 text-center">
                      <span className="flex h-5 items-center gap-1 text-xs text-gold-light">
                        {i < 3 ? <Crown className="size-4" /> : null}
                        {i + 1}
                      </span>
                      <img src={m.avatar ?? mask} alt="" referrerPolicy="no-referrer" loading="lazy" className="mt-1 size-14 rounded-full object-cover ring-2 ring-gold" />
                      <span className="mt-1.5 w-full truncate text-sm">{m.name}</span>
                      <span className="text-xs text-on-media/70">{m.id === f.owner_id ? "المالك" : "عضو"} · 0</span>
                    </Link>
                  </li>
                ))}
              </ol>

              {state === "member" && !owner ? (
                <button type="button" onClick={() => setConfirm("leave")} className="mt-6 h-11 w-full rounded-full border border-on-media/50 text-base">
                  مغادرة العائلة
                </button>
              ) : null}
              {isAdmin && !owner ? (
                <button type="button" onClick={() => setConfirm("delete")} className="mt-3 h-11 w-full rounded-full border border-on-media/50 text-base">
                  حذف العائلة
                </button>
              ) : null}
            </>
          )}
        </section>

        {owner || state !== "member" ? (
          <div className="fixed inset-x-0 bottom-[calc(env(safe-area-inset-bottom)+1.25rem)] z-20 mx-auto w-full max-w-[480px] px-14">
            {owner ? (
              <Link to="/family/$familyId/settings" params={{ familyId: f.id }} hash="stats" className={floating}>
                <BarChart3 className="size-5" />
                إحصائيات الأعضاء
              </Link>
            ) : !user ? (
              <Link to="/auth" className={floating}>
                سجّل الدخول لتنضم
              </Link>
            ) : (
              <button type="button" disabled={!ready || act.isPending || state === "full" || state === "elsewhere"} onClick={() => act.mutate(joinable)} className={floating}>
                {state === "elsewhere" ? "أنت عضو في عائلة أخرى" : state === "request" ? "طلب الانضمام" : JOIN_LABEL[state]}
              </button>
            )}
          </div>
        ) : null}

        <ConfirmCard
          open={confirm !== null}
          onOpenChange={(o) => (o ? null : setConfirm(null))}
          message={confirm === "delete" ? "هل تؤكد حذف العائلة؟" : "هل تؤكد مغادرة هذه العائلة؟"}
          note={confirm === "delete" ? "سيخرج منها كل الأعضاء ولا يمكن التراجع." : undefined}
          confirmLabel={confirm === "delete" ? "تاكيد الحذف" : "تاكيد المغادرة"}
          onConfirm={() =>
            manage.mutate(
              confirm === "delete"
                ? { run: () => deleteFamily(f.id), done: "تم حذف العائلة" }
                : { run: () => removeFamilyMember(f.id, user?.id ?? ""), done: "غادرت العائلة" },
            )
          }
        />
      </main>
    </div>
  );
}
