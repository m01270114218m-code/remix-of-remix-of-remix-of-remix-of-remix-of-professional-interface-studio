import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ChevronRight, Search } from "lucide-react";
import { useMemo, useState } from "react";
import { SignInGate } from "@/components/rooms/settings-screen";
import { screenHead } from "@/lib/head";
import { fetchFriends } from "@/lib/rooms-data";

export const Route = createFileRoute("/friends")({
  head: () => screenHead("الأصدقاء", "قائمة الأصدقاء."),
  component: () => <SignInGate>{(userId) => <Friends userId={userId} />}</SignInGate>,
});

function Friends({ userId }: { userId: string }) {
  const [query, setQuery] = useState("");
  const friendsQuery = useQuery({ queryKey: ["messages-friends", userId], queryFn: fetchFriends });
  const friends = (friendsQuery.data ?? []) as any[];
  const shown = useMemo(() => {
    const q = query.trim();
    if (!q) return friends;
    const numericId = q.match(/^(?:(?:uid|id)\s*[:#-]?\s*)?(\d+)$/i)?.[1];
    if (numericId) return friends.filter((friend) => String(friend.uid ?? friend.public_id ?? "") === numericId);
    const normalized = q.toLocaleLowerCase();
    return friends.filter((friend) => String(friend.display_name ?? friend.name ?? "").toLocaleLowerCase().includes(normalized));
  }, [friends, query]);
  return <div className="min-h-dvh bg-surface"><div className="mx-auto flex min-h-dvh w-full max-w-[430px] flex-col bg-background shadow-soft">
    <header className="flex items-center gap-3 px-3 pb-3 pt-4"><Link to="/messages" aria-label="رجوع" className="grid size-10 place-items-center rounded-full active:bg-muted"><ChevronRight className="size-7" /></Link><h1 className="flex-1 text-[24px] font-extrabold text-foreground">الأصدقاء</h1></header>
    <label className="mx-4 mb-3 flex h-12 items-center gap-2.5 rounded-full bg-surface px-4"><Search className="size-5 shrink-0 text-muted-foreground" /><input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="ابحث بالاسم أو رقم الـ ID" className="h-full min-w-0 flex-1 bg-transparent text-[16px] text-foreground outline-hidden placeholder:text-muted-foreground" /></label>
    <main className="flex-1 pt-1">{shown.map((friend,index) => { const id=String(friend.friend_id ?? friend.user_id ?? friend.id ?? friend.profile_id ?? ""); const name=String(friend.display_name ?? friend.name ?? "مستخدم"); return <Link key={id || index} to="/messages/$userId" params={{userId:id}} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3.5 px-4 py-3.5 active:bg-muted"><span className="relative flex size-[52px] shrink-0 items-center justify-center overflow-hidden rounded-full bg-gradient-to-br from-sky-300 to-indigo-500 text-2xl text-white shadow-soft ring-2 ring-card">{friend.avatar_url || friend.avatar ? <img src={friend.avatar_url ?? friend.avatar} alt="" className="size-full object-cover" /> : name.slice(0,1)}{friend.is_online || friend.online ? <span className="absolute bottom-0 end-0 size-3.5 rounded-full bg-emerald-500 ring-2 ring-card" /> : null}</span><span className="min-w-0"><span className="block truncate text-[17px] font-bold text-foreground">{name}</span><span className="mt-1 block truncate text-[14.5px] text-muted-foreground" dir="ltr">ID: {friend.uid ?? friend.public_id ?? ""}</span></span><ChevronRight className="size-5 text-muted-foreground" /></Link>; })}
    {friendsQuery.isLoading ? <p className="py-10 text-center text-sm text-muted-foreground">جارٍ تحميل الأصدقاء…</p> : null}
    {!friendsQuery.isLoading && shown.length === 0 ? <p className="py-10 text-center text-sm text-muted-foreground">{query ? "لا توجد نتائج" : "لا يوجد أصدقاء بعد"}</p> : null}
    </main>
  </div></div>;
}
