import { Check, ChevronRight, Pause, Play, Plus, Trash2 } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";

import { cn } from "@/lib/utils";

import { BACKGROUNDS, CUSTOM_BG_PRICE, FRAMES, IMG, type Background } from "./data";
import { Coin, Sheet, Sprite } from "./panels";
import { ConfirmDialog } from "./tool-panels";
import { supabase } from "@/integrations/supabase/client";
import { SvgaAssetPlayer } from "@/components/rooms/svga-player";

export type Track = { id: number; name: string; url: string };

function Page({ title, coins, onClose, children }: { title: string; coins: number; onClose: () => void; children: ReactNode }) {
  return (
    <div role="dialog" aria-label={title} className="absolute inset-0 z-50 flex flex-col bg-sheet text-sheet-foreground">
      <header className="relative flex h-14 shrink-0 items-center justify-center">
        <button type="button" aria-label="رجوع" onClick={onClose} className="absolute start-4">
          <ChevronRight className="size-7" />
        </button>
        <h1 className="text-xl font-medium">{title}</h1>
      </header>
      <div className="no-scrollbar min-h-0 flex-1 overflow-y-auto px-4 pb-4 pt-2">{children}</div>
      <footer className="flex h-14 shrink-0 items-center justify-end gap-2 px-4 text-lg" dir="ltr">
        <Coin className="size-5 text-[11px]" /> <span>{coins}</span>
      </footer>
    </div>
  );
}

function PriceTag({ children }: { children: ReactNode }) {
  return (
    <span className="absolute start-0 top-0 z-10 flex items-center gap-1.5 rounded-es-2xl bg-primary px-3 py-1 text-sm text-primary-foreground">
      {children}
    </span>
  );
}

/* ---------- Room background ---------- */
export function BackgroundPage({
  coins,
  current,
  owned,
  customUrl,
  onPick,
  onCustom,
  onClose,
}: {
  coins: number;
  current: string;
  owned: string[];
  customUrl: string | null;
  onPick: (bg: Background) => void;
  onCustom: (file: File) => void;
  onClose: () => void;
}) {
  const [ask, setAsk] = useState<Background | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const card = "relative block aspect-[33/37] w-full overflow-hidden rounded-2xl text-primary-foreground";
  const name = "absolute inset-x-0 bottom-0 bg-linear-to-t from-panel/80 to-transparent px-3 pb-3 pt-8 text-base font-bold whitespace-nowrap";
  const check = (
    <span className="absolute end-3 top-3 z-10 flex size-8 items-center justify-center rounded-full bg-sheet">
      <Check className="size-5 text-coin" strokeWidth={3} aria-label="مستخدمة الآن" />
    </span>
  );
  return (
    <Page title="خلفية الغرفة" coins={coins} onClose={onClose}>
      <div className="grid grid-cols-2 gap-3">
        <button type="button" onClick={() => fileRef.current?.click()} className={cn(card, "bg-sheet-line")}>
          <PriceTag>
            <Coin /> <span dir="ltr">{CUSTOM_BG_PRICE} / 1</span> أيام
          </PriceTag>
          {customUrl ? (
            <img src={customUrl} alt="" className="absolute inset-0 size-full object-cover" />
          ) : (
            <Plus className="absolute inset-0 m-auto size-28 text-sheet-muted/50" strokeWidth={4} aria-hidden />
          )}
          {current === "custom" && check}
          <span className={cn(name, "from-sheet-muted/80")}>خلفية غرفة مخصصة</span>
        </button>
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          aria-label="اختيار صورة للخلفية"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            e.target.value = "";
            if (f) onCustom(f);
          }}
        />
        {BACKGROUNDS.map((bg) => {
          const mine = owned.includes(bg.id);
          return (
            <button
              key={bg.id}
              type="button"
              aria-pressed={current === bg.id}
              onClick={() => (mine ? onPick(bg) : setAsk(bg))}
              className={cn(card, "bg-panel")}
            >
              {bg.price > 0 && (
                <PriceTag>
                  {mine ? (
                    "تم الشراء"
                  ) : (
                    <>
                      <Coin /> <span dir="ltr">{bg.price} / {bg.days}</span> أيام
                    </>
                  )}
                </PriceTag>
              )}
              <img src={bg.img} alt="" loading="lazy" className="absolute inset-0 size-full object-cover" />
              {current === bg.id && check}
              <span className={name} dir="auto">{bg.name}</span>
            </button>
          );
        })}
      </div>
      {ask && (
        <ConfirmDialog
          label="شراء الخلفية"
          stacked
          onClose={() => setAsk(null)}
          onConfirm={() => {
            onPick(ask);
            setAsk(null);
          }}
        >
          هل تريد شراء خلفية <bdi>{ask.name}</bdi> مقابل <bdi>{ask.price}</bdi> لمدة {ask.days} أيام؟
        </ConfirmDialog>
      )}
    </Page>
  );
}

/* ---------- Cover frame ---------- */
type RoomSettingAsset = { id: string; name: string; kind: "frame" | "entry" | "badge" | "bubble" | "sid" | "vip" | "gift" | "banner" | "entry_bar"; price: number; url: string; mimeType: string };

export function FramesPage({ coins, onClose, onPick }: { coins: number; onClose: () => void; onPick: (name: string) => void }) {
  const [kind, setKind] = useState<RoomSettingAsset["kind"]>("frame");
  const [assets, setAssets] = useState<RoomSettingAsset[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const load = async () => {
      const db = supabase as any;
      const { data: rows, error } = await db.from("app_catalog")
        .select("id,name,kind,price,asset_id")
        .in("kind", ["frame", "entry", "badge", "bubble", "sid", "vip", "gift", "banner", "entry_bar"])
        .eq("enabled", true)
        .order("position", { ascending: true })
        .limit(250);
      if (error) throw error;
      const ids = [...new Set((rows ?? []).map((row: any) => row.asset_id).filter(Boolean))];
      const { data: files, error: filesError } = ids.length
        ? await db.from("app_assets").select("id,storage_path,mime_type").eq("is_active", true).in("id", ids)
        : { data: [], error: null };
      if (filesError) throw filesError;
      const paths = (files ?? []).map((file: any) => file.storage_path).filter(Boolean);
      const { data: signed, error: signedError } = paths.length
        ? await supabase.storage.from("app-assets").createSignedUrls(paths, 3600)
        : { data: [], error: null };
      if (signedError) throw signedError;
      const urls = new Map<string, string>((signed ?? []).flatMap((item: any) => item.signedUrl ? [[item.path, item.signedUrl] as [string, string]] : []));
      const byId = new Map<string, any>((files ?? []).map((file: any) => [file.id, file]));
      const next = (rows ?? []).flatMap((row: any) => {
        const file = byId.get(row.asset_id);
        const url = file ? urls.get(file.storage_path) : null;
        const fallbackNames: Record<string, string> = {
          frame: "إطار", entry: "دخولية", badge: "شارة", bubble: "فقاعة",
          sid: "هوية", vip: "شارة VIP", gift: "هدية", banner: "بنر", entry_bar: "بنر دخول",
        };
        return url && ["frame", "entry", "badge", "bubble", "sid", "vip", "gift", "banner", "entry_bar"].includes(row.kind)
          ? [{ id: row.id, name: row.name || fallbackNames[row.kind] || "أصل", kind: row.kind, price: Number(row.price ?? 0), url, mimeType: file.mime_type ?? "" }]
          : [];
      });
      if (active) setAssets(next);
    };
    void load().catch(() => { if (active) setAssets([]); }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  const labels: Record<RoomSettingAsset["kind"], string> = {
    frame: "الإطارات", entry: "الدخوليات", badge: "الشارات", bubble: "الفقاعات",
    sid: "الهويات", vip: "VIP", gift: "الهدايا", banner: "البنرات", entry_bar: "بنرات الدخول",
  };
  const visible = assets.filter((asset) => asset.kind === kind);
  return (
    <Page title="أصول الغرفة" coins={coins} onClose={onClose}>
      <div className="no-scrollbar mb-3 flex gap-2 overflow-x-auto pb-1">
        {(["frame", "entry", "badge", "bubble", "sid", "vip", "gift", "banner", "entry_bar"] as const).map((value) => (
          <button key={value} type="button" onClick={() => setKind(value)} aria-pressed={kind === value}
            className={cn("shrink-0 rounded-full border px-3 py-2 text-xs sm:text-sm", kind === value ? "border-gold bg-black text-gold" : "border-sheet-line bg-panel text-sheet-foreground")}>
            {labels[value]}
          </button>
        ))}
      </div>
      {loading ? <p className="py-10 text-center text-sm text-sheet-muted">جارٍ تحميل الأصول…</p> : null}
      {!loading && visible.length === 0 ? <p className="py-10 text-center text-sm text-sheet-muted">لا توجد أصول مفعّلة في هذا القسم</p> : null}
      <div className="grid grid-cols-2 gap-2.5">
        {visible.map((asset) => (
          <button key={asset.id} type="button" onClick={() => { if (asset.kind === "frame") onPick(asset.name); }}
            className="relative flex min-h-36 flex-col items-center justify-between gap-2 overflow-hidden rounded-2xl border border-sheet-line bg-panel p-2.5 text-center sm:min-h-40 sm:p-3">
            <span className="grid h-24 w-full place-items-center overflow-hidden sm:h-28">
              {asset.mimeType === "application/x-svga" ? <SvgaAssetPlayer src={asset.url} className="h-24 w-full" loops={0} muteAudio />
                : asset.mimeType.startsWith("video/") ? <video src={asset.url} className="h-full max-h-28 w-full object-contain" muted autoPlay loop playsInline />
                : <img src={asset.url} alt={asset.name} loading="lazy" className="h-full max-h-28 max-w-full object-contain" />}
            </span>
            <span className="w-full truncate text-sm text-sheet-foreground">{asset.name}</span>
            <span className="text-xs text-gold">{asset.price.toLocaleString("en-US")}</span>
          </button>
        ))}
      </div>
    </Page>
  );
}

/* ---------- Music ---------- */
export function MusicSheet({
  onClose,
  tracks,
  playing,
  onAdd,
  onToggle,
  onRemove,
}: {
  onClose: () => void;
  tracks: Track[];
  playing: number | null;
  onAdd: (files: File[]) => void;
  onToggle: (id: number) => void;
  onRemove: (id: number) => void;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  return (
    <Sheet label="موسيقى" onClose={onClose} className="px-6 pb-8 pt-8">
      {tracks.length === 0 ? (
        <p className="pb-16 text-center text-lg">قائمة تشغيل فارغة</p>
      ) : (
        <ul className="mb-6 space-y-2">
          {tracks.map((t) => (
            <li key={t.id} className="flex items-center gap-3 rounded-xl bg-panel-soft px-3 py-2">
              <button
                type="button"
                aria-label={playing === t.id ? `إيقاف ${t.name}` : `تشغيل ${t.name}`}
                onClick={() => onToggle(t.id)}
                className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary"
              >
                {playing === t.id ? <Pause className="size-4 fill-current" /> : <Play className="size-4 fill-current" />}
              </button>
              <span className="min-w-0 flex-1 truncate text-sm" dir="auto">{t.name}</span>
              <button type="button" aria-label={`حذف ${t.name}`} onClick={() => onRemove(t.id)} className="p-1 text-muted-foreground">
                <Trash2 className="size-4" />
              </button>
            </li>
          ))}
        </ul>
      )}
      <button type="button" onClick={() => fileRef.current?.click()} className="block w-full rounded-full bg-primary py-3 text-base">
        اضافة الموسيقى
      </button>
      <input
        ref={fileRef}
        type="file"
        accept="audio/*"
        multiple
        aria-label="اختيار ملفات الموسيقى"
        className="hidden"
        onChange={(e) => {
          const files = Array.from(e.target.files ?? []);
          e.target.value = "";
          if (files.length) onAdd(files);
        }}
      />
    </Sheet>
  );
}
