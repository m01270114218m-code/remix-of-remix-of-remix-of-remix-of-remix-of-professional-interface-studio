import { useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Bell, ChevronDown, ChevronLeft, Gift } from "lucide-react";

import bg from "@/assets/bg.webp";
import mask from "@/assets/mask.webp";
import { BottomNav } from "@/components/rooms/bottom-nav";
import { ProfileAvatar, UserDisplayName } from "@/components/rooms/bits";
import { icon3d } from "@/components/rooms/icons3d";
import { SignInGate } from "@/components/rooms/settings-screen";
import { supabase } from "@/integrations/supabase/client";
import { screenHead } from "@/lib/head";
import { fetchConversations, fetchFans, fetchFriends, fetchMyFamily, keys, timeAgo } from "@/lib/rooms-data";
import { useQueryClient } from "@tanstack/react-query";

type View = "friends";

export const Route = createFileRoute("/messages/")({
  validateSearch: (search: Record<string, unknown>): { view?: View } => (search["view"] === "friends" ? { view: "friends" } : {}),
  head: () => screenHead("رسالة", "رسائلك الخاصة وأصدقاؤك."),
  component: Messages,
});

const tabs: { label: string; view?: View }[] = [{ label: "رسالة" }, { label: "صديق", view: "friends" }];
const rowClass = "grid w-full grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 px-4 py-2.5 text-start";
const avatarClass = "size-12 rounded-full object-cover ring-2 ring-gold";

function Messages() {
  const { view } = Route.useSearch();
  return (
    <div className="min-h-dvh bg-stage">
      <main className="relative mx-auto min-h-dvh w-full max-w-[480px] overflow-x-clip bg-mint pb-[calc(env(safe-area-inset-bottom)+7.5rem)] font-sans text-ink">
        <div className="absolute inset-x-0 top-0 h-44 overflow-hidden">
          <img src={bg} alt="" fetchPriority="high" className="w-full object-cover object-top" />
          <div className="absolute inset-x-0 bottom-0 h-20 bg-linear-to-t from-mint to-transparent" />
        </div>
        <div className="relative">
          <nav className="flex items-end gap-5 px-4 pt-[calc(env(safe-area-inset-top)+2.75rem)]" aria-label="الأقسام">
            {tabs.map((t) => {
              const active = t.view === view;
              return (
                <Link
                  key={t.label}
                  to="/messages"
                  search={t.view ? { view: t.view } : {}}
                  replace
                  aria-current={active ? "page" : undefined}
                  className={`relative pb-2 text-on-media text-outline-dark ${active ? "text-[22px] font-bold" : "text-[18px] opacity-90"}`}
                >
                  {t.label}
                  {active ? <span className="absolute inset-x-1.5 bottom-0 h-1 rounded-full bg-on-media" aria-hidden="true" /> : null}
                </Link>
              );
            })}
          </nav>
          <div className="pt-10">
            <SignInGate>{(userId) => (view === "friends" ? <Friends userId={userId} /> : <Inbox userId={userId} />)}</SignInGate>
          </div>
        </div>
        <BottomNav active="رسالة" />
      </main>
    </div>
  );
}

function Circle({ label, icon }: { label: string; icon: string }) {
  return (
    <>
      <img src={icon} alt="" className="size-16 object-contain drop-shadow-md" />
      <span className="text-[13px]">{label}</span>
    </>
  );
}

const circleClass = "flex flex-col items-center gap-1";

function Inbox({ userId }: { userId: string }) {
  const queryClient = useQueryClient();
  const [showFans, setShowFans] = useState(false);
  const [showSystem, setShowSystem] = useState(true);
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
      .on("postgres_changes", { event: "*", schema: "public", table: "app_notifications" }, (payload) => {
        const row = (payload.new ?? payload.old) as { user_id?: string | null };
        if (!row.user_id || row.user_id === userId) void queryClient.invalidateQueries({ queryKey: ["user-notifications", userId] });
      })
      .subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, [queryClient, userId]);
  const fans = useQuery({ queryKey: keys.fans(userId), queryFn: () => fetchFans(userId) });
  const systemMessages = useQuery({
    queryKey: ["user-notifications", userId],
    queryFn: async () => {
      const [notificationsResult, receiptsResult] = await Promise.all([
        (supabase as any).from("app_notifications")
          .select("id,user_id,kind,title,body,coins,read_at,created_at")
          .or("user_id.is.null,user_id.eq." + userId)
          .order("created_at", { ascending: false })
          .limit(100),
        (supabase as any).from("app_notification_reads").select("notification_id,read_at").eq("user_id", userId),
      ]);
      if (notificationsResult.error) throw notificationsResult.error;
      if (receiptsResult.error) throw receiptsResult.error;
      const receipts = new Map((receiptsResult.data ?? []).map((row) => [row.notification_id, row.read_at]));
      return (notificationsResult.data ?? []).map((item) => ({
        ...item,
        read_at: item.user_id === userId ? item.read_at : receipts.get(item.id) ?? null,
      }));
    },
    refetchInterval: 30_000,
  });
  const family = useQuery({ queryKey: keys.myFamily(userId), queryFn: () => fetchMyFamily(userId) });
  const chats = useQuery({ queryKey: keys.conversations(userId), queryFn: fetchConversations, refetchInterval: 15_000 });
  const now = Date.now();
  const latest = fans.data?.[0];

  return (
    <>
      <div className="grid grid-cols-4 px-2 pb-4">
        <Link to="/cp" className={circleClass}>
          <Circle label="العلاقة" icon={icon3d.relation} />
        </Link>
        <Link to="/records/rewards" search={{}} className={circleClass}>
          <Circle label="المكافأة" icon={icon3d.rewards} />
        </Link>
        <Link to="/settings/about" className={circleClass}>
          <Circle label="رسمي" icon={icon3d.official} />
        </Link>
        <Link to="/events" className={circleClass}>
          <Circle label="اعلان" icon={icon3d.announce} />
        </Link>
      </div>

      <div className="divide-y divide-chip-border/40 bg-surface">
        <button type="button" onClick={() => setShowSystem(!showSystem)} aria-expanded={showSystem} className={rowClass}>
          <span className="grid size-12 place-items-center rounded-xl bg-primary/10 text-primary"><Bell className="size-6" /></span>
          <span className="min-w-0">
            <span className="block text-[15px] font-bold">رسائل النظام</span>
            <span className="block truncate text-xs text-ink-soft">
              {systemMessages.data?.filter((item) => !item.read_at).length ?? 0} رسائل غير مقروءة
            </span>
          </span>
          <ChevronDown className={`size-5 text-ink-soft ${showSystem ? "rotate-180" : ""}`} />
        </button>
        {showSystem ? (systemMessages.data ?? []).map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={async () => {
              if (item.read_at) return;
              const { error } = await (supabase as any).rpc("mark_app_notification_read", { p_notification_id: item.id });
              if (error) return;
              await queryClient.invalidateQueries({ queryKey: ["user-notifications", userId] });
            }}
            className={`${rowClass} ps-8 ${item.read_at ? "opacity-70" : "bg-primary/5"}`}
          >
            <span className="grid size-10 place-items-center rounded-full bg-primary/10 text-primary">{item.kind === "reward" || item.kind === "gift" ? <Gift className="size-5" /> : <Bell className="size-5" />}</span>
            <span className="min-w-0">
              <span className="block truncate text-sm font-bold">{item.title}</span>
              <span className="block line-clamp-2 text-xs text-ink-soft">{item.body}</span>
              <span className="block text-[10px] text-ink-soft">{item.kind === "gift" ? "هدية مستلمة" : item.kind === "reward" ? "مكافأة" : item.kind === "official" ? "رسالة رسمية" : "إشعار نظام"} · {timeAgo(item.created_at, now)}</span>
              {Number(item.coins ?? 0) > 0 ? <span className="block text-[10px] font-bold text-gold-brown">{Number(item.coins).toLocaleString("en-US")} عملة</span> : null}
            </span>
            {!item.read_at ? <span className="size-2 rounded-full bg-badge-red" /> : <span />}
          </button>
        )) : null}
        {systemMessages.isError ? <p className="px-4 py-3 text-xs text-destructive">تعذّر تحميل رسائل النظام</p> : null}
        <button type="button" onClick={() => setShowFans(!showFans)} aria-expanded={showFans} className={rowClass}>
          <img src={icon3d.fans} alt="" className="size-12 object-contain" />
          <span className="min-w-0">
            <span className="block text-[15px] font-bold">معجبين جدد</span>
            <span className="block truncate text-xs text-ink-soft">{latest ? `${latest.fan?.display_name ?? "مستخدم"} بدأ متابعتك` : "لا يوجد معجبون بعد"}</span>
          </span>
          <ChevronDown className={`size-5 text-ink-soft ${showFans ? "rotate-180" : ""}`} />
        </button>
        {showFans
          ? (fans.data ?? []).map((f) => (
              <Link key={f.follower_id} to="/profile/$userId" params={{ userId: f.follower_id }} className={`${rowClass} ps-8`}>
                <ProfileAvatar userId={f.follower_id} src={f.fan?.avatar_url ?? mask} className="size-10" />
                <UserDisplayName name={f.fan?.display_name ?? "مستخدم"} className="text-start text-sm text-ink" />
                <span className="text-xs text-ink-soft">{timeAgo(f.created_at, now)}</span>
              </Link>
            ))
          : null}
        {family.data ? (
          <Link to="/family/$familyId" params={{ familyId: family.data.id }} className={rowClass}>
            <img src={icon3d.familyNote} alt="" className="size-12 object-contain" />
            <span className="min-w-0">
              <span className="block text-[15px] font-bold">إشعار العائلة</span>
              <span className="block truncate text-xs text-ink-soft">{family.data.name}</span>
            </span>
            <ChevronLeft className="size-5 text-ink-soft" />
          </Link>
        ) : (
          <Link to="/family" className={rowClass}>
            <img src={icon3d.familyNote} alt="" className="size-12 object-contain" />
            <span className="min-w-0">
              <span className="block text-[15px] font-bold">إشعار العائلة</span>
              <span className="block truncate text-xs text-ink-soft">لم تنضم إلى عائلة بعد</span>
            </span>
            <ChevronLeft className="size-5 text-ink-soft" />
          </Link>
        )}
        {(chats.data ?? []).map((c) => (
          <Link key={c.user_id} to="/messages/$userId" params={{ userId: c.user_id }} className={rowClass}>
            <ProfileAvatar userId={c.user_id} src={c.avatar_url ?? mask} className={avatarClass} />
            <span className="min-w-0">
              <UserDisplayName name={c.display_name ?? "مستخدم"} className="text-start text-[15px] text-ink" />
              <span className="block truncate text-xs text-ink-soft">
                {c.from_me ? "أنت: " : ""}
                {c.body}
              </span>
            </span>
            <span className="flex flex-col items-end gap-1">
              <span className="text-xs text-ink-soft">{timeAgo(c.created_at, now)}</span>
              {c.unread > 0 ? <span className="min-w-5 rounded-full bg-badge-red px-1.5 text-center text-xs leading-5 text-on-media">{c.unread}</span> : null}
            </span>
          </Link>
        ))}
      </div>
      <p className="py-4 text-center text-xs text-ink-soft">
        {chats.isPending ? "جارٍ التحميل…" : chats.isError ? "تعذّر تحميل الرسائل" : "تم تحميل جميع المحتويات"}
      </p>
    </>
  );
}

function Friends({ userId }: { userId: string }) {
  const friends = useQuery({ queryKey: keys.friends(userId), queryFn: fetchFriends });
  if (friends.isPending) return <p className="py-10 text-center text-sm text-ink-soft">جارٍ التحميل…</p>;
  if (friends.isError) return <p role="alert" className="py-10 text-center text-sm text-destructive">تعذّر التحميل، أعد المحاولة لاحقًا.</p>;
  if (friends.data.length === 0)
    return (
      <div className="bg-surface px-6 py-8 text-center">
        <img src={icon3d.fans} alt="" className="mx-auto size-20 object-contain" />
        <p className="mt-2 text-sm text-ink-soft">لا يوجد أصدقاء بعد. عندما تتابع شخصًا ويتابعك تصبحان صديقين.</p>
      </div>
    );
  return (
    <ul className="divide-y divide-chip-border/40 bg-surface">
      {friends.data.map((f) => (
        <li key={f.user_id}>
          <Link to="/messages/$userId" params={{ userId: f.user_id }} className={rowClass}>
            <ProfileAvatar userId={f.user_id} src={f.avatar_url ?? mask} className={avatarClass} />
            <span className="min-w-0">
              <UserDisplayName name={f.display_name ?? "مستخدم"} className="text-start text-[15px] text-ink" />
              <span className="block text-xs text-ink-soft">UID:{f.public_id}</span>
            </span>
            <ChevronLeft className="size-5 text-ink-soft" />
          </Link>
        </li>
      ))}
    </ul>
  );
}
