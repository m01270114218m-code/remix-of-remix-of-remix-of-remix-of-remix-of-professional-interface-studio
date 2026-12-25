import { createFileRoute, Link } from "@tanstack/react-router";
import { AlarmClock, Backpack } from "lucide-react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";

import emptyArt from "@/assets/empty.webp";
import { ScreenHeader } from "@/components/rooms/screen-header";
import { SvgaAssetPlayer } from "@/components/rooms/svga-player";
import { useAuthUser } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";
import { screenHead } from "@/lib/head";
import { fetchBag, keys } from "@/lib/rooms-data";
import { CATEGORY_LABELS, daysLeft, order, type Category } from "@/lib/store-catalog";

export const Route = createFileRoute("/bag")({
  validateSearch: (search: Record<string, unknown>): { cat?: Exclude<Category, "frame"> } => {
    const cat = search["cat"];
    return cat === "entry" || cat === "bubble" ? { cat } : {};
  },
  head: () => screenHead("حقيبتي", "العناصر التي اشتريتها من المتجر."),
  component: Bag,
});

function BagArt({ item, className = "" }: { item: { image: string; mimeType: string }; className?: string }) {
  if (item.mimeType.includes("svga")) {
    return <SvgaAssetPlayer src={item.image} className={className + " object-contain"} loops={1} staticFrame muteAudio />;
  }
  if (item.mimeType.startsWith("video/")) {
    return <video src={item.image} autoPlay muted loop playsInline preload="metadata" className={className + " object-contain"} />;
  }
  return <img src={item.image} alt="" loading="lazy" className={className + " object-contain"} />;
}

function Bag() {
  const { cat } = Route.useSearch();
  const category: Category = cat ?? "frame";
  const { user, loading } = useAuthUser();
  const userId = user?.id ?? "";
  const queryClient = useQueryClient();
  const bag = useQuery({ queryKey: keys.bag(userId), queryFn: () => fetchBag(userId), enabled: !!user });
  useEffect(() => {
    if (!userId) return;
    const refresh = () => { void queryClient.invalidateQueries({ queryKey: keys.bag(userId) }); };
    const channel = (supabase as any).channel("bag-sync-" + userId)
      .on("postgres_changes", { event: "*", schema: "public", table: "user_items", filter: "user_id=eq." + userId }, refresh)
      .on("postgres_changes", { event: "*", schema: "public", table: "app_catalog" }, refresh)
      .on("postgres_changes", { event: "*", schema: "public", table: "app_assets" }, refresh)
      .subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, [userId, queryClient]);
  const now = Date.now();
  const owned = (bag.data ?? []).filter((item) => item.kind === category);

  return (
    <div className="min-h-dvh bg-stage">
      <main className="relative mx-auto min-h-dvh w-full max-w-[480px] bg-store pb-[calc(env(safe-area-inset-bottom)+2rem)] font-sans text-on-media">
        <div className="store-sky absolute inset-x-0 top-0 h-72" />
        <div className="relative">
          <ScreenHeader title="حقيبتي" />
          <nav className="no-scrollbar mt-3 flex gap-2 overflow-x-auto px-3 pb-3" aria-label="أقسام الحقيبة">
            {order.map((key) => {
              const active = key === category;
              const first = bag.data?.find((item) => item.kind === key);
              return (
                <Link
                  key={key}
                  to="/bag"
                  search={key === "frame" ? {} : { cat: key }}
                  replace
                  aria-current={active ? "page" : undefined}
                  className={`relative flex w-[5.25rem] shrink-0 flex-col items-center gap-1 rounded-2xl px-1 pb-2 pt-2 ${
                    active ? "frame-gold p-[2px] font-bold text-gold shadow-[var(--shadow-card)]" : "border border-store-line bg-store-card text-on-media/90"
                  }`}
                >
                  {active ? <span className="absolute inset-[2px] rounded-[14px] bg-teal-deep" aria-hidden="true" /> : null}
                  {first ? (
                    <span className="relative grid h-12 w-12 place-items-center"><BagArt item={first} className="max-h-full max-w-full" /></span>
                  ) : (
                    <span className="relative grid h-12 w-12 place-items-center"><Backpack className="size-7 text-gold" /></span>
                  )}
                  <span className="relative w-full truncate text-center text-[13px]">{CATEGORY_LABELS[key]}</span>
                </Link>
              );
            })}
          </nav>

          {loading || (user && bag.isPending) ? (
            <p className="py-16 text-center text-sm text-on-media/70">جارٍ التحميل…</p>
          ) : bag.isError ? (
            <p role="alert" className="py-16 text-center text-sm text-on-media">
              تعذّر تحميل الحقيبة، أعد المحاولة لاحقًا.
            </p>
          ) : owned.length === 0 ? (
            <div className="flex flex-col items-center gap-4 pt-20 text-center">
              <img src={emptyArt} alt="" className="h-28 w-auto opacity-40" />
              <p className="text-base">لا توجد عناصر في هذا القسم</p>
            </div>
          ) : (
            <ul className="grid grid-cols-2 gap-2.5 px-3">
              {owned.map((item) => (
                <li key={item.catalog_id} className="flex flex-col items-center overflow-hidden rounded-2xl border-2 border-store-line/60 bg-store-card pb-3">
                  <span className="flex w-full">
                    <span className="flex items-center gap-1 rounded-ee-xl bg-store-line/70 px-2.5 py-1 text-xs text-gold-light">
                      <AlarmClock className="size-3.5 text-gold" />
                      {item.expires_at ? "باقي " + daysLeft(item.expires_at, now) + " يوماً" : "دائم"}
                    </span>
                    {item.equipped ? <span className="ms-auto me-2 mt-1 text-[10px] text-mint">مفعّل</span> : null}
                  </span>
                  <span className="grid aspect-square w-[78%] place-items-center py-1">
                    <BagArt item={item} className="max-h-full max-w-full drop-shadow-lg" />
                  </span>
                  <span className="max-w-full truncate px-2 text-[13px]">{item.name}</span>
                  {item.quantity > 1 ? <span className="mt-1 text-xs text-gold-light">×{item.quantity}</span> : null}
                </li>
              ))}
            </ul>
          )}
        </div>
      </main>
    </div>
  );
}
