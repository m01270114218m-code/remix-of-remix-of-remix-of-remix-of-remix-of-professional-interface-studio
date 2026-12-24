import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";

import mask from "@/assets/mask.webp";
import { useAuthUser } from "@/hooks/use-auth";
import { fetchProfile, fetchTopics, keys } from "@/lib/rooms-data";
import { icon3d } from "./icons3d";
import { SectionTitle } from "./bits";
import { MomentComposer } from "./moment-composer";
import { MomentFeed } from "./moment-feed";

const fabClass =
  "btn-gold fixed bottom-[calc(env(safe-area-inset-bottom)+6.5rem)] left-[max(1rem,calc(50%-240px+1rem))] z-30 grid size-12 place-items-center rounded-full shadow-lg";

export function MomentsTab({ topic }: { topic?: string | undefined }) {
  const { user } = useAuthUser();
  const userId = user?.id ?? "";
  const [open, setOpen] = useState(false);
  const profile = useQuery({ queryKey: keys.profile(userId), queryFn: () => fetchProfile(userId), enabled: !!user });
  const avatar = profile.data?.avatar_url ?? null;
  const topics = useQuery({ queryKey: keys.topics, queryFn: fetchTopics });

  return (
    <div className="space-y-2.5 px-3 pt-2">
      {(topics.data ?? []).length > 0 ? (
        <>
          <SectionTitle>مواضيع مميزة</SectionTitle>
          <ul className="no-scrollbar flex gap-2 overflow-x-auto pb-1">
            {(topics.data ?? []).map((t) => (
              <li key={t.topic} className="w-40 shrink-0">
                <Link to="/" search={t.topic === topic ? { tab: "moments" } : { tab: "moments", topic: t.topic }} aria-current={t.topic === topic ? "true" : undefined} className={`grid grid-cols-[auto_minmax(0,1fr)] items-center gap-2 rounded-2xl p-2 shadow-sm ${t.topic === topic ? "bg-mint ring-2 ring-teal" : "bg-surface ring-1 ring-gold/40"}`}>
                  <img src={icon3d.topic} alt="" className="size-10 object-contain" />
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-bold">#{t.topic}</span>
                    <span className="block text-xs text-ink-soft">{t.moments} الحالة</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </>
      ) : null}

      <SectionTitle>{topic ? `#${topic}` : "أحدث اللحظات"}</SectionTitle>

      <div className="frame-gold rounded-2xl p-[1.5px] shadow-[var(--shadow-card)]">
        <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2.5 rounded-[15px] bg-surface p-2.5">
          <img src={avatar ?? mask} alt="" referrerPolicy="no-referrer" className="size-10 rounded-full object-cover ring-2 ring-gold" />
          {user ? (
            <>
              <button type="button" onClick={() => setOpen(true)} className="h-10 rounded-full bg-chip px-4 text-start text-sm text-ink-soft">
                بماذا تفكّر الآن؟
              </button>
              <button type="button" onClick={() => setOpen(true)} aria-label="نشر صورة" className="grid size-10 place-items-center rounded-full bg-chip text-teal">
                <img src={icon3d.photo} alt="" className="size-7 object-contain" />
              </button>
            </>
          ) : (
            <Link to="/auth" className="col-span-2 flex h-10 items-center rounded-full bg-chip px-4 text-sm text-ink-soft">
              سجّل الدخول لتنشر لحظتك
            </Link>
          )}
        </div>
      </div>

      <MomentFeed topic={topic} emptyText="لا توجد لحظات بعد. كن أول من ينشر!" />

      {user ? (
        <button type="button" onClick={() => setOpen(true)} aria-label="نشر لحظة" className={fabClass}>
          <img src={icon3d.pen} alt="" className="size-9 object-contain" />
        </button>
      ) : (
        <Link to="/auth" aria-label="سجّل الدخول لنشر لحظة" className={fabClass}>
          <img src={icon3d.pen} alt="" className="size-9 object-contain" />
        </Link>
      )}

      {user ? (
        <MomentComposer open={open} onOpenChange={setOpen} userId={userId} name={profile.data?.display_name ?? "…"} initialTopic={topic} />
      ) : null}
    </div>
  );
}
