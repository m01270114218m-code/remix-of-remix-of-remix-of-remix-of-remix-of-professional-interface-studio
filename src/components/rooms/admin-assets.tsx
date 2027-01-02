import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuthUser } from "@/hooks/use-auth";
import { SvgaAssetPlayer } from "@/components/rooms/svga-player";

const db = supabase as any;
const card = "rounded-2xl bg-page p-3";
const primary = "h-10 rounded-full bg-teal px-4 text-sm font-bold text-on-media disabled:opacity-50";
const secondary = "h-8 rounded-full border border-teal px-3 text-sm text-teal disabled:opacity-50";
const sections = [
  { value: "gift", label: "هدايا", category: "gift", kind: "gift" },
  { value: "frame", label: "إطارات", category: "frame", kind: "frame" },
  { value: "entry", label: "دخوليات", category: "entrance", kind: "entry" },
  { value: "emoji", label: "إيموجي", category: "icon", kind: null },
  { value: "vip", label: "VIP", category: "vip", kind: "vip" },
  { value: "bubble", label: "فقاعات", category: "other", kind: "bubble" },
  { value: "banner", label: "إعلانات وبنرات", category: "banner", kind: "banner" },
  { value: "room_frame", label: "خلفيات الغرف", category: "room_background", kind: "room_frame" },
  { value: "badge", label: "شارات", category: "icon", kind: "badge" },
  { value: "sound", label: "أصوات", category: "sound", kind: null },
  { value: "music", label: "موسيقى", category: "sound", kind: null },
  { value: "bar_lucky", label: "شرائط الحظ", category: "bar_lucky", kind: "entry_bar" },
  { value: "event", label: "الأحداث", category: "event", kind: "event" },
  { value: "level", label: "المستويات", category: "level", kind: "level" },
  { value: "seat", label: "المقاعد", category: "seat", kind: "seat" },
  { value: "sid", label: "أرقام التعريف", category: "sid", kind: "sid" },
  { value: "splash", label: "شاشات البداية", category: "splash", kind: null },
  { value: "welcome", label: "الترحيب", category: "welcome", kind: "welcome" },
  { value: "profile_card", label: "البطاقات الشخصية", category: "profile_card", kind: null },
  { value: "general", label: "أصول عامة", category: "other", kind: null },
] as const;

function mimeFor(file: File) {
  const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
  if (ext === "svga") return "application/x-svga";
  if (ext === "gif") return "image/gif";
  return file.type || "application/octet-stream";
}

function mediaKind(mimeValue: string, pathValue: string, originalName = "") {
  const mime = String(mimeValue ?? "").toLowerCase().split(";")[0].trim();
  const path = String(pathValue ?? "").toLowerCase().split("?")[0].split("#")[0];
  const original = String(originalName ?? "").toLowerCase().split("?")[0].split("#")[0];
  const ext = (path.includes(".") ? path : original).split(".").pop() ?? "";
  if (mime.includes("svga") || ext === "svga") return "svga";
  if (ext === "gif" || mime === "image/gif") return "gif";
  if (mime.startsWith("image/") || ["png", "jpg", "jpeg", "webp", "avif", "bmp", "svg"].includes(ext)) return "image";
  if (mime.startsWith("video/") || ["mp4", "webm", "mov", "m4v"].includes(ext)) return "video";
  if (mime.startsWith("audio/") || ["mp3", "wav", "ogg", "m4a", "aac"].includes(ext)) return "audio";
  if (mime === "application/pdf" || ext === "pdf") return "pdf";
  return "file";
}

function labelForMime(mime: string) {
  if (mime.includes("svga")) return "SVGA";
  if (mime.startsWith("video/")) return "فيديو";
  if (mime.startsWith("audio/")) return "صوت";
  if (mime === "image/gif") return "GIF";
  if (mime.startsWith("image/")) return "صورة";
  return mime;
}

export function AdminAssets() {
  const queryClient = useQueryClient();
  const { user } = useAuthUser();
  const [section, setSection] = useState<(typeof sections)[number]["value"]>("gift");
  const [filterSection, setFilterSection] = useState<string>("all");
  const [title, setTitle] = useState("");
  const [price, setPrice] = useState("0");
  const [file, setFile] = useState<File | null>(null);
  const [uid, setUid] = useState("");
  const [catalogId, setCatalogId] = useState("");
  const [editName, setEditName] = useState("");
  const [editPrice, setEditPrice] = useState("");
  const [editDescription, setEditDescription] = useState("");
  const [editLink, setEditLink] = useState("");
  const [editRank, setEditRank] = useState("0");
  const [editPosition, setEditPosition] = useState("0");
  const [editDuration, setEditDuration] = useState("0");
  const [editEnabled, setEditEnabled] = useState(true);
  const [editHome, setEditHome] = useState(false);
  const [editInStore, setEditInStore] = useState(true);
  const [days, setDays] = useState("30");
  const [equipped, setEquipped] = useState(true);

  const assets = useQuery({
    queryKey: ["admin", "assets"],
    queryFn: async () => {
      const rows: any[] = [];
      const pageSize = 1000;
      for (let from = 0; ; from += pageSize) {
        const { data, error } = await db.from("app_assets")
          .select("id,title,section,category,mime_type,storage_path,metadata,is_active,created_at")
          .order("created_at", { ascending: false })
          .range(from, from + pageSize - 1);
        if (error) throw error;
        const page = data ?? [];
        rows.push(...page);
        if (page.length < pageSize) break;
      }
      const byPath = new Map<string, string>();
      const storage = db.storage.from("app-assets");
      for (let offset = 0; offset < rows.length; offset += 100) {
        const batch = rows.slice(offset, offset + 100);
        const signed = await storage.createSignedUrls(batch.map((a: any) => a.storage_path), 3600);
        for (let index = 0; index < batch.length; index += 1) {
          const requestedPath = batch[index]?.storage_path;
          const item = (signed.data ?? []).find((entry: any) => entry?.path === requestedPath) ?? signed.data?.[index];
          let signedUrl = item?.signedUrl ?? null;
          if (!signedUrl && requestedPath) {
            const retry = await storage.createSignedUrl(requestedPath, 3600);
            if (!retry.error) signedUrl = retry.data?.signedUrl ?? null;
          }
          if (requestedPath && signedUrl) byPath.set(requestedPath, signedUrl);
          if (item?.path && signedUrl) byPath.set(item.path, signedUrl);
        }
      }
      return rows.map((a: any) => ({ ...a, preview: byPath.get(a.storage_path) ?? null }));
    },
    staleTime: 45 * 60_000,
    refetchInterval: 45 * 60_000,
    refetchOnWindowFocus: true,
  });

  const catalog = useQuery({
    queryKey: ["admin", "asset-catalog"],
    queryFn: async () => {
      const { data, error } = await db.from("app_catalog")
        .select("id,kind,name,price,enabled,asset_id,description,link,rank,position,duration_days,in_store,home")
        .order("kind").order("name").limit(1000);
      if (error) throw error;
      return data ?? [];
    },
  });

  const refresh = async () => Promise.all([
    queryClient.invalidateQueries({ queryKey: ["admin", "assets"] }),
    queryClient.invalidateQueries({ queryKey: ["admin", "asset-catalog"] }),
  ]);

  const upload = useMutation({
    mutationFn: async () => {
      if (!file || !user?.id) throw new Error("اختر ملفًا أولًا");
      const cfg = sections.find((x) => x.value === section)!;
      const amount = Number(price);
      if (!Number.isSafeInteger(amount) || amount < 0) throw new Error("السعر غير صحيح");
      const id = crypto.randomUUID();
      const ext = file.name.split(".").pop()?.toLowerCase().replace(/[^a-z0-9]/g, "") || "bin";
      const path = `library/${section}/${id}.${ext}`;
      const mime = mimeFor(file);
      const storage = db.storage.from("app-assets");
      const put = await storage.upload(path, file, { contentType: mime, cacheControl: "3600", upsert: false });
      if (put.error) throw put.error;
      const asset = await db.from("app_assets").insert({
        title: title.trim() || file.name,
        name: title.trim() || file.name,
        section,
        category: cfg.category,
        storage_path: path,
        path,
        mime_type: mime,
        mime,
        metadata: { source: "admin-upload", original_name: file.name, section, media_type: labelForMime(mime) },
        created_by: user.id,
        is_active: true,
      }).select("id").single();
      if (asset.error) {
        await storage.remove([path]);
        throw asset.error;
      }
      if (cfg.kind) {
        const item = await db.from("app_catalog").insert({
          kind: cfg.kind,
          name: title.trim() || file.name,
          asset_id: asset.data.id,
          price: amount,
          rank: 0,
          description: "",
          link: "",
          enabled: true,
          home: false,
          position: 0,
          duration_days: 0,
          in_store: true,
          metadata: { source: "admin-upload", section, mime_type: mime },
        });
        if (item.error) {
          await db.from("app_assets").delete().eq("id", asset.data.id);
          await storage.remove([path]);
          throw item.error;
        }
      }
      return { path, mime };
    },
    onSuccess: async () => {
      toast.success("تم رفع الأصل وإضافته إلى المكتبة");
      setFile(null); setTitle(""); setPrice("0");
      await refresh();
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : "تعذّر رفع الأصل"),
  });

  const toggle = useMutation({
    mutationFn: async (asset: any) => {
      const next = !asset.is_active;
      const a = await db.from("app_assets").update({ is_active: next, updated_at: new Date().toISOString() }).eq("id", asset.id);
      if (a.error) throw a.error;
      const c = await db.from("app_catalog").update({ enabled: next, updated_at: new Date().toISOString() }).eq("asset_id", asset.id);
      if (c.error) throw c.error;
    },
    onSuccess: refresh,
    onError: () => toast.error("تعذّر تحديث حالة الأصل"),
  });

  const removeAsset = useMutation({
    mutationFn: async (asset: any) => {
      const storage = db.storage.from("app-assets");
      const { error: catalogError } = await db.from("app_catalog").delete().eq("asset_id", asset.id);
      if (catalogError) throw catalogError;
      const { error: assetError } = await db.from("app_assets").delete().eq("id", asset.id);
      if (assetError) throw assetError;
      if (asset.storage_path) {
        const { error: storageError } = await storage.remove([asset.storage_path]);
        if (storageError) throw storageError;
      }
    },
    onSuccess: async () => {
      toast.success("تم حذف الأصل من المكتبة");
      await refresh();
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : "تعذّر حذف الأصل"),
  });

  const grant = useMutation({
    mutationFn: async () => {
      const target = Number(uid.trim());
      const duration = Number(days);
      if (!Number.isSafeInteger(target) || target <= 0) throw new Error("أدخل UID صحيحًا");
      if (!catalogId) throw new Error("اختر أصلًا لإرساله");
      if (!Number.isInteger(duration) || duration < 0 || duration > 3650) throw new Error("المدة غير صحيحة");
      const { data, error } = await db.rpc("admin_grant_catalog_item", {
        p_target_uid: target,
        p_catalog_id: catalogId,
        p_days: duration,
        p_equipped: equipped,
      });
      if (error) throw error;
      return data;
    },
    onSuccess: () => { toast.success("تم إرسال الأصل إلى حساب المستخدم"); setUid(""); },
    onError: (error) => toast.error(error instanceof Error ? error.message : "تعذّر إرسال الأصل"),
  });

  const selected = useMemo(() => catalog.data?.find((x: any) => x.id === catalogId), [catalog.data, catalogId]);
  const visibleAssets = (assets.data ?? []).filter((asset: any) => filterSection === "all" || (filterSection === "svga" ? mediaKind(asset.mime_type, asset.storage_path, asset.metadata?.original_name || asset.title) === "svga" : asset.section === filterSection || asset.category === (sections.find((item) => item.value === filterSection)?.category ?? filterSection)));

  const editCatalog = useMutation({
    mutationFn: async () => {
      if (!catalogId) throw new Error("اختر عنصرًا من المتجر");
      const amount = Number(editPrice);
      const rank = Number(editRank);
      const position = Number(editPosition);
      const duration = Number(editDuration);
      if (!editName.trim()) throw new Error("اسم الأصل مطلوب");
      if (![amount, rank, position, duration].every((value) => Number.isSafeInteger(value) && value >= 0)) throw new Error("راجع السعر والترتيب والمدة");
      const { error } = await db.from("app_catalog")
        .update({
          name: editName.trim(),
          price: amount,
          description: editDescription.trim(),
          link: editLink.trim(),
          rank,
          position,
          duration_days: duration,
          enabled: editEnabled,
          home: editHome,
          in_store: editInStore,
          updated_at: new Date().toISOString(),
        })
        .eq("id", catalogId);
      if (error) throw error;
    },
    onSuccess: async () => {
      toast.success("تم تحديث اسم الأصل وسعره");
      await refresh();
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : "تعذر تحديث الأصل"),
  });

  return (
    <div className="space-y-3">
      <form className={`${card} space-y-2`} onSubmit={(e) => { e.preventDefault(); upload.mutate(); }}>
        <h2 className="font-bold">مكتبة الأصول — رفع وإضافة</h2>
        <label className="block text-xs text-ink-soft">قسم الأصل</label>
        <select value={section} onChange={(e) => setSection(e.target.value as typeof section)} className="h-10 w-full rounded-xl bg-surface px-3 text-sm">
          {sections.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
        </select>
        <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="اسم الأصل" maxLength={80} className="h-10 w-full rounded-xl bg-surface px-3 text-sm" />
        <input value={price} onChange={(e) => setPrice(e.target.value)} inputMode="numeric" placeholder="السعر بالعملات" className="h-10 w-full rounded-xl bg-surface px-3 text-sm" />
        <label className="block rounded-xl border border-dashed border-teal/50 bg-surface p-3 text-center text-sm">
          <span className="block font-semibold">{file?.name ?? "اختر ملف الأصل"}</span>
          <span className="mt-1 block text-xs text-ink-soft">SVGA · صور · GIF · فيديو · صوت</span>
          <input type="file" accept="image/*,video/*,audio/*,.svga" className="mt-2 block w-full text-xs" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
        </label>
        <button type="submit" disabled={!file || upload.isPending} className={`${primary} w-full`}>{upload.isPending ? "جارٍ الرفع…" : "رفع الأصل إلى Supabase"}</button>
        {sections.find((s) => s.value === section)?.kind === null ? <p className="text-xs text-ink-soft">هذا القسم يحفظ الأصل في المكتبة ولا ينشئ عنصر متجر قابلًا للإهداء.</p> : null}
      </form>

      <form className={`${card} space-y-2`} onSubmit={(e) => { e.preventDefault(); grant.mutate(); }}>
        <h2 className="font-bold">إرسال إطار أو دخولية أو أصل إلى مستخدم</h2>
        <input value={uid} onChange={(e) => setUid(e.target.value)} inputMode="numeric" placeholder="UID المستخدم" className="h-10 w-full rounded-xl bg-surface px-3 text-sm" />
        <select value={catalogId} onChange={(e) => {
          const id = e.target.value;
          const item = (catalog.data ?? []).find((x: any) => x.id === id);
          setCatalogId(id);
          setEditName(item?.name ?? "");
          setEditPrice(item ? String(item.price) : "");
          setEditDescription(item?.description ?? "");
          setEditLink(item?.link ?? "");
          setEditRank(String(item?.rank ?? 0));
          setEditPosition(String(item?.position ?? 0));
          setEditDuration(String(item?.duration_days ?? 0));
          setEditEnabled(item?.enabled ?? true);
          setEditHome(item?.home ?? false);
          setEditInStore(item?.in_store ?? true);
        }} className="h-10 w-full rounded-xl bg-surface px-3 text-sm">
          <option value="">اختر الأصل من المكتبة</option>
          {(catalog.data ?? []).map((x: any) => <option key={x.id} value={x.id}>{x.kind} · {x.name} · {x.price}</option>)}
        </select>
        <input value={days} onChange={(e) => setDays(e.target.value)} inputMode="numeric" placeholder="المدة بالأيام — صفر دائم" className="h-10 w-full rounded-xl bg-surface px-3 text-sm" />
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={equipped} onChange={(e) => setEquipped(e.target.checked)} /> تفعيل الأصل فور الإرسال</label>
        {selected ? <p className="text-xs text-ink-soft">المحدد: {selected.name} ({selected.kind})</p> : null}
        <button type="submit" disabled={!catalogId || grant.isPending} className={`${primary} w-full`}>{grant.isPending ? "جارٍ الإرسال…" : "إرسال الأصل للحساب"}</button>
      </form>

      {selected ? (
        <form className={`${card} space-y-2`} onSubmit={(e) => { e.preventDefault(); editCatalog.mutate(); }}>
          <h2 className="font-bold">تعديل بيانات عنصر المتجر</h2>
          <input value={editName} onChange={(e) => setEditName(e.target.value)} maxLength={80} placeholder="اسم الأصل" className="h-10 w-full rounded-xl bg-surface px-3 text-sm" />
          <input value={editPrice} onChange={(e) => setEditPrice(e.target.value)} inputMode="numeric" placeholder="السعر" className="h-10 w-full rounded-xl bg-surface px-3 text-sm" />
          <textarea value={editDescription} onChange={(e) => setEditDescription(e.target.value)} placeholder="وصف الأصل" rows={2} className="w-full rounded-xl bg-surface px-3 py-2 text-sm" />
          <input value={editLink} onChange={(e) => setEditLink(e.target.value)} placeholder="رابط مرتبط (اختياري)" className="h-10 w-full rounded-xl bg-surface px-3 text-sm" />
          <div className="grid grid-cols-3 gap-2">
            <input value={editRank} onChange={(e) => setEditRank(e.target.value)} inputMode="numeric" placeholder="الرتبة" className="h-10 min-w-0 rounded-xl bg-surface px-2 text-sm" />
            <input value={editPosition} onChange={(e) => setEditPosition(e.target.value)} inputMode="numeric" placeholder="الترتيب" className="h-10 min-w-0 rounded-xl bg-surface px-2 text-sm" />
            <input value={editDuration} onChange={(e) => setEditDuration(e.target.value)} inputMode="numeric" placeholder="المدة بالأيام" className="h-10 min-w-0 rounded-xl bg-surface px-2 text-sm" />
          </div>
          <div className="flex flex-wrap gap-x-4 gap-y-2 text-xs">
            <label className="flex items-center gap-2"><input type="checkbox" checked={editEnabled} onChange={(e) => setEditEnabled(e.target.checked)} /> مفعل</label>
            <label className="flex items-center gap-2"><input type="checkbox" checked={editInStore} onChange={(e) => setEditInStore(e.target.checked)} /> ظاهر بالمتجر</label>
            <label className="flex items-center gap-2"><input type="checkbox" checked={editHome} onChange={(e) => setEditHome(e.target.checked)} /> يظهر بالرئيسية</label>
          </div>
          <button type="submit" disabled={editCatalog.isPending} className={`${primary} w-full`}>{editCatalog.isPending ? "جارٍ الحفظ…" : "حفظ جميع إعدادات الأصل"}</button>
        </form>
      ) : null}

      <section className={`${card} space-y-2`}>
        <div className="flex items-center justify-between"><h2 className="font-bold">مكتبة الأصول حسب النوع</h2><button type="button" onClick={() => void refresh()} className={secondary}>تحديث</button></div>
        <select value={filterSection} onChange={(e) => setFilterSection(e.target.value)} className="h-10 w-full rounded-xl bg-surface px-3 text-sm" aria-label="تصفية الأصول حسب القسم">
          <option value="all">كل الأقسام</option>
          <option value="svga">ملفات SVGA فقط</option>
          {sections.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
        </select>
        {assets.isPending ? <p className="py-6 text-center text-sm text-ink-soft">جارٍ تحميل المكتبة…</p> : assets.isError ? <p className="py-6 text-center text-sm text-destructive">تعذّر تحميل المكتبة</p> : null}
        <ul className="space-y-2">
          {visibleAssets.map((a: any) => (
            <li key={a.id} className="grid grid-cols-[7rem_minmax(0,1fr)_auto] items-center gap-3 rounded-xl bg-surface p-2">
              <div className="grid h-28 w-28 place-items-center overflow-hidden rounded-lg bg-page">
                {a.preview && mediaKind(a.mime_type, a.storage_path, a.metadata?.original_name || a.title) === "svga" ? <SvgaAssetPlayer src={a.preview} className="h-full w-full" loops={0} muteAudio naturalSize /> : a.preview && mediaKind(a.mime_type, a.storage_path, a.metadata?.original_name || a.title) === "video" ? <video src={a.preview} muted autoPlay loop playsInline className="h-full w-full object-contain" /> : a.preview && mediaKind(a.mime_type, a.storage_path, a.metadata?.original_name || a.title) === "image" ? <img src={a.preview} alt="" loading="lazy" decoding="async" className="h-full w-full object-contain" /> : a.preview && mediaKind(a.mime_type, a.storage_path, a.metadata?.original_name || a.title) === "gif" ? <img src={a.preview} alt="" loading="lazy" className="h-full w-full object-contain" /> : a.preview && mediaKind(a.mime_type, a.storage_path, a.metadata?.original_name || a.title) === "audio" ? <audio src={a.preview} controls className="w-full" /> : a.preview && mediaKind(a.mime_type, a.storage_path, a.metadata?.original_name || a.title) === "pdf" ? <iframe src={a.preview} title={a.title} className="h-full w-full border-0" /> : a.preview ? <iframe src={a.preview} title={a.title} className="h-full w-full border-0 bg-white" /> : <span className="px-1 text-center text-xs">تعذرت معاينة الملف</span>}
              </div>
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold">{a.title}</p>
                <p className="truncate text-xs text-ink-soft">{a.section} · {a.mime_type}</p>
                <p className="text-xs">{a.is_active ? "نشط" : "موقوف"}</p>
              </div>
              <div className="flex flex-col gap-1">
                <button type="button" disabled={toggle.isPending} onClick={() => toggle.mutate(a)} className={secondary}>{a.is_active ? "إيقاف" : "تفعيل"}</button>
                <button type="button" disabled={removeAsset.isPending} onClick={() => {
                  if (window.confirm(`حذف الأصل «${a.title}» نهائيًا؟ سيُحذف أيضًا من كتالوج المتجر ومن مقتنيات المستخدمين.`)) removeAsset.mutate(a);
                }} className="h-8 rounded-full border border-destructive px-3 text-sm text-destructive disabled:opacity-50">حذف</button>
              </div>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
