import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { CircleHelp, User } from "lucide-react";

import crest from "@/assets/gift-crest.webp";
import { EmptyPanel, FamilyLogo } from "@/components/rooms/bits";
import { ScreenHeader } from "@/components/rooms/screen-header";
import { JOIN_LABEL, useFamilyJoin } from "@/hooks/use-family";
import { screenHead } from "@/lib/head";
import { FAMILY_MAX_MEMBERS, fetchFamilies, keys } from "@/lib/rooms-data";

export const Route = createFileRoute("/family/join")({
  head: () => screenHead("انضمام للعائلة", "تصفّح العائلات واطلب الانضمام إلى عائلة."),
  component: Join,
});

const pill = "grid h-8 min-w-16 place-items-center rounded-full bg-sun px-3 text-sm text-on-media disabled:opacity-50";

function Join() {
  const families = useQuery({ queryKey: keys.families, queryFn: fetchFamilies });
  const { user, ready, stateOf, act } = useFamilyJoin();

  return (
    <div className="min-h-dvh bg-stage">
      <main className="mx-auto min-h-dvh w-full max-w-[480px] bg-surface pb-10 font-sans text-ink">
        <ScreenHeader
          title="انضمام للعائلة"
          back="family"
          action={
            <Link to="/family/rules" aria-label="قواعد العائلة" className="grid size-9 place-items-center">
              <CircleHelp className="size-6" />
            </Link>
          }
        />
        {families.isPending ? (
          <p className="py-10 text-center text-sm text-ink-soft">جارٍ التحميل…</p>
        ) : families.isError ? (
          <p role="alert" className="py-10 text-center text-sm text-destructive">
            تعذّر تحميل العائلات، أعد المحاولة لاحقًا.
          </p>
        ) : families.data.length === 0 ? (
          <div className="px-3 pt-6">
            <EmptyPanel text="لا توجد عائلات بعد" />
          </div>
        ) : (
          <ul className="mt-4 space-y-2.5 px-3">
            {families.data.map((f) => {
              const state = stateOf(f);
              return (
                <li key={f.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-lg bg-page p-2.5">
                  <Link to="/family/$familyId" params={{ familyId: f.id }} className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3">
                    <FamilyLogo url={f.logo_url} name={f.name} className="size-14 rounded-lg text-2xl" />
                    <span className="min-w-0">
                      <span className="flex items-center gap-1.5">
                        <span className="truncate text-[15px]">{f.name}</span>
                        <img src={crest} alt="" className="size-5 shrink-0 object-contain" />
                      </span>
                      <span className="block truncate text-xs text-ink-soft">{f.badge}</span>
                      <span className="mt-0.5 flex items-center gap-1 text-xs text-ink-soft" dir="ltr" style={{ justifyContent: "flex-end" }}>
                        <User className="size-3.5" />
                        {f.members}/{FAMILY_MAX_MEMBERS}
                      </span>
                    </span>
                  </Link>
                  {!user ? (
                    <Link to="/auth" className={pill}>
                      طلب
                    </Link>
                  ) : state === "member" ? (
                    <Link to="/family/$familyId" params={{ familyId: f.id }} className={pill}>
                      {JOIN_LABEL.member}
                    </Link>
                  ) : (
                    <button type="button" disabled={!ready || act.isPending || state === "full" || state === "elsewhere"} onClick={() => act.mutate(f)} className={pill}>
                      {JOIN_LABEL[state]}
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </main>
    </div>
  );
}
