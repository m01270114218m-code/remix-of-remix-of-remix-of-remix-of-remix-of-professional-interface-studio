import { createFileRoute, Link } from "@tanstack/react-router";
import { Search, X } from "lucide-react";
import { useMemo, useState } from "react";

import { Avatar, GenderBadge, Presence, RoomBadge, Screen, TopBar } from "@/components/messenger-demo-ui";
import { useChatStore } from "@/lib/messenger-demo-store";
import { UserName } from "@/components/app/ui";

export const Route = createFileRoute("/messages/friends")({
  head: () => ({
    meta: [
      { title: "الأصدقاء" },
      { name: "description", content: "قائمة الأصدقاء وحالة كل صديق." },
      { property: "og:title", content: "الأصدقاء" },
      { property: "og:description", content: "قائمة الأصدقاء وحالة كل صديق." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: FriendsPage,
});

function FriendsPage() {
  const { friends, blocked } = useChatStore();
  const [query, setQuery] = useState("");
  const shown = useMemo(() => {
    const value = query.trim();
    if (!value) return friends;
    const numericId = value.match(/^(?:(?:uid|id)\\s*[:#-]?\\s*)?(\\d+)$/i)?.[1];
    if (numericId) return friends.filter((person) => person.uid === numericId);
    const normalized = value.toLocaleLowerCase();
    return friends.filter((person) => person.name.toLocaleLowerCase().includes(normalized));
  }, [friends, query]);

  return (
    <Screen className="bg-card">
      <TopBar title={`الأصدقاء(${friends.length})`} />
      <label className="mx-4 mb-2 flex h-11 items-center gap-2.5 rounded-full bg-surface px-4">
        <Search className="size-5 shrink-0 text-muted-foreground" />
        <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="ابحث عن صديق بالاسم أو ID" className="h-full min-w-0 flex-1 bg-transparent text-[15px] text-foreground outline-hidden placeholder:text-muted-foreground" />
        {query ? <button type="button" aria-label="مسح البحث" onClick={() => setQuery("")}><X className="size-4 text-muted-foreground" /></button> : null}
      </label>
      <main className="min-h-0 flex-1 overflow-y-auto pt-1">
        {shown.length === 0 && (
          <p className="px-4 py-16 text-center text-sm text-muted-foreground">
            {query ? "لا يوجد صديق بهذا الاسم أو المعرّف" : "لا يوجد أصدقاء حتى الآن"}
          </p>
        )}
        <ul>
          {shown.map((person) => (
            <li key={person.id}>
              <Link
                to="/messages/$userId"
                params={{ userId: person.id }}
                className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3.5 px-4 py-3.5 transition-colors active:bg-muted"
              >
                <Avatar person={person} showOnline />
                <div className="min-w-0">
                  <p className="flex items-center gap-1.5 text-[17px] font-bold leading-snug text-foreground">
                    {person.flag && <span className="shrink-0">{person.flag}</span>}
                    <UserName uid={person.id} name={person.name} className="block min-w-0 truncate text-start text-[17px] font-bold leading-snug text-foreground" />
                  </p>
                  <div className="mt-1.5 flex items-center gap-2">
                    <GenderBadge person={person} />
                    <Presence person={person} />
                  </div>
                </div>
                {blocked.includes(person.id) ? (
                  <span className="rounded-full bg-destructive/10 px-2.5 py-1 text-[12.5px] font-semibold text-destructive">
                    محظور
                  </span>
                ) : person.room ? (
                  <RoomBadge room={person.room} />
                ) : (
                  <span />
                )}
              </Link>
            </li>
          ))}
        </ul>
      </main>
    </Screen>
  );
}
