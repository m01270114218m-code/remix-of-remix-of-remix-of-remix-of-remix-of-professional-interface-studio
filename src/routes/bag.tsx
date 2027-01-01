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
import { levelAsset } from "@/lib/level-assets";
import { fetchLevelEntrance, saveLevelEntrance, type LevelEntranceType } from "@/lib/rooms-data";

const LEVEL_ENTRANCE_TYPES: { id: LevelEntranceType; label: string; tab: number }[] = [
  { id: "wealth", label: "الثروة", tab: 0 },
  { id: "charm", label: "السحر", tab: 1 },
  { id: "active", label: "النشاط", tab: 2 },
  { id: "game", label: "الألعاب", tab: 3 },
];

const STORE_CATEGORIES: { id: StoreCatalogKind; label: string }[] = [
  { id: "frame", label: "إطارات الصور" },
  { id: "entry", label: "تأثيرات الدخول" },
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
  const levelEntrance = useQuery({ queryKey: ["level-entrance", userId], queryFn: () => fetchLevelEntrance(userId), enabled: !!user, staleTime: 15_000, refetchOnWindowFocus: true });
  const queryClient = useQueryClient();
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
  const activateLevelEntrance = useMutation({
    mutationFn: (type: LevelEntranceType) => saveLevelEntrance(userId, type),
    onSuccess: async () => {
      toast.success("تم تفعيل شريط دخول المستوى");
      await queryClient.invalidateQueries({ queryKey: ["level-entrance", userId] });
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : "تعذر تفعيل شريط الدخول"),
  });
  const isVideoEntry = (item: { kind: StoreCatalogKind; mimeType: string; image: string }) => {
    if (item.kind !== "entry") return false;
    const mime = String(item.mimeType ?? "").toLowerCase();
    const image = String(item.image ?? "").toLowerCase();
    return mime.startsWith("video/") || /\\.(mp4|webm|mov|m4v)(?:[?#]|$)/i.test(image);
  };
  const catalogById = new Map((catalog.data ?? []).filter((item) => !isVideoEntry(item)).map((item) => [item.id, item]));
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
          <section className="mx-3 mt-3 rounded-2xl border border-store-line/70 bg-store-card/90 p-3" aria-labelledby="level-entrance-title">
            <div className="mb-2 flex items-center justify-between gap-2">
              <h2 id="level-entrance-title" className="text-sm font-bold text-gold-light">شرائط دخول المستويات</h2>
              <span className="text-[10px] text-on-media/65">اختر شريطًا واحدًا</span>
            </div>
            {!user ? (
              <p className="py-4 text-center text-xs text-on-media/70">سجّل الدخول لاختيار شريط الدخول وحفظه.</p>
            ) : levelEntrance.isPending ? (
              <p className="py-4 text-center text-xs text-on-media/70">جارٍ تحميل شرائط الدخول…</p>
            ) : levelEntrance.isError ? (
              <p role="alert" className="py-4 text-center text-xs text-on-media/70">تعذر تحميل شرائط المستويات.</p>
            ) : (
              <div className="grid grid-cols-2 gap-2.5">
                {LEVEL_ENTRANCE_TYPES.map((entry) => {
                  const level = levelEntrance.data?.levels[entry.id] ?? 1;
                  const tier = Math.min(10, Math.max(1, Math.ceil(level / 10)));
                  const active = levelEntrance.data?.type === entry.id;
                  const asset = levelAsset(`anim-${entry.tab}-${tier}.svga`);
                  return (
                    <button
                      key={entry.id}
                      type="button"
                      disabled={activateLevelEntrance.isPending || active}
                      onClick={() => activateLevelEntrance.mutate(entry.id)}
                      aria-pressed={active}
                      className={active
                        ? "relative flex min-h-[174px] flex-col overflow-hidden rounded-2xl border-2 border-gold bg-store-card text-on-media shadow-[var(--shadow-card)]"
                        : "relative flex min-h-[174px] flex-col overflow-hidden rounded-2xl border-2 border-store-line/60 bg-store-card text-on-media"}
                    >
                      <span className="flex w-full items-center justify-between bg-store-line/70 px-2.5 py-1.5 text-xs">
                        <span className="font-bold text-gold-light">{entry.label}</span>
                        <span className="font-bold text-gold-light">LV.{level}</span>
                      </span>
                      <span className="flex h-[112px] w-full items-center justify-center overflow-hidden bg-black/15 px-1">
                        <SvgaAssetPlayer src={asset} className="h-full w-full" loops={0} muteAudio contentMode="AspectFit" />
                      </span>
                      <span className={active
                        ? "mt-auto flex min-h-9 w-full items-center justify-center bg-gold/15 px-2 text-xs font-bold text-gold-light"
                        : "mt-auto flex min-h-9 w-full items-center justify-center bg-store-line/40 px-2 text-xs font-bold text-on-media"}>
                        {active ? "مفعّل على حسابك" : activateLevelEntrance.isPending ? "جارٍ الحفظ…" : "تفعيل على الحساب"}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
            <p className="mt-2 text-center text-[10px] text-on-media/55">يُحفظ اختيارك على حسابك، ويتحدّث الشريط تلقائيًا عند ترقية المستوى.</p>
          </section>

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
                <li key={item.id} className="flex h-[224px] flex-col items-center overflow-hidden rounded-2xl border-2 border-store-line/60 bg-store-card pb-3">
                  <span className="flex w-full">
                    <span className="flex items-center gap-1 rounded-ee-xl bg-store-line/70 px-2.5 py-1 text-xs text-gold-light">
                      <AlarmClock className="size-3.5 text-gold" />
                      {item.days === null ? "دائم" : `باقي ${item.days} يوما`}
                    </span>
                  </span>
                  <span className="relative flex h-[126px] w-[78%] shrink-0 items-center justify-center overflow-hidden py-1">
                    {item.image ? (
                      <BagArt image={item.image} mimeType={item.mimeType} />
                    ) : (
                      <span className="grid size-full place-items-center rounded-xl bg-store-line/40 text-center text-xs text-gold-light">{item.name}</span>
                    )}
                  </span>
                  <span className="h-5 w-full truncate px-2 text-center text-[13px] leading-5">{item.name}</span>
                  {(["frame", "entry", "bubble"] as StoreCatalogKind[]).includes(item.kind) ? (
                    <button
                      type="button"
                      disabled={equip.isPending}
                      onClick={() => equip.mutate({ id: item.userItemId, equipped: !item.equipped })}
                      className={item.equipped
                        ? "mt-2 h-8 min-h-8 shrink-0 rounded-full border border-gold/70 bg-gold/15 px-4 text-xs font-bold text-gold-light disabled:opacity-50"
                        : "btn-gold mt-2 h-8 min-h-8 shrink-0 rounded-full px-4 text-xs font-bold disabled:opacity-50"}
                    >
                      {item.equipped ? "خلع" : "ارتداء"}
                    </button>
                  ) : <span aria-hidden="true" className="mt-2 h-8 shrink-0" />}
                </li>
              ))}
            </ul>
          )}
        </div>
      </main>
    </div>
  );
}
