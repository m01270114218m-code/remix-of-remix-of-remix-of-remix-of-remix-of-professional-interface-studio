import { useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ChevronDown, ChevronLeft, Search, Users, X } from "lucide-react";

import mask from "@/assets/mask.webp";
import { BottomNav } from "@/components/rooms/bottom-nav";
import { ProfileAvatar, UserDisplayName } from "@/components/rooms/bits";
import { SignInGate } from "@/components/rooms/settings-screen";
import { supabase } from "@/integrations/supabase/client";
import { screenHead } from "@/lib/head";
import { fetchConversations, fetchFans, fetchFriends, fetchMyFamily, keys, timeAgo } from "@/lib/rooms-data";

type View = "friends";

export const Route = createFileRoute("/messages/")({
  validateSearch: (search: Record<string, unknown>): { view?: View } => (search["view"] === "friends" ? { view: "friends" } : {}),
  head: () => screenHead("الرسائل", "رسائلك الخاصة وأصدقاؤك."),
  component: Messages,
});

const rowClass = "grid w-full grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3.5 px-4 py-3.5 text-start transition-colors active:bg-chip";
const avatarClass = "size-[52px] rounded-full object-cover ring-2 ring-card shadow-sm";

function Messages() {
  const { view } = Route.useSearch();
  const [searching, setSearching] = useState(false);
  const [query, setQuery] = useState("");
  const search = query.trim().toLocaleLowerCase();

  return (
    <div className="min-h-dvh bg-stage">
      <main className="relative mx-auto flex min-h-dvh w-full max-w-[480px] flex-col overflow-x-clip bg-mint pb-[calc(env(safe-area-inset-bottom)+7.5rem)] font-sans text-ink">
        <header className="sticky top-0 z-20 flex items-center justify-between border-b border-chip-border/40 bg-mint/95 px-4 pb-3 pt-[calc(env(safe-area-inset-top)+0.8rem)] backdrop-blur-xl">
          <div className="min-w-0">
            {view === "friends" ? (
              <div className="flex items-center gap-2">
                <Link to="/messages" search={{}} aria-label="العودة للرسائل" className="grid size-9 place-items-center rounded-full active:bg-chip">
                  <ChevronLeft className="size-6" />
                </Link>
                <h1 className="text-[25px] font-extrabold leading-tight">الأصدقاء</h1>
              </div>
            ) : (
              <h1 className="text-[28px] font-extrabold leading-tight">الرسائل</h1>
            )}
          </div>
          <div className="flex items-center gap-1">
            <Link
              to="/messages"
              search={view === "friends" ? {} : { view: "friends" }}
              aria-label={view === "friends" ? "الرسائل" : "الأصدقاء"}
              className="grid size-10 place-items-center rounded-full text-ink transition-colors active:bg-chip"
            >
              <Users className="size-[22px]" strokeWidth={2.2} />
            </Link>
            <button
              type="button"
              aria-label={searching ? "إغلاق البحث" : "فتح البحث"}
              aria-expanded={searching}
              onClick={() => { setSearching(!searching); setQuery(""); }}
              className="grid size-10 place-items-center rounded-full text-ink transition-colors active:bg-chip"
            >
              {searching ? <X className="size-6" /> : <Search className="size-6" strokeWidth={2.3} />}
            </button>
          </div>
        </header>
        {searching ? (
          <div className="px-4 py-3">
            <label className="flex h-12 items-center gap-2.5 rounded-full border border-chip-border/60 bg-surface px-4 shadow-sm">
              <Search className="size-5 shrink-0 text-ink-soft" />
              <input
                autoFocus
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={view === "friends" ? "ابحث عن صديق" : "ابحث في المحادثات"}
                aria-label="بحث"
                className="h-full min-w-0 flex-1 bg-transparent text-[15px] text-ink outline-hidden placeholder:text-ink-soft"
              />
            </label>
          </div>
        ) : null}
        <div className="flex-1 pt-1">
          <SignInGate>
            {(userId) => view === "friends"
              ? <Friends userId={userId} search={search} />
              : <Inbox userId={userId} search={search} />}
          </SignInGate>
        </div>
        <BottomNav active="رسالة" />
      </main>
    </div>
  );
}

function Inbox({ userId, search }: { userId: string; search: string }) {
  const queryClient = useQueryClient();
  const [showFans, setShowFans] = useState(false);
  useEffect(() => {
    const channel = supabase.channel(`inbox-${userId}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "direct_messages", filter: `recipient_id=eq.${userId}` }, () => {
        void queryClient.invalidateQueries({ queryKey: keys.conversations(userId) });
        void queryClient.invalidateQueries({ queryKey: ["messages", userId, "unread"] });
      })
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "private_messages" }, () => {
        void queryClient.invalidateQueries({ queryKey: keys.conversations(userId) });
        void queryClient.invalidateQueries({ queryKey: ["messages", userId, "unread"] });
      })
      .subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, [queryClient, userId]);

  const fans = useQuery({ queryKey: keys.fans(userId), queryFn: () => fetchFans(userId) });
  const family = useQuery({ queryKey: keys.myFamily(userId), queryFn: () => fetchMyFamily(userId) });
  const chats = useQuery({ queryKey: keys.conversations(userId), queryFn: fetchConversations, refetchInterval: 15_000 });
  const now = Date.now();
  const latest = fans.data?.[0];
  const visibleChats = (chats.data ?? []).filter((c) =>
    !search || `${c.display_name ?? ""} ${c.body ?? ""}`.toLocaleLowerCase().includes(search)
  );

  return (
    <div className="divide-y divide-chip-border/40">
      {!search ? (
        <>
          <button type="button" onClick={() => setShowFans(!showFans)} aria-expanded={showFans} className={rowClass}>
            <img src={iconFans} alt="" className="size-[52px] object-contain" />
            <span className="min-w-0">
              <span className="block truncate text-[16px] font-bold text-ink">معجبين جدد</span>
              <span className="mt-1 block truncate text-[13px] text-ink-soft">{latest ? `${latest.fan?.display_name ?? "مستخدم"} بدأ متابعتك` : "لا يوجد معجبون بعد"}</span>
            </span>
            <ChevronDown className={`size-5 text-ink-soft transition-transform ${showFans ? "rotate-180" : ""}`} />
          </button>
          {showFans ? (fans.data ?? []).map((f) => (
            <Link key={f.follower_id} to="/profile/$userId" params={{ userId: f.follower_id }} className={`${rowClass} ps-8`}>
              <ProfileAvatar userId={f.follower_id} src={f.fan?.avatar_url ?? mask} className="size-11" />
              <UserDisplayName name={f.fan?.display_name ?? "مستخدم"} className="text-start text-[15px] text-ink" />
              <span className="text-xs text-ink-soft">{timeAgo(f.created_at, now)}</span>
            </Link>
          )) : null}
          {family.data ? (
            <Link to="/family/$familyId" params={{ familyId: family.data.id }} className={rowClass}>
              <img src={iconFamily} alt="" className="size-[52px] object-contain" />
              <span className="min-w-0">
                <span className="block text-[16px] font-bold text-ink">إشعار العائلة</span>
                <span className="mt-1 block truncate text-[13px] text-ink-soft">{family.data.name}</span>
              </span>
              <ChevronLeft className="size-5 text-ink-soft" />
            </Link>
          ) : (
            <Link to="/family" className={rowClass}>
              <img src={iconFamily} alt="" className="size-[52px] object-contain" />
              <span className="min-w-0">
                <span className="block text-[16px] font-bold text-ink">إشعار العائلة</span>
                <span className="mt-1 block truncate text-[13px] text-ink-soft">لم تنضم إلى عائلة بعد</span>
              </span>
              <ChevronLeft className="size-5 text-ink-soft" />
            </Link>
          )}
        </>
      ) : null}
      {visibleChats.map((c) => (
        <Link key={c.user_id} to="/messages/$userId" params={{ userId: c.user_id }} className={rowClass}>
          <ProfileAvatar userId={c.user_id} src={c.avatar_url ?? mask} className={avatarClass} />
          <span className="min-w-0">
            <UserDisplayName name={c.display_name ?? "مستخدم"} className="text-start text-[16px] font-bold text-ink" />
            <span className="mt-1 block truncate text-[13.5px] text-ink-soft">
              {c.from_me ? "أنت: " : ""}{c.body}
            </span>
          </span>
          <span className="flex flex-col items-end gap-2 self-start pt-1">
            <span className="whitespace-nowrap text-[12px] tabular-nums text-ink-soft">{timeAgo(c.created_at, now)}</span>
            {c.unread > 0 ? <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-badge-red px-1.5 text-[11px] font-bold text-on-media">{c.unread}</span> : null}
          </span>
        </Link>
      ))}
      <p className="py-5 text-center text-xs text-ink-soft">
        {chats.isPending ? "جارٍ التحميل…" : chats.isError ? "تعذّر تحميل الرسائل" : visibleChats.length === 0 ? (search ? "لا توجد نتائج" : "لا توجد محادثات بعد") : "تم تحميل جميع المحادثات"}
      </p>
    </div>
  );
}

import iconFans from "@/assets/fans.webp";
import iconFamily from "@/assets/family-note.webp";

function Friends({ userId, search }: { userId: string; search: string }) {
  const friends = useQuery({ queryKey: keys.friends(userId), queryFn: () => fetchFriends(userId) });
  if (friends.isPending) return <p className="py-10 text-center text-sm text-ink-soft">جارٍ التحميل…</p>;
  if (friends.isError) return <p role="alert" className="py-10 text-center text-sm text-destructive">تعذّر التحميل، أعد المحاولة لاحقًا.</p>;
  const visible = friends.data.filter((f) => !search || `${f.display_name ?? ""} ${f.public_id ?? ""}`.toLocaleLowerCase().includes(search));
  if (visible.length === 0)
    return (
      <div className="px-6 py-12 text-center">
        <img src={iconFans} alt="" className="mx-auto size-20 object-contain" />
        <p className="mt-3 text-sm text-ink-soft">{search ? "لا توجد نتائج" : "لا يوجد أصدقاء بعد. عندما تتابع شخصًا ويتابعك تصبحان صديقين."}</p>
      </div>
    );
  return (
    <ul className="divide-y divide-chip-border/40">
      {visible.map((f) => (
        <li key={f.user_id}>
          <Link to="/messages/$userId" params={{ userId: f.user_id }} className={rowClass}>
            <ProfileAvatar userId={f.user_id} src={f.avatar_url ?? mask} className={avatarClass} />
            <span className="min-w-0">
              <UserDisplayName name={f.display_name ?? "مستخدم"} className="text-start text-[16px] font-bold text-ink" />
              <span className="mt-1 block text-[12px] tabular-nums text-ink-soft">UID:{f.public_id}</span>
            </span>
            <ChevronLeft className="size-5 text-ink-soft" />
          </Link>
        </li>
      ))}
    </ul>
  );
}
