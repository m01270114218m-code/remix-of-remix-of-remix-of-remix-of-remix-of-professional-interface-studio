import { useEffect, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AlarmClock, Backpack, Play, Plus, Send, ShoppingBag } from "lucide-react";
import { toast } from "sonner";

import coin from "@/assets/coin.webp";
import mask from "@/assets/mask.webp";
import { ScreenHeader } from "@/components/rooms/screen-header";
import { ConfirmCard } from "@/components/rooms/confirm-card";
import { SvgaAssetPlayer } from "@/components/rooms/svga-player";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { useAuthUser } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";
import { screenHead } from "@/lib/head";
import { buyStoreItem, fetchCoinBalance, fetchProfile, fetchStoreCatalog, keys, type StoreCatalogItem, type StoreCatalogKind } from "@/lib/rooms-data";

const STORE_CATEGORIES: { id: StoreCatalogKind; label: string }[] = [
  { id: "frame", label: "إطارات الصور" },
  { id: "entry", label: "الدخوليات" },
  { id: "bubble", label: "فقاعات الدردشة" },
  { id: "sid", label: "الأرقام المميزة" },
];

export const Route = createFileRoute("/store")({
  validateSearch: (search: Record<string, unknown>): { cat?: StoreCatalogKind } => {
    const cat = search["cat"];
    return STORE_CATEGORIES.some((entry) => entry.id === cat) ? { cat: cat as StoreCatalogKind } : {};
  },
  head: () => screenHead("المتجر", "إطارات الصور والدخوليات والفقاعات والعناصر المتاحة للشراء بالعملات الذهبية."),
  component: Store,
});

function Art({ item, className = "", animate = false, naturalSize = false }: { item: StoreCatalogItem; className?: string; animate?: boolean; naturalSize?: boolean }) {
  const mime = item.mimeType.toLowerCase();
  if (!item.image) {
    return <span className={`grid place-items-center rounded-xl bg-store-line/50 px-3 text-center text-xs text-gold-light ${className}`}>{item.name}</span>;
  }
  if (mime.includes("svga") || item.image.toLowerCase().includes(".svga")) {
    return <SvgaAssetPlayer src={item.image} className={className || "size-full"} loops={animate ? 0 : 1} staticFrame={!animate} muteAudio naturalSize={naturalSize} />;
  }
  if (mime.startsWith("video/")) {
    return <video src={item.image} autoPlay={animate} muted loop playsInline preload={animate ? "auto" : "metadata"} className={`max-h-[62dvh] max-w-full object-contain ${className}`} />;
  }
  if (mime.startsWith("audio/")) {
    return <span className={`grid place-items-center rounded-xl bg-store-line/50 px-3 text-center text-xs text-gold-light ${className}`}>ملف صوتي</span>;
  }
  return <img src={item.image} alt="" loading="lazy" decoding="async" className={`max-h-[62dvh] max-w-full object-contain drop-shadow-lg ${className}`} />;
}

function Store() {
  const { cat } = Route.useSearch();
  const { user } = useAuthUser();
  const balance = useQuery({ queryKey: keys.coinBalance(user?.id ?? ""), queryFn: () => fetchCoinBalance(user!.id), enabled: !!user, staleTime: 10_000 });
  const COIN_BALANCE = balance.data ?? 0;
  const navigate = useNavigate();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [previewId, setPreviewId] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<StoreCatalogItem | null>(null);
  const profile = useQuery({ queryKey: keys.profile(user?.id ?? ""), queryFn: () => fetchProfile(user!.id), enabled: !!user });
  const catalogQuery = useQuery({ queryKey: ["store-catalog"], queryFn: fetchStoreCatalog, staleTime: 30_000 });
  // Keep only SVGA assets in the photo-frame category; hide every static/video frame for now.
  const isVideoEntry = (entry: StoreCatalogItem) => {
    if (entry.kind !== "entry") return false;
    const mime = String(entry.mimeType ?? "").toLowerCase();
    const image = String(entry.image ?? "").toLowerCase();
    return mime.startsWith("video/") || /\\.(mp4|webm|mov|m4v)(?:[?#]|$)/i.test(image);
  };
  const allItems = (catalogQuery.data ?? []).filter((entry) =>
    !isVideoEntry(entry) &&
    (entry.kind !== "frame" || String(entry.mimeType ?? "").toLowerCase().includes("svga") || String(entry.image ?? "").toLowerCase().includes(".svga")),
  );
  // Hide categories with no enabled store products.
  const availableCategories = STORE_CATEGORIES.filter((entry) => catalogQuery.isPending || allItems.some((product) => product.kind === entry.id));
  const category: StoreCatalogKind = availableCategories.some((entry) => entry.id === cat)
    ? (cat ?? "frame")
    : (availableCategories[0]?.id ?? "frame");
  const items = allItems.filter((entry) => entry.kind === category);
  const item = items.find((entry) => entry.id === selectedId) ?? items[0] ?? null;
  const preview = items.find((entry) => entry.id === previewId);

  const queryClient = useQueryClient();
  useEffect(() => {
    const channel = supabase.channel("store-catalog-live")
      .on("postgres_changes", { event: "*", schema: "public", table: "app_catalog" }, () => {
        void queryClient.invalidateQueries({ queryKey: ["store-catalog"] });
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "app_assets" }, () => {
        void queryClient.invalidateQueries({ queryKey: ["store-catalog"] });
      })
      .subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, [queryClient]);
  const toWallet = { label: "شحن", onClick: () => void navigate({ to: "/wallet", search: {} }) };
  const purchase = useMutation({
    mutationFn: (target: StoreCatalogItem) => buyStoreItem(target.id),
    onSuccess: () => {
      setConfirm(null);
      toast("تم الشراء، تجده في حقيبتك", { action: { label: "الحقيبة", onClick: () => void navigate({ to: "/bag", search: {} }) } });
    },
    onError: (err) => {
      const message = err instanceof Error ? err.message : "تعذّر الشراء";
      if (message.includes("insufficient") || message.includes("رصيد غير كاف") || message.includes("رصيد غير كافي")) {
        toast.error("رصيد العملات غير كافٍ", { action: toWallet });
      } else {
        toast.error(`تعذّر الشراء: ${message}`);
      }
    },
    onSettled: () => Promise.all([
      queryClient.invalidateQueries({ queryKey: ["wallet"] }),
      queryClient.invalidateQueries({ queryKey: ["bag"] }),
      queryClient.invalidateQueries({ queryKey: ["store-catalog"] }),
      queryClient.invalidateQueries({ queryKey: ["profile-frame"] }),
    ]),
  });

  const buy = (target: StoreCatalogItem) => {
    if (!user) {
      return toast("سجّل الدخول أولًا للشراء", { action: { label: "دخول", onClick: () => void navigate({ to: "/auth" }) } });
    }
    if (balance.isPending) return toast("جارٍ تحميل رصيد العملات، حاول بعد لحظة");
    if (balance.isError) return toast.error("تعذّر قراءة رصيد العملات. حدّث الصفحة وحاول مجددًا.");
    if (target.price > 0 && COIN_BALANCE < target.price) return toast.error("رصيد العملات غير كافٍ", { action: toWallet });
    setPreviewId(null);
    setConfirm(target);
  };

  return (
    <div className="min-h-dvh bg-stage">
      <main className="relative mx-auto min-h-dvh w-full max-w-[480px] bg-store pb-[calc(env(safe-area-inset-bottom)+6.5rem)] font-sans text-on-media">
        <div className="store-sky absolute inset-x-0 top-0 h-72" />
        <div className="relative">
          <ScreenHeader
            title="متجر"
            action={
              <Link to="/bag" search={{}} className="btn-gold flex h-8 items-center gap-1 rounded-full px-3 text-[13px]">
                <Backpack className="size-4" />
                الحقيبة
              </Link>
            }
          />

          <nav className="no-scrollbar mt-3 flex gap-2 overflow-x-auto px-3 pb-2" aria-label="أقسام المتجر">
            {availableCategories.map((entry) => {
              const active = entry.id === category;
              const firstItem = allItems.find((product) => product.kind === entry.id);
              return (
                <Link
                  key={entry.id}
                  to="/store"
                  search={entry.id === "frame" ? {} : { cat: entry.id }}
                  replace
                  aria-current={active ? "page" : undefined}
                  className={`relative flex w-[5.25rem] shrink-0 flex-col items-center gap-1 rounded-2xl px-1 pb-2 pt-2 ${
                    active ? "frame-gold p-[2px] font-bold text-gold shadow-[var(--shadow-card)]" : "border border-store-line bg-store-card text-on-media/90"
                  }`}
                >
                  {active ? <span className="absolute inset-[2px] rounded-[14px] bg-teal-deep" aria-hidden="true" /> : null}
                  <span className="relative grid size-12 place-items-center">
                    {firstItem ? <Art item={firstItem} className="h-12 w-full" /> : <ShoppingBag className="size-6 text-gold" />}
                  </span>
                  <span className="relative w-full truncate text-center text-[11px]">{entry.label}</span>
                </Link>
              );
            })}
          </nav>

          {catalogQuery.isPending ? (
            <p className="py-16 text-center text-sm text-on-media/70">جارٍ تحميل المتجر…</p>
          ) : catalogQuery.isError ? (
            <p role="alert" className="px-5 py-16 text-center text-sm text-on-media">تعذّر تحميل عناصر المتجر. حدّث الصفحة وحاول مجددًا.</p>
          ) : items.length === 0 ? (
            <p className="px-5 py-16 text-center text-sm text-on-media/70">لا توجد عناصر متاحة في هذا القسم حاليًا.</p>
          ) : (
            <ul className="mt-2 grid grid-cols-2 gap-2.5 px-3">
              {items.map((entry) => {
                const active = entry.id === item?.id;
                return (
                  <li key={entry.id} className="relative h-[224px]">
                    <button
                      type="button"
                      aria-pressed={active}
                      aria-label={`${entry.name} ${entry.price}`}
                      onClick={() => setSelectedId(entry.id)}
                      className={`flex h-full w-full flex-col items-center overflow-hidden rounded-2xl border-2 bg-store-card pb-3 transition-colors ${
                        active ? "border-gold shadow-[0_0_14px_-4px_var(--gold)]" : "border-store-line/60"
                      }`}
                    >
                      <span className="flex w-full">
                        <span className="flex items-center gap-1 rounded-ee-xl bg-store-line/70 px-2.5 py-1 text-xs text-gold-light">
                          <AlarmClock className="size-3.5 text-gold" />
                          {entry.durationDays > 0 ? `${entry.durationDays} أيام` : "دائم"}
                        </span>
                      </span>
                      <span className="relative flex h-[126px] w-[88%] shrink-0 items-center justify-center overflow-hidden py-1">
                        {category === "frame" ? (
                          <img
                            src={profile.data?.avatar_url ?? mask}
                            alt=""
                            referrerPolicy="no-referrer"
                            className="absolute z-0 size-[38%] rounded-full object-cover"
                          />
                        ) : null}
                        <Art item={entry} className="relative z-10 h-full w-full max-h-full max-w-full" animate={false} />
                      </span>
                      <span className="h-5 w-full truncate px-2 text-center text-[13px] leading-5 text-on-media/80">{entry.name}</span>
                      <span className="mt-0.5 flex h-7 shrink-0 items-center gap-1 text-lg font-bold text-gold">
                        <img src={coin} alt="" className="size-5 object-contain" />
                        {entry.price.toLocaleString("en-US")}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setPreviewId(entry.id)}
                      aria-label={`معاينة ${entry.name}`}
                      className="absolute end-1.5 top-1.5 grid size-7 place-items-center rounded-full bg-on-media/15 text-on-media"
                    >
                      <Play className="size-3.5 fill-current" />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {item ? (
          <div className="fixed inset-x-0 bottom-0 z-20 mx-auto w-full max-w-[480px] border-t border-gold/40 bg-store-card px-3 pb-[calc(env(safe-area-inset-bottom)+0.75rem)] pt-2.5 shadow-[0_-8px_20px_-8px_oklch(0_0_0/0.6)]">
            <p className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 pb-2 text-[13px] text-on-media/80">
              <span className="truncate">
                {item.name} · {item.durationDays > 0 ? `${item.durationDays} أيام` : "دائم"}
              </span>
              <span className="flex items-center gap-1 font-bold text-gold">
                <img src={coin} alt="" className="size-4 object-contain" />
                {item.price.toLocaleString("en-US")}
              </span>
            </p>
            <div className="grid grid-cols-[auto_minmax(0,1fr)_minmax(0,1fr)] items-center gap-2">
              <Link
                to="/wallet"
                search={{}}
                aria-label={`رصيد العملات ${COIN_BALANCE}، شحن`}
                className="flex h-11 items-center gap-1.5 rounded-full border border-store-line bg-store ps-2 pe-1.5 text-base font-bold text-gold"
              >
                <img src={coin} alt="" className="size-6 object-contain" />
                {COIN_BALANCE.toLocaleString("en-US")}
                <span className="btn-gold grid size-6 place-items-center rounded-full">
                  <Plus className="size-4" strokeWidth={3} />
                </span>
              </Link>
              <button
                type="button"
                onClick={() => toast("إرسال الهدايا للأصدقاء سيتوفر قريبًا")}
                className="flex h-11 items-center justify-center gap-1.5 rounded-full border-[1.5px] border-gold bg-teal-deep text-base font-bold text-gold-light active:translate-y-px"
              >
                <Send className="size-4 -scale-x-100" />
                ارسال
              </button>
              <button type="button" onClick={() => buy(item)} disabled={purchase.isPending || balance.isPending} className="btn-gold flex h-11 items-center justify-center gap-1.5 rounded-full text-base disabled:opacity-50">
                <ShoppingBag className="size-4" />
                شراء
              </button>
            </div>
          </div>
        ) : null}

        <Dialog open={preview !== undefined} onOpenChange={(open) => (open ? null : setPreviewId(null))}>
          <DialogContent className="w-[min(calc(100vw-2rem),22rem)] max-w-none gap-0 border-0 bg-transparent p-0 text-gold-light shadow-none">
            {preview ? (
              <div className="frame-gold rounded-[1.75rem] p-[3px] shadow-2xl">
                <div className="panel-pattern flex flex-col items-center rounded-[1.6rem] px-4 pb-5 pt-5">
                  <DialogTitle className="text-gold-shine font-title text-2xl font-normal tracking-normal">{preview.name}</DialogTitle>
                  <DialogDescription className="mt-1 text-[13px] text-on-media/80">
                    {STORE_CATEGORIES.find((entry) => entry.id === category)?.label} · {preview.durationDays > 0 ? `صالح لمدة ${preview.durationDays} أيام` : "دائم"}
                  </DialogDescription>
                  <div className="relative mt-3 flex min-h-56 w-[min(82vw,360px)] max-h-[62dvh] items-center justify-center overflow-visible">
                    {category === "frame" ? (
                      <img
                        src={profile.data?.avatar_url ?? mask}
                        alt=""
                        referrerPolicy="no-referrer"
                        className="absolute z-0 size-[38%] rounded-full object-cover"
                      />
                    ) : null}
                    <Art item={preview} className="relative z-10 max-h-[62dvh] max-w-full" animate naturalSize />
                  </div>
                  <p className="mt-2 flex items-center gap-1 text-xl font-bold text-gold">
                    <img src={coin} alt="" className="size-6 object-contain" />
                    {preview.price.toLocaleString("en-US")}
                  </p>
                  <button type="button" onClick={() => buy(preview)} disabled={purchase.isPending} className="btn-gold mt-3 h-11 w-[70%] rounded-full text-base disabled:opacity-50">
                    شراء
                  </button>
                </div>
              </div>
            ) : null}
          </DialogContent>
        </Dialog>

        <ConfirmCard
          open={confirm !== null}
          onOpenChange={(open) => (open ? null : setConfirm(null))}
          message={<>هل تؤكد شراء «{confirm?.name}» مقابل {confirm?.price.toLocaleString("en-US")} عملة؟</>}
          note={<>المدة {confirm?.durationDays ? `${confirm.durationDays} أيام` : "دائمة"}.</>}
          confirmLabel="تأكيد الشراء"
          confirmDisabled={purchase.isPending}
          onConfirm={() => (confirm && !purchase.isPending ? purchase.mutate(confirm) : null)}
        />
      </main>
    </div>
  );
}
