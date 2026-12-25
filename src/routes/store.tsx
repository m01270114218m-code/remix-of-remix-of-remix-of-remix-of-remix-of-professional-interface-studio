import { useEffect, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AlarmClock, Backpack, Play, Plus, Send, ShoppingBag } from "lucide-react";
import { toast } from "sonner";

import coin from "@/assets/coin.webp";
import mask from "@/assets/mask.webp";
import { ScreenHeader } from "@/components/rooms/screen-header";
import { ConfirmCard } from "@/components/rooms/confirm-card";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { useAuthUser } from "@/hooks/use-auth";
import { useCoinBalance } from "@/hooks/use-wallet";
import { screenHead } from "@/lib/head";
import { supabase } from "@/integrations/supabase/client";
import { SvgaAssetPlayer } from "@/components/rooms/svga-player";
import { buyStoreItem, fetchProfile, keys } from "@/lib/rooms-data";
import { STORE_DAYS as DAYS, CATEGORY_LABELS, order, type Category, type Item } from "@/lib/store-catalog";

export const Route = createFileRoute("/store")({
  validateSearch: (search: Record<string, unknown>): { cat?: Exclude<Category, "frame"> } => {
    const cat = search["cat"];
    return cat === "entry" || cat === "bubble" ? { cat } : {};
  },
  head: () => screenHead("المتجر", "إطارات الصور، سيارات الدخول وخلفيات الصفحة بالعملات الذهبية."),
  component: Store,
});

function Art({ item, category, className = "" }: { item: Item; category: Category; className?: string }) {
  const classes = "max-h-full max-w-full object-contain drop-shadow-lg " + className;
  if (item.mediaType?.includes("svga")) return <SvgaAssetPlayer src={item.image} className={classes} loops={1} staticFrame muteAudio />;
  if (item.mediaType?.startsWith("video/")) return <video src={item.image} autoPlay muted loop playsInline preload="metadata" className={classes} />;
  return <img src={item.image} alt="" loading="lazy" className={classes} />;
}

function Store() {
  const { cat } = Route.useSearch();
  const category: Category = cat ?? "frame";
  const { user } = useAuthUser();
  const COIN_BALANCE = useCoinBalance();
  const navigate = useNavigate();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [previewId, setPreviewId] = useState<string | null>(null);
  const [liveItems, setLiveItems] = useState<Record<Category, Item[]>>({ frame: [], entry: [], bubble: [] });
  const [catalogLoading, setCatalogLoading] = useState(true);
  useEffect(() => {
    let active = true;
    const db = supabase as any;
    const loadCatalog = async () => {
      const { data: rows, error } = await db.from("app_catalog").select("id,name,kind,price,asset_id,position,rank,duration_days").in("kind", ["frame", "entry", "bubble"]).eq("enabled", true).eq("in_store", true).gt("price", 0).order("position", { ascending: true }).order("rank", { ascending: true }).limit(250);
      if (error) throw error;
      const assetIds = [...new Set((rows ?? []).map((row: any) => row.asset_id).filter(Boolean))] as string[];
      const { data: assets, error: assetsError } = assetIds.length ? await db.from("app_assets").select("id,storage_path,mime_type").eq("is_active", true).in("id", assetIds) : { data: [], error: null };
      if (assetsError) throw assetsError;
      const paths = (assets ?? []).map((asset: any) => asset.storage_path).filter(Boolean);
      const signed = paths.length ? await supabase.storage.from("app-assets").createSignedUrls(paths, 604800) : { data: [], error: null };
      if (signed.error) throw signed.error;
      const urls = new Map<string, string>((signed.data ?? []).flatMap((entry: any) => entry.signedUrl ? [[entry.path, entry.signedUrl] as [string, string]] : []));
      const byId = new Map<string, any>((assets ?? []).map((asset: any) => [asset.id, asset]));
      const next: Record<Category, Item[]> = { frame: [], entry: [], bubble: [] };
      for (const row of rows ?? []) {
        const asset = byId.get(row.asset_id);
        const image = asset ? urls.get(asset.storage_path) : null;
        if (!image || (row.kind !== "frame" && row.kind !== "entry" && row.kind !== "bubble")) continue;
        next[row.kind].push({ id: row.id, name: row.name || (row.kind === "frame" ? "إطار" : "دخولية"), image, price: Number(row.price ?? 0), mediaType: asset.mime_type ?? "", durationDays: row.duration_days });
      }
      if (active) setLiveItems(next);
    };
    const refresh = () => {
      setCatalogLoading(true);
      void loadCatalog().catch((error) => { if (active) toast.error(error instanceof Error ? error.message : "تعذر تحميل أصول المتجر"); }).finally(() => { if (active) setCatalogLoading(false); });
    };
    refresh();
    const channel = supabase.channel("store-uploaded-assets").on("postgres_changes", { event: "*", schema: "public", table: "app_catalog" }, refresh).on("postgres_changes", { event: "*", schema: "public", table: "app_assets" }, refresh).subscribe();
    return () => { active = false; void supabase.removeChannel(channel); };
  }, []);
  const profile = useQuery({ queryKey: keys.profile(user?.id ?? ""), queryFn: () => fetchProfile(user?.id ?? ""), enabled: !!user });

  const items = liveItems[category];
  const item = items.find((i) => i.id === selectedId) ?? items[0] ?? null;
  const preview = items.find((i) => i.id === previewId);

  const queryClient = useQueryClient();
  const [confirm, setConfirm] = useState<Item | null>(null);
  const toWallet = { label: "شحن", onClick: () => void navigate({ to: "/wallet", search: {} }) };
  const purchase = useMutation({
    mutationFn: (target: Item) => buyStoreItem(target.id),
    onSuccess: () => toast("تم الشراء، تجده في حقيبتك", { action: { label: "الحقيبة", onClick: () => void navigate({ to: "/bag", search: {} }) } }),
    onError: (err) =>
      err instanceof Error && (err.message.includes("رصيد غير كاف") || err.message.includes("insufficient"))
        ? toast.error("رصيد العملات غير كافٍ", { action: toWallet })
        : toast.error(err instanceof Error ? err.message : "تعذّر الشراء، حاول مرة أخرى"),
    onSettled: () => Promise.all([queryClient.invalidateQueries({ queryKey: ["wallet"] }), queryClient.invalidateQueries({ queryKey: ["bag"] })]),
  });

  const buy = (target: Item) => {
    if (!user) {
      return toast("سجّل الدخول أولًا للشراء", { action: { label: "دخول", onClick: () => void navigate({ to: "/auth" }) } });
    }
    const isCatalogItem = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(target.id);
    if (!isCatalogItem) return toast.error("هذا الأصل غير مرتبط بكتالوج الشراء، أعد تحميل المتجر.");
    setPreviewId(null);
    return setConfirm(target);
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
            {order.map((key) => {
              const active = key === category;
              const first = liveItems[key][0];
              return (
                <Link
                  key={key}
                  to="/store"
                  search={key === "frame" ? {} : { cat: key }}
                  replace
                  aria-current={active ? "page" : undefined}
                  className={`relative flex w-[5.25rem] shrink-0 flex-col items-center gap-1 rounded-2xl px-1 pb-2 pt-2 ${
                    active ? "frame-gold p-[2px] font-bold text-gold shadow-[var(--shadow-card)]" : "border border-store-line bg-store-card text-on-media/90"
                  }`}
                >
                  {active ? <span className="absolute inset-[2px] rounded-[14px] bg-teal-deep" aria-hidden="true" /> : null}
                  <span className="relative grid size-12 place-items-center">
                    {first ? <Art item={first} category={key} className="h-12 w-auto" /> : <ShoppingBag className="size-7 text-gold" />}
                  </span>
                  <span className="relative w-full truncate text-center text-[13px]">{CATEGORY_LABELS[key]}</span>
                </Link>
              );
            })}
          </nav>

          <ul className="mt-2 grid grid-cols-2 gap-2.5 px-3">
            {items.length === 0 ? <li className="col-span-2 rounded-2xl border border-store-line bg-store-card px-4 py-10 text-center text-sm text-on-media/70">{catalogLoading ? "جارٍ تحميل الأصول المرفوعة…" : "لا توجد أصول مفعّلة في هذا القسم حاليًا"}</li> : null}
            {items.map((f) => {
              const active = f.id === item?.id;
              return (
                <li key={f.id} className="relative">
                  <button
                    type="button"
                    aria-pressed={active}
                    aria-label={`${f.name} ${f.price}`}
                    onClick={() => setSelectedId(f.id)}
                    className={`flex w-full flex-col items-center overflow-hidden rounded-2xl border-2 bg-store-card pb-3 transition-colors ${
                      active ? "border-gold shadow-[0_0_14px_-4px_var(--gold)]" : "border-store-line/60"
                    }`}
                  >
                    <span className="flex w-full">
                      <span className="flex items-center gap-1 rounded-ee-xl bg-store-line/70 px-2.5 py-1 text-xs text-gold-light">
                        <AlarmClock className="size-3.5 text-gold" />
                        {f.durationDays && f.durationDays > 0 ? "باقي " + f.durationDays + " يوماً" : "دائم"}
                      </span>
                    </span>
                    <span className="grid aspect-square w-[78%] place-items-center py-1">
                      <Art item={f} category={category} />
                    </span>
                    <span className="max-w-full truncate px-2 text-[13px] text-on-media/80">{f.name}</span>
                    <span className="mt-0.5 flex items-center gap-1 text-lg font-bold text-gold">
                      <img src={coin} alt="" className="size-5 object-contain" />
                      {f.price}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewId(f.id)}
                    aria-label={`معاينة ${f.name}`}
                    className="absolute end-1.5 top-1.5 grid size-7 place-items-center rounded-full bg-on-media/15 text-on-media"
                  >
                    <Play className="size-3.5 fill-current" />
                  </button>
                </li>
              );
            })}
          </ul>
        </div>

        <div className="fixed inset-x-0 bottom-0 z-20 mx-auto w-full max-w-[480px] border-t border-gold/40 bg-store-card px-3 pb-[calc(env(safe-area-inset-bottom)+0.75rem)] pt-2.5 shadow-[0_-8px_20px_-8px_oklch(0_0_0/0.6)]">
          {item ? (
            <>
              <p className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 pb-2 text-[13px] text-on-media/80">
                <span className="truncate">{item.name} · {item.durationDays && item.durationDays > 0 ? item.durationDays + " أيام" : "دائم"}</span>
                <span className="flex items-center gap-1 font-bold text-gold"><img src={coin} alt="" className="size-4 object-contain" />{item.price}</span>
              </p>
              <div className="grid grid-cols-[auto_minmax(0,1fr)_minmax(0,1fr)] items-center gap-2">
                <Link to="/wallet" search={{}} aria-label={"رصيد العملات " + COIN_BALANCE + "، شحن"} className="flex h-11 items-center gap-1.5 rounded-full border border-store-line bg-store ps-2 pe-1.5 text-base font-bold text-gold">
                  <img src={coin} alt="" className="size-6 object-contain" />{COIN_BALANCE}
                  <span className="btn-gold grid size-6 place-items-center rounded-full"><Plus className="size-4" strokeWidth={3} /></span>
                </Link>
                <button type="button" onClick={() => toast("إرسال الهدايا للأصدقاء سيتوفر قريبًا")} className="flex h-11 items-center justify-center gap-1.5 rounded-full border-[1.5px] border-gold bg-teal-deep text-base font-bold text-gold-light active:translate-y-px"><Send className="size-4 -scale-x-100" /> ارسال</button>
                <button type="button" onClick={() => buy(item)} className="btn-gold flex h-11 items-center justify-center gap-1.5 rounded-full text-base"><ShoppingBag className="size-4" /> شراء</button>
              </div>
            </>
          ) : <p className="py-3 text-center text-sm text-on-media/70">اختر أصلًا من القائمة لعرض تفاصيله</p>}
        </div>

        <Dialog open={preview !== undefined} onOpenChange={(open) => (open ? null : setPreviewId(null))}>
          <DialogContent className="w-[min(calc(100vw-2rem),22rem)] max-w-none gap-0 border-0 bg-transparent p-0 text-gold-light shadow-none">
            {preview ? (
              <div className="frame-gold rounded-[1.75rem] p-[3px] shadow-2xl">
                <div className="panel-pattern flex flex-col items-center rounded-[1.6rem] px-4 pb-5 pt-5">
                  <DialogTitle className="text-gold-shine font-title text-2xl font-normal tracking-normal">{preview.name}</DialogTitle>
                  <DialogDescription className="mt-1 text-[13px] text-on-media/80">
                    {CATEGORY_LABELS[category]} · {preview.durationDays && preview.durationDays > 0 ? "صالح لمدة " + preview.durationDays + " أيام" : "مدة دائمة"}
                  </DialogDescription>
                  <div className="relative mt-3 grid size-56 place-items-center">
                    {category === "frame" ? (
                      <img
                        src={profile.data?.avatar_url ?? mask}
                        alt=""
                        referrerPolicy="no-referrer"
                        className="absolute inset-[24%] size-[52%] rounded-full object-cover"
                      />
                    ) : null}
                    <Art item={preview} category={category} className="relative" />
                  </div>
                  <p className="mt-2 flex items-center gap-1 text-xl font-bold text-gold">
                    <img src={coin} alt="" className="size-6 object-contain" />
                    {preview.price}
                  </p>
                  <button type="button" onClick={() => buy(preview)} className="btn-gold mt-3 h-11 w-[70%] rounded-full text-base">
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
          message={<>هل تؤكد استهلاك {confirm?.price} لشراء «{confirm?.name}»؟</>}
          note={<>المدة {confirm?.durationDays && confirm.durationDays > 0 ? confirm.durationDays + " أيام" : "دائمة"}.</>}
          confirmLabel="تاكيد الشراء"
          onConfirm={() => (confirm ? purchase.mutate(confirm) : null)}
        />
      </main>
    </div>
  );
}
