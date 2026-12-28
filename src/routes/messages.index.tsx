import { createFileRoute, Link } from "@tanstack/react-router";
import { Bell, Search, UserPlus, Users, X } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";

import { Avatar, Screen } from "@/components/messenger-demo-ui";
import { UserName } from "@/components/app/ui";
import { searchPeople, useChatStore, type Person } from "@/lib/messenger-demo-store";
import { useSystemNotices } from "@/lib/system-notices";

export const Route = createFileRoute("/messages/")({
  head: () => ({
    meta: [
      { title: "الرسائل" },
      { name: "description", content: "قائمة الرسائل والمحادثات وطلبات المتابعة." },
      { property: "og:title", content: "الرسائل" },
      { property: "og:description", content: "قائمة الرسائل والمحادثات وطلبات المتابعة." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: MessagesPage,
});

function Row({
  icon,
  title,
  preview,
  time,
  badge,
}: {
  icon: ReactNode;
  title: ReactNode;
  preview: string;
  time: string;
  badge?: number;
}) {
  return (
    <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3.5 px-4 py-3.5 transition-colors active:bg-muted">
      {icon}
      <div className="min-w-0">
        <p className="truncate text-[17px] font-bold leading-snug text-foreground">{title}</p>
        <p className="mt-1 truncate text-[14.5px] leading-snug text-muted-foreground">{preview}</p>
      </div>
      <div className="flex flex-col items-end gap-1.5 self-start pt-1">
        <span className="text-[12.5px] leading-none tabular-nums text-muted-foreground">{time}</span>
        {badge ? (
          <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-notify px-1.5 text-[11.5px] font-bold leading-none tabular-nums text-primary-foreground">
            {badge}
          </span>
        ) : null}
      </div>
    </div>
  );
}

function MessagesPage() {
  const { friends, requests, chats } = useChatStore();
  const { data: systemGroups } = useSystemNotices();
  const systemPreview = systemGroups?.[0]?.notices?.[0]?.body ?? "لا توجد إشعارات جديدة";
  const [query, setQuery] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [searching, setSearching] = useState(false);
  const [searchResults, setSearchResults] = useState<Person[]>([]);
  const [searchError, setSearchError] = useState("");
  const q = query.trim();
  useEffect(() => {
    let active = true;
    if (!q) { setSearchResults([]); setSearchError(""); return; }
    const timer = window.setTimeout(() => {
      setSearching(true);
      void searchPeople(q).then((rows) => { if (active) setSearchResults(rows); })
        .catch((error) => { if (active) setSearchError(error instanceof Error ? error.message : "تعذّر البحث"); })
        .finally(() => { if (active) setSearching(false); });
    }, 250);
    return () => { active = false; window.clearTimeout(timer); };
  }, [q]);

  return (
    <Screen className="bg-card">
      <header className="flex items-center justify-between px-4 pb-2 pt-4">
        <h1 className="text-[28px] font-extrabold leading-tight text-foreground">الرسائل</h1>
        <div className="flex items-center gap-1">
          <Link
            to="/messages/friends"
            aria-label="الأصدقاء"
            className="flex size-10 items-center justify-center rounded-full active:bg-muted"
          >
            <Users className="size-6" strokeWidth={2.2} />
          </Link>
          <button
            type="button"
            aria-label={searchOpen ? "إغلاق البحث" : "فتح البحث"}
            aria-expanded={searchOpen}
            onClick={() => {
              setSearchOpen(!searchOpen);
              setQuery("");
            }}
            className="flex size-10 items-center justify-center rounded-full active:bg-muted"
          >
            {searchOpen ? (
              <X className="size-6" strokeWidth={2.4} />
            ) : (
              <Search className="size-6" strokeWidth={2.4} />
            )}
          </button>
        </div>
      </header>

      {searchOpen && (
        <div className="px-4 py-2">
          <label className="flex h-12 items-center gap-2.5 rounded-full bg-surface px-4">
            <Search className="size-5 shrink-0 text-muted-foreground" />
            <input
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="ابحث عن المستخدم بالاسم أو ID"
              aria-label="ابحث عن المستخدم بالاسم أو ID"
              className="h-full min-w-0 flex-1 bg-transparent text-[16px] tabular-nums text-foreground outline-hidden placeholder:text-muted-foreground"
            />
          </label>
        </div>
      )}

      <main className="flex-1 pt-2">
        {!q && (
          <>
            <Link to="/messages/system" className="block">
              <Row
                icon={
                  <span className="flex size-[52px] shrink-0 items-center justify-center rounded-full bg-gradient-primary text-primary-foreground shadow-soft">
                    <Bell className="size-6" fill="currentColor" />
                  </span>
                }
                title="معلومات النظام"
                preview={systemPreview}
                time="23:35"
              />
            </Link>
            <Link to="/messages/requests" className="block">
              <Row
                icon={
                  <span className="flex size-[52px] shrink-0 items-center justify-center rounded-full bg-gradient-sky text-primary-foreground shadow-soft">
                    <UserPlus className="size-6" fill="currentColor" />
                  </span>
                }
                title={`طلبات المتابعة(${requests.length})`}
                preview={requests.length > 0 ? "طلب متابعة جديد" : "لا توجد طلبات متابعة جديدة"}
                time="23:35"
                badge={requests.length}
              />
            </Link>
          </>
        )}
        {(q ? searchResults : friends).map((friend) => {
          const last = (chats[friend.id] ?? []).at(-1);
          return (
            <Link key={friend.id} to="/messages/$userId" params={{ userId: friend.id }} className="block">
              <Row
                icon={<Avatar person={friend} showOnline />}
                title={<UserName uid={friend.id} name={friend.name} className="block truncate text-start text-[17px] font-bold leading-snug text-foreground" />}
                preview={q ? `ID: ${friend.uid}` : (last?.text ?? "")}
                time={last?.time ?? ""}
              />
            </Link>
          );
        })}
        {q && searching && <p className="px-4 py-5 text-center text-sm text-muted-foreground">جارٍ البحث…</p>}
        {q && searchError && <p role="alert" className="px-4 py-5 text-center text-sm text-destructive">{searchError}</p>}
        {q && !searching && !searchError && searchResults.length === 0 && (
          <p className="px-4 py-10 text-center text-sm text-muted-foreground">لا توجد نتائج</p>
        )}
      </main>
    </Screen>
  );
}
