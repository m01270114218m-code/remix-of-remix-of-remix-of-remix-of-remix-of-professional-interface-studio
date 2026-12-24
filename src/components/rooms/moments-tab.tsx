import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ImagePlus, PenLine } from "lucide-react";

import mask from "@/assets/mask.webp";
import { useAuthUser } from "@/hooks/use-auth";
import { fetchProfile, keys } from "@/lib/rooms-data";
import { SectionTitle } from "./bits";
import { MomentComposer } from "./moment-composer";
import { MomentFeed } from "./moment-feed";

const fabClass =
  "btn-gold fixed bottom-[calc(env(safe-area-inset-bottom)+6.5rem)] left-[max(1rem,calc(50%-240px+1rem))] z-30 grid size-12 place-items-center rounded-full shadow-lg";

export function MomentsTab() {
  const { user } = useAuthUser();
  const userId = user?.id ?? "";
  const [open, setOpen] = useState(false);
  const profile = useQuery({ queryKey: keys.profile(userId), queryFn: () => fetchProfile(userId), enabled: !!user });
  const avatar = profile.data?.avatar_url ?? null;

  return (
    <div className="space-y-2.5 px-3 pt-2">
      <SectionTitle>أحدث اللحظات</SectionTitle>

      <div className="frame-gold rounded-2xl p-[1.5px] shadow-[var(--shadow-card)]">
        <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2.5 rounded-[15px] bg-surface p-2.5">
          <img src={avatar ?? mask} alt="" referrerPolicy="no-referrer" className="size-10 rounded-full object-cover ring-2 ring-gold" />
          {user ? (
            <>
              <button type="button" onClick={() => setOpen(true)} className="h-10 rounded-full bg-chip px-4 text-start text-sm text-ink-soft">
                بماذا تفكّر الآن؟
              </button>
              <button type="button" onClick={() => setOpen(true)} aria-label="نشر صورة" className="grid size-10 place-items-center rounded-full bg-chip text-teal">
                <ImagePlus className="size-5" />
              </button>
            </>
          ) : (
            <Link to="/auth" className="col-span-2 flex h-10 items-center rounded-full bg-chip px-4 text-sm text-ink-soft">
              سجّل الدخول لتنشر لحظتك
            </Link>
          )}
        </div>
      </div>

      <MomentFeed emptyText="لا توجد لحظات بعد. كن أول من ينشر!" />

      {user ? (
        <button type="button" onClick={() => setOpen(true)} aria-label="نشر لحظة" className={fabClass}>
          <PenLine className="size-6" />
        </button>
      ) : (
        <Link to="/auth" aria-label="سجّل الدخول لنشر لحظة" className={fabClass}>
          <PenLine className="size-6" />
        </Link>
      )}

      {user ? (
        <MomentComposer open={open} onOpenChange={setOpen} userId={userId} name={profile.data?.display_name ?? "…"} avatar={avatar} />
      ) : null}
    </div>
  );
}
