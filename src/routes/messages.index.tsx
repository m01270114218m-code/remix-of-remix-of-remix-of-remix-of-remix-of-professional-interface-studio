import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Bell, Search, Users, X } from "lucide-react";
import { useMemo, useState } from "react";
import { SignInGate } from "@/components/rooms/settings-screen";
import { screenHead } from "@/lib/head";
import { fetchFriends, fetchConversations } from "@/lib/rooms-data";

export const Route = createFileRoute("/messages/")({
  head: () => screenHead("الرسائل", "قائمة الرسائل والمحادثات."),
  component: MessagesPage,
});

function MessagesPage() {
  return <SignInGate>{(userId) => <MessagesContent userId={userId} />}</SignInGate>;
}

function MessagesContent({ userId }: { userId: string }) {
  const [query, setQuery] = useState("");
  const [searching, setSearching] = useState(false);
  const friendsQuery = useQuery({ queryKey: ["messages-friends", userId], queryFn: fetchFriends });
  const conversationsQuery = useQuery({ queryKey: ["messages-conversations", userId], queryFn: fetchConversations, refetchInterval: 5000 });
  const friends = (friendsQuery.data ?? []) as any[];
  const conversations = (conversationsQuery.data ?? []) as any[];
  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return friends.filter((f) => {
      const name = String(f.display_name ?? f.name ?? "");
      const uid = String(f.uid ?? f.public_id ?? f.friend_uid ?? "");
      return !q || name.toLowerCase().includes(q) || uid.includes(q);
    });
  }, [friends, query]);

  return (
    <div className="min-h-dvh bg-surface">
      <div className="relative mx-auto flex min-h-dvh w-full max-w-[430px] flex-col bg-background shadow-soft">
        <header className="flex items-center justify-between px-4 pb-2 pt-4">
          <h1 className="text-[28px] font-extrabold leading-tight text-foreground">الرسائل</h1>
          <div className="flex items-center gap-1">
            <Link to="/friends" aria-label="الأصدقاء" className="flex size-10 items-center justify-center rounded-full active:bg-muted"><Users className="size-6" strokeWidth={2.2} /></Link>
            <button type="button" aria-label={searching ? "إغلاق البحث" : "فتح البحث"} onClick={() => { setSearching(!searching); setQuery(""); }} className="flex size-10 items-center justify-center rounded-full active:bg-muted">
              {searching ? <X className="size-6" strokeWidth={2.4} /> : <Search className="size-6" strokeWidth={2.4} />}
            </button>
          </div>
        </header>
        {searching && <div className="px-4 py-2"><label className="flex h-12 items-center gap-2.5 rounded-full bg-surface px-4"><Search className="size-5 shrink-0 text-muted-foreground" /><input autoFocus value={query} onChange={(e) => setQuery(e.target.value)} placeholder="ابحث بالاسم أو رقم الـ ID" aria-label="البحث" className="h-full min-w-0 flex-1 bg-transparent text-[16px] text-foreground outline-hidden placeholder:text-muted-foreground" /></label></div>}
        <main className="flex-1 pt-2">
          {shown.map((friend, index) => {
            const id = String(friend.friend_id ?? friend.user_id ?? friend.id ?? friend.profile_id ?? "");
            const conversation = conversations.find((c) => String(c.other_user_id ?? c.user_id ?? c.friend_id ?? c.profile_id ?? "") === id);
            const title = String(friend.display_name ?? friend.name ?? "مستخدم");
            const preview = String(conversation?.last_message ?? conversation?.body ?? conversation?.message ?? "");
            const unread = Number(conversation?.unread ?? conversation?.unread_count ?? 0);
            return <Link key={id || index} to="/messages/$userId" params={{ userId: id }} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3.5 px-4 py-3.5 transition-colors active:bg-muted">
              <span className="relative flex size-[52px] shrink-0 items-center justify-center overflow-hidden rounded-full bg-gradient-to-br from-sky-300 to-indigo-500 text-2xl text-white shadow-soft ring-2 ring-card">
                {friend.avatar_url ? <img src={friend.avatar_url} alt="" className="size-full object-cover" /> : title.slice(0,1)}
                {friend.is_online || friend.online ? <span className="absolute bottom-0 end-0 size-3.5 rounded-full bg-emerald-500 ring-2 ring-card" /> : null}
              </span>
              <span className="min-w-0"><span className="block truncate text-[17px] font-bold leading-snug text-foreground">{title}</span><span className="mt-1 block truncate text-[14.5px] leading-snug text-muted-foreground">{query.trim() ? "ID: " + String(friend.uid ?? friend.public_id ?? "") : preview}</span></span>
              <span className="flex flex-col items-end gap-1.5 self-start pt-1"><span className="text-[12.5px] leading-none tabular-nums text-muted-foreground">{conversation?.last_message_at ? new Date(conversation.last_message_at).toLocaleTimeString("ar-EG", { hour: "2-digit", minute: "2-digit" }) : ""}</span>{unread > 0 ? <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1.5 text-[11.5px] font-bold leading-none text-primary-foreground">{unread}</span> : null}</span>
            </Link>;
          })}
          {friendsQuery.isLoading ? <p className="py-10 text-center text-sm text-muted-foreground">جارٍ تحميل المحادثات…</p> : null}
          {!friendsQuery.isLoading && shown.length === 0 ? <p className="px-4 py-10 text-center text-sm text-muted-foreground">{query ? "لا توجد نتائج" : "لا توجد محادثات بعد"}</p> : null}
          <Link to="/system" className="mt-2 grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3.5 px-4 py-3.5 active:bg-muted"><span className="flex size-[52px] items-center justify-center rounded-full bg-gradient-to-br from-violet-500 to-fuchsia-500 text-white shadow-soft"><Bell className="size-6" /></span><span className="min-w-0"><span className="block text-[17px] font-bold text-foreground">معلومات النظام</span><span className="block truncate text-[14.5px] text-muted-foreground">إشعارات ومعلومات التطبيق</span></span></Link>
        </main>
      </div>
    </div>
  );
}
