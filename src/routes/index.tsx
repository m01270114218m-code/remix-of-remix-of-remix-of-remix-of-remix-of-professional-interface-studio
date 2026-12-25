import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Search, X, Loader2 } from "lucide-react";

import bg from "@/assets/bg.webp";
import icSearch from "@/assets/ic-search.webp";
import icPalace from "@/assets/ic-palace.webp";
import icTrophy from "@/assets/ic-trophy.webp";
import { BottomNav } from "@/components/rooms/bottom-nav";
import { PopularTab } from "@/components/rooms/popular-tab";
import { MineTab } from "@/components/rooms/mine-tab";
import { MomentsTab } from "@/components/rooms/moments-tab";
import { MeTab } from "@/components/rooms/me-tab";
import { useAuthUser } from "@/hooks/use-auth";
import { fetchMyRoom } from "@/lib/rooms-data";
import { supabase } from "@/integrations/supabase/client";

type TabKey = "mine" | "moments" | "me";

export const Route = createFileRoute("/")({
  validateSearch: (search: Record<string, unknown>): { tab?: TabKey; topic?: string } => {
    const tab = search["tab"];
    const topic = search["topic"];
    if (tab === "moments" && (typeof topic === "string" || typeof topic === "number")) return { tab, topic: String(topic) };
    return tab === "mine" || tab === "moments" || tab === "me" ? { tab } : {};
  },
  head: () => ({
    meta: [
      { title: "الغرف الشائعة — غرف الصوت" },
      { name: "description", content: "اكتشف أشهر الغرف الصوتية، غرفتك ومتابعاتك، ولحظات المستخدمين." },
      { property: "og:title", content: "الغرف الشائعة — غرف الصوت" },
      { property: "og:description", content: "اكتشف أشهر الغرف الصوتية، غرفتك ومتابعاتك، ولحظات المستخدمين." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

const tabs: { label: string; search: { tab?: TabKey } }[] = [
  { label: "مِلكِي", search: { tab: "mine" } },
  { label: "شائع", search: {} },
  { label: "اللحظات", search: { tab: "moments" } },
];

function Index() {
  const { tab, topic } = Route.useSearch();
  const navigate = useNavigate();
  const { user } = useAuthUser();
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchId, setSearchId] = useState("");
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState("");
  const myRoom = useQuery({ queryKey: ["my-room-shortcut", user?.id], queryFn: () => fetchMyRoom(user!.id), enabled: !!user, staleTime: 30_000 });
  const openMyRoom = async () => {
    if (!user) { await navigate({ to: "/auth" }); return; }
    try { const room = myRoom.data ?? await fetchMyRoom(user.id); if (room?.id) await navigate({ to: "/room/$roomId", params: { roomId: room.id } }); else await navigate({ to: "/", search: { tab: "mine" } }); }
    catch { await navigate({ to: "/", search: { tab: "mine" } }); }
  };
  const findUser = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const id = searchId.trim();
    if (!/^\\d{1,20}$/.test(id)) { setSearchError("اكتب ID المستخدم بالأرقام فقط"); return; }
    setSearching(true); setSearchError("");
    try {
      const { data, error } = await supabase.from("profiles").select("id").or("uid.eq." + id + ",public_id.eq." + id).limit(1).maybeSingle();
      if (error) throw error;
      if (!data?.id) { setSearchError("لم يتم العثور على حساب بهذا ID"); return; }
      setSearchOpen(false); setSearchId("");
      await navigate({ to: "/profile/$userId", params: { userId: data.id } });
    } catch (error) { setSearchError(error instanceof Error ? error.message : "تعذر البحث الآن"); }
    finally { setSearching(false); }
  };
  const popular = tab === undefined;
  const me = tab === "me";
  const nav = me ? ("أنا" as const) : ("الغرفة" as const);

  return (
    <div className="min-h-dvh bg-stage">
      <main className="relative mx-auto min-h-dvh w-full max-w-[480px] overflow-x-clip bg-mint pb-[calc(env(safe-area-inset-bottom)+7.5rem)] font-sans text-ink">
        {/* sky */}
        <div className={`absolute inset-x-0 top-0 overflow-hidden ${popular ? "aspect-[72/50]" : "h-[calc(env(safe-area-inset-top)+11rem)]"}`}>
          <img src={bg} alt="" fetchPriority="high" className="w-full object-cover object-top" />
          <div className="absolute inset-x-0 bottom-0 h-24 bg-linear-to-t from-mint to-transparent" />
        </div>
        <img
          src={icTrophy}
          alt=""
          className="pointer-events-none absolute -top-10 left-[55%] w-[20%] max-w-20 opacity-95 drop-shadow-lg"
        />

        {me ? (
          <div className="relative">
            <MeTab />
          </div>
        ) : (
        <div className="relative">
          <header className="flex items-end justify-between px-4 pt-[calc(env(safe-area-inset-top)+2.75rem)]">
            <nav className="flex items-end gap-5" aria-label="الأقسام">
              {tabs.map((t) => {
                const active = t.search.tab === tab;
                return (
                  <Link
                    key={t.label}
                    to="/"
                    search={t.search}
                    replace
                    aria-current={active ? "page" : undefined}
                    className={`relative pb-2 font-display text-on-media text-outline-dark transition-all ${
                      active ? "text-[22px] font-bold" : "text-[18px] opacity-90"
                    }`}
                  >
                    {t.label}
                    {active ? (
                      <svg viewBox="0 0 40 10" className="absolute -bottom-1 left-1/2 h-2.5 w-10 -translate-x-1/2" aria-hidden="true">
                        <path d="M2 3 Q12 0 22 3 T38 2 M10 8 Q20 5 32 7" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
                      </svg>
                    ) : null}
                  </Link>
                );
              })}
            </nav>
            <div className="flex items-center gap-3.5 pb-1.5">
              <button type="button" aria-label="غرفتي" onClick={() => void openMyRoom()}>
                <img src={icPalace} alt="" className="h-7 w-auto drop-shadow" />
              </button>
              <button type="button" aria-label="بحث عن حساب بالـ ID" onClick={() => { setSearchError(""); setSearchOpen(true); }}>
                <img src={icSearch} alt="" className="h-7 w-auto -scale-x-100 drop-shadow" />
              </button>
            </div>
          </header>

          {popular ? <PopularTab /> : tab === "mine" ? <div className="pt-8"><MineTab /></div> : <div className="pt-8"><MomentsTab topic={topic} /></div>}
        </div>
        )}

        <BottomNav active={nav} />
      </main>
    </div>
  );
}
