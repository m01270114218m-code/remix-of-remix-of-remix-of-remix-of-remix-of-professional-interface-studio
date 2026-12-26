import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Gift, Sparkles } from "lucide-react";

import { RecordsEmpty, RecordsScreen, TabMark, recordTabClass, recordTabsClass } from "@/components/rooms/records-screen";
import { useAuthUser } from "@/hooks/use-auth";
import { fetchMyRewardRecords, fetchMyTools } from "@/lib/rooms-data";
import { screenHead } from "@/lib/head";
import { SvgaAssetPlayer } from "@/components/rooms/svga-player";

export const Route = createFileRoute("/records/rewards")({
  validateSearch: (search: Record<string, unknown>): { tab?: "rewards" } => (search["tab"] === "rewards" ? { tab: "rewards" } : {}),
  head: () => screenHead("سجل المكافأة والأدوات", "الأدوات التي حصلت عليها وسجل مكافآتك."),
  component: RewardRecords,
});

function RewardRecords() {
  const { tab } = Route.useSearch();
  const rewards = tab === "rewards";

  return (
    <RecordsScreen title="سجل المكافأة & الأدوات">
      <nav className={recordTabsClass} aria-label="أقسام السجل">
        <Link to="/records/rewards" search={{}} replace aria-current={rewards ? undefined : "page"} className={recordTabClass(!rewards)}>
          أدوات
          {rewards ? null : <TabMark />}
        </Link>
        <Link to="/records/rewards" search={{ tab: "rewards" }} replace aria-current={rewards ? "page" : undefined} className={recordTabClass(rewards)}>
          سجل المكافأة
          {rewards ? <TabMark /> : null}
        </Link>
      </nav>
      {rewards ? <RewardHistory /> : <ToolsHistory />}
    </RecordsScreen>
  );
}

const dateTime = new Intl.DateTimeFormat("ar-EG", { dateStyle: "medium", timeStyle: "short" });
const numberText = (value: unknown) => Number(value ?? 0).toLocaleString("en-US");
const claimStatus: Record<string, string> = { pending: "قيد المراجعة", approved: "تمت الموافقة", paid: "تم الصرف", rejected: "مرفوض" };

function AssetPreview({ url, mimeType = "", fallback = "tool" }: { url: string | null | undefined; mimeType?: string; fallback?: "tool" | "gift" }) {
  const mime = mimeType.toLowerCase();
  if (!url) {
    return (
      <span className="grid size-full place-items-center text-gold">
        {fallback === "gift" ? <Gift className="size-7" /> : <Sparkles className="size-7" />}
      </span>
    );
  }
  if (mime.includes("svga") || url.toLowerCase().includes(".svga")) {
    return <SvgaAssetPlayer src={url} className="size-full" loops={0} staticFrame muteAudio />;
  }
  if (mime.startsWith("video/")) {
    return <video src={url} muted playsInline autoPlay loop preload="metadata" className="size-full object-contain" />;
  }
  if (mime.startsWith("audio/")) {
    return <audio src={url} controls preload="metadata" className="w-full" />;
  }
  return (
    <span className="relative grid size-full place-items-center text-gold">
      {fallback === "gift" ? <Gift className="size-7" /> : <Sparkles className="size-7" />}
      <img
        src={url}
        alt=""
        loading="lazy"
        decoding="async"
        onError={(event) => { event.currentTarget.style.display = "none"; }}
        className="absolute inset-0 size-full object-contain"
      />
    </span>
  );
}

function ToolsHistory() {
  const { user, loading } = useAuthUser();
  const userId = user?.id ?? "";
  const tools = useQuery({
    queryKey: ["account-owned-tools", userId],
    queryFn: () => fetchMyTools(userId),
    enabled: !!user,
    refetchInterval: 60_000,
    refetchOnWindowFocus: true,
  });

  if (loading || (user && tools.isPending)) return <p className="py-10 text-center text-sm text-ink-soft">جارٍ تحميل الأدوات…</p>;
  if (!user) return <RecordsEmpty text="سجّل الدخول لعرض الأدوات الخاصة بحسابك." />;
  if (tools.isError) return <p role="alert" className="py-10 text-center text-sm text-destructive">تعذّر تحميل أدوات الحساب، حاول مرة أخرى.</p>;
  const rows = tools.data ?? [];
  if (!rows.length) return <RecordsEmpty text="لا توجد أدوات مملوكة لهذا الحساب حتى الآن." />;

  return (
    <ul className="grid grid-cols-2 gap-2.5 px-3.5 pt-4">
      {rows.map((item) => (
        <li key={item.id} className="flex min-w-0 flex-col items-center rounded-xl border border-chip-border bg-surface px-2.5 py-3 text-center">
          <span className="grid size-20 place-items-center">
            <AssetPreview url={item.url} mimeType={item.mimeType} />
          </span>
          <p className="mt-1 w-full truncate text-sm font-bold text-ink">{item.name}</p>
          <p className="mt-0.5 text-[11px] text-ink-soft">{item.kind} · الكمية {numberText(item.quantity)}</p>
          <p className="mt-1 text-[11px] text-ink-soft">{item.expiresAt ? `ينتهي ${dateTime.format(new Date(item.expiresAt))}` : "دائم"}</p>
        </li>
      ))}
    </ul>
  );
}

function RewardHistory() {
  const { user, loading } = useAuthUser();
  const userId = user?.id ?? "";
  const history = useQuery({
    queryKey: ["account-reward-records", userId],
    queryFn: () => fetchMyRewardRecords(userId),
    enabled: !!user,
    refetchInterval: 30_000,
    refetchOnWindowFocus: true,
  });

  if (loading || (user && history.isPending)) return <p className="py-10 text-center text-sm text-ink-soft">جارٍ تحميل سجل المكافآت…</p>;
  if (!user) return <RecordsEmpty text="سجّل الدخول لعرض مكافآت حسابك." />;
  if (history.isError) return <p role="alert" className="py-10 text-center text-sm text-destructive">تعذّر تحميل سجل المكافآت، حاول مرة أخرى.</p>;

  const data = history.data ?? { gifts: [], claims: [] };
  const entries = [
    ...data.gifts.map((row: any) => ({
      id: row.id,
      assetUrl: row.assetUrl ?? null,
      assetMimeType: row.assetMimeType ?? "",
      title: row.gift_name || "مكافأة هدية",
      detail: `هدية ×${numberText(row.quantity)} · ${row.category}`,
      rewardText: `${numberText(row.points)} نقطة`,
      status: "مكتسبة",
      createdAt: row.created_at,
    })),
    ...data.claims.map((row: any) => ({
      id: row.id,
      assetUrl: null,
      assetMimeType: "",
      title: row.claim_type === "task" ? "مكافأة مهمة" : "مكافأة نشاط",
      detail: row.admin_note || row.claim_type,
      rewardText: [
        Number(row.reward_points ?? 0) > 0 ? `${numberText(row.reward_points)} نقطة` : "",
        Number(row.reward_coins ?? 0) > 0 ? `${numberText(row.reward_coins)} عملة` : "",
        Number(row.reward_cash ?? 0) > 0 ? `${numberText(row.reward_cash)} ${row.currency_code ?? "USD"}` : "",
      ].filter(Boolean).join(" + ") || "لا توجد قيمة مسجلة",
      status: claimStatus[row.status] ?? row.status,
      createdAt: row.created_at,
    })),
  ].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  if (!entries.length) return <RecordsEmpty text="لا يوجد سجل مكافآت لهذا الحساب بعد." />;

  return (
    <ul className="space-y-2 px-3.5 pt-4">
      {entries.map((entry) => (
        <li key={entry.id} className="grid grid-cols-[3rem_minmax(0,1fr)_auto] items-center gap-3 rounded-xl border border-chip-border bg-surface px-3.5 py-3">
          <span className="grid size-12 shrink-0 place-items-center overflow-hidden rounded-lg bg-chip/70 p-1">
            <AssetPreview url={entry.assetUrl} mimeType={entry.assetMimeType} fallback="gift" />
          </span>
          <div className="min-w-0">
            <p className="truncate text-sm font-bold text-ink">{entry.title}</p>
            <p className="mt-0.5 truncate text-xs text-ink-soft">{entry.detail}</p>
            <p className="mt-1 text-[11px] text-ink-soft">{dateTime.format(new Date(entry.createdAt))}</p>
          </div>
          <div className="text-end">
            <p className="max-w-40 text-sm font-bold text-teal">{entry.rewardText}</p>
            <p className="text-[10px] text-ink-soft">{entry.status}</p>
          </div>
        </li>
      ))}
    </ul>
  );
}
