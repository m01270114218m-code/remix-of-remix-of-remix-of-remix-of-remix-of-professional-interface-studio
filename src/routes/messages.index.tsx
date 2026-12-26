import { useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Bell, ChevronDown, ChevronLeft, Search, Users, UserPlus, X } from "lucide-react";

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

const rowClass = "grid w-full grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3.5 px-4 py-3.5 text-start transition-colors active:bg-muted";
const avatarClass = "size-[52px] rounded-full object-cover ring-2 ring-card shadow-soft";

function Messages() {
  const { view } = Route.useSearch();
  const [searching, setSearching] = useState(false);
  const [query, setQuery] = useState("");
  const search = query.trim().toLocaleLowerCase();

  return (
    <div className="min-h-dvh bg-surface">
      <main className="relative mx-auto flex min-h-dvh w-full max-w-[480px] flex-col overflow-x-clip bg-background pb-[calc(env(safe-area-inset-bottom)+7.5rem)] font-sans text-foreground shadow-soft">
        <header className="sticky top-0 z-20 flex items-center justify-between border-b border-border/60 bg-background/95 px-4 pb-3 pt-[calc(env(safe-area-inset-top)+0.8rem)] backdrop-blur-xl">
          <div className="min-w-0">
            {view === "friends" ? (
              <div className="flex items-center gap-2">
                <Link to="/messages" search={{}} aria-label="العودة للرسائل" className="grid size-9 place-items-center rounded-full active:bg-muted">
                  <ChevronLeft className="size-6" />
                </Link>
                <h1 className="text-[25px] font-extrabold leading-tight">الأصدقاء</h1>
              </div>
            ) : <h1 className="text-[28px] font-extrabold leading-tight">الرسائل</h1>}
          </div>
          <div className="flex items-center gap-1">
            <Link to="/messages" search={view === "friends" ? {} : { view: "friends" }} aria-label={view === "friends" ? "الرسائل" : "الأصدقاء"} className="grid size-10 place-items-center rounded-full text-foreground active:bg-muted">
              <Users className="size-[22px]" strokeWidth={2.2} />
            </Link>
            <button type="button" aria-label={searching ? "إغلاق البحث" : "فتح البحث"} aria-expanded={searching} onClick={() => { setSearching(!searching); setQuery(""); }} className="grid size-10 place-items-center rounded-full text-foreground active:bg-muted">
              {searching ? <X className="size-6" /> : <Search className="size-6" strokeWidth={2.3} />}
            </button>
          </div>
        </header>
        {searching ? (
          <div className="px-4 py-3">
            <label className="flex h-12 items-center gap-2.5 rounded-full border border-border bg-surface px-4 shadow-soft">
              <Search className="size-5 shrink-0 text-muted-foreground" />
              <input autoFocus value={query} onChange={(e) => setQuery(e.target.value)} placeholder={view === "friends" ? "ابحث عن صديق أو ID" : "ابحث في المحادثات"} aria-label="بحث" className="h-full min-w-0 flex-1 bg-transparent text-[15px] text-foreground outline-hidden placeholder:text-muted-foreground" />
            </label>
          </div>
        ) : null}
        <div className="flex-1 pt-1">
          <SignInGate>
            {(userId) => view === "friends" ? <Friends userId={userId} search={search} /> : <Inbox userId={userId} search={search} />}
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
    const channel = supabase.channel(`messenger-inbox-${userId}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "private_messages" }, () => {
        void queryClient.invalidateQueries({ queryKey: keys.conversations(userId) });
        void queryClient.invalidateQueries({ queryKey: keys.unreadMessages(userId) });
      })
      .subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, [queryClient, userId]);

  const fans = useQuery({ queryKey: keys.fans(userId), queryFn: () => fetchFans(userId) });
  const family = useQuery({ queryKey: keys.myFamily(userId), queryFn: () => fetchMyFamily(userId) });
  const chats = useQuery({ queryKey: keys.conversations(userId), queryFn: fetchConversations, refetchInterval: 15000 });
  const now = Date.now();
  const latest = fans.data?.[0];
  const visibleChats = (chats.data ?? []).filter((c) => !search || `${c.display_name ?? ""} ${c.body ?? ""}`.toLocaleLowerCase().includes(search));

  return (
    <div className="divide-y divide-border/60">
      {!search ? (
        <>
          <button type="button" onClick={() => setShowFans(!showFans)} aria-expanded={showFans} className={rowClass}>
            <span className="flex size-[52px] shrink-0 items-center justify-center rounded-full bg-gradient-primary text-primary-foreground shadow-soft"><UserPlus className="size-6" /></span>
            <span className="min-w-0">
              <span className="block truncate text-[17px] font-bold text-foreground">متابعون جدد</span>
              <span className="mt-1 block truncate text-[13.5px] text-muted-foreground">{latest ? `${latest.fan?.display_name ?? "مستخدم"} بدأ بمتابعتك` : "لا توجد متابعات جديدة"}</span>
            </span>
            <ChevronDown className={`size-5 text-muted-foreground transition-transform ${showFans ? "rotate-180" : ""}`} />
          </button>
          {showFans ? (fans.data ?? []).map((f) => (
            <Link key={f.follower_id} to="/profile/$userId" params={{ userId: f.follower_id }} className={`${rowClass} ps-8`}>
              <ProfileAvatar userId={f.follower_id} src={f.fan?.avatar_url ?? mask} className="size-11 rounded-full" />
              <span className="min-w-0"><UserDisplayName name={f.fan?.display_name ?? "مستخدم"} className="text-start text-[15px] font-semibold text-foreground" /></span>
              <span className="text-xs text-muted-foreground">{timeAgo(f.created_at, now)}</span>
            </Link>
          )) : null}
          {family.data ? (
            <Link to="/family/$familyId" params={{ familyId: family.data.id }} className={rowClass}>
              <span className="flex size-[52px] shrink-0 items-center justify-center rounded-full bg-gradient-sky text-primary-foreground shadow-soft"><Users className="size-6" /></span>
              <span className="min-w-0"><span className="block text-[17px] font-bold text-foreground">إشعار العائلة</span><span className="mt-1 block truncate text-[13.5px] text-muted-foreground">{family.data.name}</span></span>
              <ChevronLeft className="size-5 text-muted-foreground" />
            </Link>
          ) : null}
          <div className={rowClass}>
            <span className="flex size-[52px] shrink-0 items-center justify-center rounded-full bg-gradient-primary text-primary-foreground shadow-soft"><Bell className="size-6" fill="currentColor" /></span>
            <span className="min-w-0"><span className="block text-[17px] font-bold text-foreground">معلومات النظام</span><span className="mt-1 block truncate text-[13.5px] text-muted-foreground">إشعارات وتحديثات الوحدة العربية</span></span>
            <span />
          </div>
        </>
      ) : null}
      {visibleChats.map((c) => (
        <Link key={c.user_id} to="/messages/$userId" params={{ userId: c.user_id }} className={rowClass}>
          <ProfileAvatar userId={c.user_id} src={c.avatar_url ?? mask} className={avatarClass} />
          <span className="min-w-0">
            <UserDisplayName name={c.display_name ?? "مستخدم"} className="text-start text-[16.5px] font-bold text-foreground" />
            <span className="mt-1 block truncate text-[14px] text-muted-foreground">{c.from_me ? "أنت: " : ""}{c.body}</span>
          </span>
          <span className="flex flex-col items-end gap-2 self-start pt-1">
            <span className="whitespace-nowrap text-[12px] tabular-nums text-muted-foreground">{timeAgo(c.created_at, now)}</span>
            {c.unread > 0 ? <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-destructive px-1.5 text-[11px] font-bold text-destructive-foreground">{c.unread}</span> : null}
          </span>
        </Link>
      ))}
      <p className="py-5 text-center text-xs text-muted-foreground">
        {chats.isPending ? "جارٍ التحميل…" : chats.isError ? "تعذّر تحميل الرسائل" : visibleChats.length === 0 ? (search ? "لا توجد نتائج" : "لا توجد محادثات بعد") : "تم تحميل جميع المحادثات"}
      </p>
    </div>
  );
}

function Friends({ userId, search }: { userId: string; search: string }) {
  const friends = useQuery({ queryKey: keys.friends(userId), queryFn: fetchFriends });
  if (friends.isPending) return <p className="py-10 text-center text-sm text-muted-foreground">جارٍ التحميل…</p>;
  if (friends.isError) return <p role="alert" className="py-10 text-center text-sm text-destructive">تعذّر التحميل، أعد المحاولة لاحقًا.</p>;
  const visible = friends.data.filter((f) => !search || `${f.display_name ?? ""} ${f.public_id ?? ""}`.toLocaleLowerCase().includes(search));
  if (visible.length === 0) return <div className="px-6 py-12 text-center"><span className="mx-auto flex size-20 items-center justify-center rounded-full bg-surface text-muted-foreground"><Users className="size-9" /></span><p className="mt-3 text-sm text-muted-foreground">{search ? "لا توجد نتائج" : "لا يوجد أصدقاء بعد. عندما يتابعك شخص وتتابعه تصبحان صديقين."}</p></div>;
  return (
    <ul className="divide-y divide-border/60">
      {visible.map((f) => (
        <li key={f.user_id}>
          <Link to="/messages/$userId" params={{ userId: f.user_id }} className={rowClass}>
            <ProfileAvatar userId={f.user_id} src={f.avatar_url ?? mask} className={avatarClass} />
            <span className="min-w-0"><UserDisplayName name={f.display_name ?? "مستخدم"} className="text-start text-[16.5px] font-bold text-foreground" /><span className="mt-1 block text-[12px] tabular-nums text-muted-foreground">UID: {f.public_id}</span></span>
            <ChevronLeft className="size-5 text-muted-foreground" />
          </Link>
        </li>
      ))}
    </ul>
  );
}
