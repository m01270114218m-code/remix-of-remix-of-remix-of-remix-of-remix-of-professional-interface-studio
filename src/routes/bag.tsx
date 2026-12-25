import { useEffect } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { AlarmClock, ShoppingBag } from "lucide-react";
import { SvgaAssetPlayer } from "@/components/rooms/svga-player";

import emptyArt from "@/assets/empty.webp";
import { ScreenHeader } from "@/components/rooms/screen-header";
import { useAuthUser } from "@/hooks/use-auth";
import { screenHead } from "@/lib/head";
import { fetchBag, fetchBagCatalog, keys, setCatalogItemEquipped, type StoreCatalogKind } from "@/lib/rooms-data";
import { daysLeft } from "@/lib/store-catalog";
import { supabase } from "@/integrations/supabase/client";

const STORE_CATEGORIES: { id: StoreCatalogKind; label: string }[] = [
  { id: "frame", label: "إطارات الصور" },
  { id: "entry", label: "الدخوليات" },
  { id: "bubble", label: "فقاعات الدردشة" },
  { id: "sid", label: "الأرقام المميزة" },
];

export const Route = createFileRoute("/bag")({
  validateSearch: (search: Record<string, unknown>): { cat?: StoreCatalogKind } => {
    const cat = search["cat"];
    return STORE_CATEGORIES.some((entry) => entry.id === cat) ? { cat: cat as StoreCatalogKind } : {};
  },
  head: () => screenHead("حقيبتي", "العناصر التي اشتريتها من المتجر."),
  component: Bag,
});

function BagArt({ image, mimeType }: { image: string; mimeType: string }) {
  const mime = mimeType.toLowerCase();
  if (mime.includes("svga") || image.toLowerCase().includes(".svga")) return <SvgaAssetPlayer src={image} className="size-full" loops={0} muteAudio />;
  if (mime.startsWith("video/")) return <video src={image} autoPlay muted loop playsInline preload="metadata" className="max-h-full max-w-full object-contain" />;
  if (mime.startsWith("audio/")) return <span className="text-xs text-gold-light">ملف صوتي</span>;
  return <img src={image} alt="" loading="lazy" decoding="async" className="max-h-full max-w-full object-contain drop-shadow-lg" />;
}

function Bag() {
  const { cat } = Route.useSearch();
  const category: StoreCatalogKind = cat ?? "frame";
  const { user, loading } = useAuthUser();
  const userId = user?.id ?? "";
  const bag = useQuery({ queryKey: keys.bag(userId), queryFn: () => fetchBag(userId), enabled: !!user });
  const catalog = useQuery({ queryKey: ["bag-catalog", userId], queryFn: () => fetchBagCatalog(userId), enabled: !!user, staleTime: 30_000 });
  const queryClient = useQueryClient();
  useEffect(() => {
    if (!userId) return;
    const channel = supabase.channel('bag-live-' + userId)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'user_items', filter: 'user_id=eq.' + userId }, () => {
        void queryClient.invalidateQueries({ queryKey: keys.bag(userId) });
        void queryClient.invalidateQueries({ queryKey: ['bag-catalog', userId] });
      })
      .subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, [userId, queryClient]);
  const equip = useMutation({
    mutationFn: ({ id, equipped }: { id: string; equipped: boolean }) => setCatalogItemEquipped(id, equipped),
    onSuccess: (_result, variables) => {
      toast.success(variables.equipped ? "تم ارتداء العنصر" : "تم خلع العنصر");
      void queryClient.invalidateQueries({ queryKey: keys.bag(userId) });
      void queryClient.invalidateQueries({ queryKey: ["profile-frame"] });
      void queryClient.invalidateQueries({ queryKey: ["profile-bubble"] });
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : "تعذر تغيير العنصر"),
  });
  const catalogById = new Map((catalog.data ?? []).map((item) => [item.id, item]));
  const now = Date.now();
  const owned = (bag.data ?? []).flatMap((row) => {
    const item = catalogById.get(row.catalog_id);
    return item && item.kind === category
      ? [{ ...item, userItemId: row.id, equipped: row.equipped, days: row.expires_at ? daysLeft(row.expires_at, now) : null }]
      : [];
  });

  return (
    <div className="min-h-dvh bg-stage">
      <main className="relative mx-auto min-h-dvh w-full max-w-[480px] bg-store pb-[calc(env(safe-area-inset-bottom)+2rem)] font-sans text-on-media">
        <div className="store-sky absolute inset-x-0 top-0 h-72" />
        <div className="relative">
          <ScreenHeader title="حقيبتي" />
          <nav className="no-scrollbar mt-3 flex gap-2 overflow-x-auto px-3 pb-3" aria-label="أقسام الحقيبة">
            {STORE_CATEGORIES.map((entry) => {
              const active = entry.id === category;
              const firstItem = (catalog.data ?? []).find((item) => item.kind === entry.id);
              return (
                <Link
                  key={entry.id}
                  to="/bag"
                  search={entry.id === "frame" ? {} : { cat: entry.id }}
                  replace
                  aria-current={active ? "page" : undefined}
                  className={`relative flex w-[5.25rem] shrink-0 flex-col items-center gap-1 rounded-2xl px-1 pb-2 pt-2 ${
                    active ? "frame-gold p-[2px] font-bold text-gold shadow-[var(--shadow-card)]" : "border border-store-line bg-store-card text-on-media/90"
                  }`}
                >
                  {active ? <span className="absolute inset-[2px] rounded-[14px] bg-teal-deep" aria-hidden="true" /> : null}
                  <span className="relative grid size-12 place-items-center">
                    {firstItem?.image && firstItem.mimeType.startsWith("image/") ? (
                      <img src={firstItem.image} alt="" className="h-12 w-auto object-contain" />
                    ) : <ShoppingBag className="size-6 text-gold" />}
                  </span>
                  <span className="relative w-full truncate text-center text-[11px]">{entry.label}</span>
                </Link>
              );
            })}
          </nav>

          {loading || (user && (bag.isPending || catalog.isPending)) ? (
            <p className="py-16 text-center text-sm text-on-media/70">جارٍ التحميل…</p>
          ) : bag.isError || catalog.isError ? (
            <p role="alert" className="py-16 text-center text-sm text-on-media">
              تعذّر التحميل، أعد المحاولة لاحقًا.
            </p>
          ) : owned.length === 0 ? (
            <div className="flex flex-col items-center gap-4 pt-20 text-center">
              <img src={emptyArt} alt="" className="h-28 w-auto opacity-40" />
              <p className="text-base">لا يوجد شيء في حقيبتك بهذا القسم</p>
            </div>
          ) : (
            <ul className="grid grid-cols-2 gap-2.5 px-3">
              {owned.map((item) => (
                <li key={item.id} className="flex flex-col items-center overflow-hidden rounded-2xl border-2 border-store-line/60 bg-store-card pb-3">
                  <span className="flex w-full">
                    <span className="flex items-center gap-1 rounded-ee-xl bg-store-line/70 px-2.5 py-1 text-xs text-gold-light">
                      <AlarmClock className="size-3.5 text-gold" />
                      {item.days === null ? "دائم" : `باقي ${item.days} يوما`}
                    </span>
                  </span>
                  <span className="relative flex aspect-square w-[78%] items-center justify-center overflow-hidden py-1">
                    {item.image ? (
                      <BagArt image={item.image} mimeType={item.mimeType} />
                    ) : (
                      <span className="grid size-full place-items-center rounded-xl bg-store-line/40 text-center text-xs text-gold-light">{item.name}</span>
                    )}
                  </span>
                  <span className="max-w-full truncate px-2 text-[13px]">{item.name}</span>
                  {(["frame", "entry", "bubble"] as StoreCatalogKind[]).includes(item.kind) ? (
                    <button
                      type="button"
                      disabled={equip.isPending}
                      onClick={() => equip.mutate({ id: item.userItemId, equipped: !item.equipped })}
                      className={item.equipped
                        ? "mt-2 h-8 rounded-full border border-gold/70 bg-gold/15 px-4 text-xs font-bold text-gold-light disabled:opacity-50"
                        : "btn-gold mt-2 h-8 rounded-full px-4 text-xs font-bold disabled:opacity-50"}
                    >
                      {item.equipped ? "خلع" : "ارتداء"}
                    </button>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </div>
      </main>
    </div>
  );
}
