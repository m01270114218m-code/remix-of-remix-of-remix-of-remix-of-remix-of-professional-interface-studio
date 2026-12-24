import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { CircleHelp, Plus, UserPlus, Users } from "lucide-react";

import { EmptyPanel, FamilyLogo } from "@/components/rooms/bits";
import { BottomNav } from "@/components/rooms/bottom-nav";
import { useFamilyJoin } from "@/hooks/use-family";
import { screenHead } from "@/lib/head";
import { FAMILY_MAX_MEMBERS, fetchFamilies, keys } from "@/lib/rooms-data";

type View = "messages" | "friends";

export const Route = createFileRoute("/family/")({
  validateSearch: (search: Record<string, unknown>): { view?: View } => {
    const view = search["view"];
    return view === "messages" || view === "friends" ? { view } : {};
  },
  head: () => screenHead("العائلة", "ترتيب العائلات: أنشئ عائلتك أو انضم إلى عائلة."),
  component: FamilyHome,
});

const tabs: { label: string; view?: View }[] = [{ label: "رسالة", view: "messages" }, { label: "صديق", view: "friends" }, { label: "العائلة" }];

type Family = Awaited<ReturnType<typeof fetchFamilies>>[number];

function Top({ family, place }: { family: Family | undefined; place: 1 | 2 | 3 }) {
  const first = place === 1;
  const body = (
    <>
      <FamilyLogo url={family?.logo_url} name={family?.name ?? "—"} className={`rounded-xl text-3xl ring-2 ring-gold ${first ? "size-24" : "size-[4.5rem]"} ${family ? "" : "opacity-40"}`} />
      <span className="mt-1.5 w-full truncate text-center text-sm font-bold text-on-media">{family?.name ?? "—"}</span>
      <span dir="ltr" className="h-4 text-xs text-on-media/80">
        {family ? `ID:${family.public_id}` : ""}
      </span>
      <span className={`frame-gold mt-2 grid w-full place-items-center rounded-t-md font-title text-2xl text-gold-brown ${first ? "h-14" : "h-9"}`}>{place}</span>
    </>
  );
  const className = `flex min-w-0 flex-1 flex-col items-center justify-end ${first ? "" : "pt-8"}`;
  return family ? (
    <Link to="/family/$familyId" params={{ familyId: family.id }} className={className} aria-label={`المركز ${place}: ${family.name}`}>
      {body}
    </Link>
  ) : (
    <div className={className}>{body}</div>
  );
}

function FamilyHome() {
  const { view } = Route.useSearch();
  const families = useQuery({ queryKey: keys.families, queryFn: fetchFamilies });
  const { user, myFamily } = useFamilyJoin();
  const list = families.data ?? [];

  return (
    <div className="min-h-dvh bg-stage">
      <main className="family-stage relative mx-auto min-h-dvh w-full max-w-[480px] overflow-x-clip pb-[calc(env(safe-area-inset-bottom)+12rem)] font-sans text-on-media">
        <header className="flex items-end justify-between px-4 pt-[calc(env(safe-area-inset-top)+2.25rem)]">
          <nav className="flex items-end gap-5" aria-label="الأقسام">
            {tabs.map((t) => {
              const active = t.view === view;
              return (
                <Link
                  key={t.label}
                  to="/family"
                  search={t.view ? { view: t.view } : {}}
                  replace
                  aria-current={active ? "page" : undefined}
                  className={`relative pb-2 text-outline-dark ${active ? "text-[20px] font-bold" : "text-[17px] opacity-85"}`}
                >
                  {t.label}
                  {active ? <span className="absolute inset-x-1.5 bottom-0 h-1 rounded-full bg-on-media" aria-hidden="true" /> : null}
                </Link>
              );
            })}
          </nav>
          <Link to="/family/rules" aria-label="قواعد العائلة" className="grid size-9 place-items-center pb-1.5">
            <CircleHelp className="size-6" />
          </Link>
        </header>

        {view === "messages" ? (
          <div className="px-3 pt-8">
            <EmptyPanel text="لا توجد رسائل بعد" />
          </div>
        ) : view === "friends" ? (
          <div className="px-3 pt-8">
            <EmptyPanel text="لا يوجد أصدقاء بعد" />
          </div>
        ) : (
          <>
            <section className="flex items-end gap-2 px-3 pt-8" aria-label="أفضل ثلاث عائلات">
              <Top family={list[1]} place={2} />
              <Top family={list[0]} place={1} />
              <Top family={list[2]} place={3} />
            </section>
            <div className="frame-gold h-1.5" />

            {families.isPending ? (
              <p className="py-8 text-center text-sm text-on-media/80">جارٍ التحميل…</p>
            ) : families.isError ? (
              <p role="alert" className="py-8 text-center text-sm text-on-media">
                تعذّر تحميل العائلات، أعد المحاولة لاحقًا.
              </p>
            ) : list.length === 0 ? (
              <p className="px-6 py-8 text-center text-sm text-on-media/80">لا توجد عائلات بعد. كن أول من ينشئ عائلة!</p>
            ) : (
              <ol className="divide-y divide-family-line/60" start={4}>
                {list.slice(3).map((f, i) => (
                  <li key={f.id}>
                    <Link to="/family/$familyId" params={{ familyId: f.id }} className="grid grid-cols-[1.75rem_auto_minmax(0,1fr)_auto] items-center gap-3 px-3 py-3">
                      <span className="text-center text-lg">{i + 4}</span>
                      <FamilyLogo url={f.logo_url} name={f.name} className="size-14 rounded-lg text-2xl" />
                      <span className="min-w-0">
                        <span className="block truncate text-[15px] font-bold">{f.name}</span>
                        <span dir="ltr" className="block text-end text-xs text-on-media/75">
                          ID:{f.public_id}
                        </span>
                      </span>
                      <span className="flex items-center gap-1 text-sm text-gold" dir="ltr">
                        <Users className="size-4" />
                        {f.members}/{FAMILY_MAX_MEMBERS}
                      </span>
                    </Link>
                  </li>
                ))}
              </ol>
            )}

            <div className="fixed inset-x-0 bottom-[calc(env(safe-area-inset-bottom)+6.5rem)] z-20 mx-auto grid w-full max-w-[480px] grid-cols-2 gap-3 px-4">
              {myFamily ? (
                <Link to="/family/$familyId" params={{ familyId: myFamily.id }} className="flex h-11 items-center justify-center gap-1.5 rounded-full bg-tile-pink text-base font-bold shadow-lg">
                  <Users className="size-5" />
                  عائلتي
                </Link>
              ) : (
                <Link to={user ? "/family/create" : "/auth"} className="flex h-11 items-center justify-center gap-1.5 rounded-full bg-tile-pink text-base font-bold shadow-lg">
                  <UserPlus className="size-5" />
                  انشاء
                </Link>
              )}
              <Link to="/family/join" className="flex h-11 items-center justify-center gap-1.5 rounded-full bg-teal text-base font-bold shadow-lg">
                <Plus className="size-5" strokeWidth={3} />
                اضافة
              </Link>
            </div>
          </>
        )}

        <BottomNav active="رسالة" />
      </main>
    </div>
  );
}
