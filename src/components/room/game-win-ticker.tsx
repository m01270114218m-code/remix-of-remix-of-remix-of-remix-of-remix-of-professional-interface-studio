import { SvgaAssetPlayer } from "@/components/rooms/svga-player";

export type GameWinEvent = {
  id: string;
  game: "roulette77" | "farmWheel";
  round_id: string | undefined;
  user_id: string;
  user_name: string;
  avatar_url: string;
  outcome: string;
  payout: number;
  created_at: string | undefined;
};

export type GameWinBarConfig = {
  enabled: boolean;
  url: string;
  mime: string;
  speed: number;
  width: number;
  height: number;
  durationMs: number;
  minCoins: number;
};

const FARM_OUTCOMES: Record<string, string> = {
  meat: "لحم",
  carrot: "جزر",
  corn: "ذرة",
  potato: "بطاطس",
  chicken: "دجاج",
  fish: "سمك",
  bread: "خبز",
  grapes: "عنب",
  strawberry: "فراولة",
  salad: "سلطة",
  pizza: "بيتزا",
  lettuce: "خس",
  octopus: "أخطبوط",
};

function outcomeLabel(event: GameWinEvent) {
  if (event.game === "roulette77") {
    if (event.outcome === "seven") return "77";
    if (event.outcome === "melon") return "بطيخ";
    if (event.outcome === "grape") return "عنب";
  }
  return FARM_OUTCOMES[event.outcome] || event.outcome || "مكسب";
}

export function GameWinTicker({ event, config, gameImageUrl }: {
  event: GameWinEvent;
  config: GameWinBarConfig;
  gameImageUrl?: string;
}) {
  const name = event.user_name?.trim() || "لاعب";
  const gameName = event.game === "roulette77" ? "روليت 77" : "عجلة المزرعة";
  const amount = Math.max(0, Number(event.payout) || 0).toLocaleString("en");
  const speed = Math.max(0.25, Math.min(4, Number(config.speed) || 1));
  const height = Math.max(36, Math.min(160, Number(config.height) || 48));
  const width = Math.max(180, Math.min(520, Number(config.width) || 360));
  return (
    <div className="pointer-events-none fixed inset-x-0 top-[calc(env(safe-area-inset-top)+76px)] z-[86]" style={{ height: height + 10 }} role="status" aria-label={`مكسب ${name} في ${gameName}`}>
      <style>{`@keyframes roomGameWinIn { from { transform: translateX(110%); opacity: 0; } to { transform: translateX(0); opacity: 1; } }`}</style>
      <div
        className="relative isolate mx-auto mt-1 flex items-center gap-2 overflow-hidden rounded-[18px] border border-amber-300/70 bg-slate-950/95 px-2 text-white shadow-xl"
        style={{
          width: `min(94vw,${width}px)`,
          height,
          minHeight: height,
          maxHeight: height,
          animation: `roomGameWinIn ${180 / speed}ms ease-out both`,
          background: config.url ? "transparent" : undefined,
          borderColor: config.url ? "transparent" : undefined,
        }}
      >
        {config.url && (
          <div className="pointer-events-none absolute inset-0 z-0 overflow-hidden rounded-[18px]" aria-hidden="true">
            {config.mime.toLowerCase().includes("svga") ? (
              <SvgaAssetPlayer src={config.url} className="absolute inset-0 h-full w-full" loops={0} />
            ) : config.mime.toLowerCase().startsWith("video/") ? (
              <video src={config.url} autoPlay muted playsInline loop className="absolute inset-0 h-full w-full object-fill" />
            ) : (
              <img src={config.url} alt="" className="absolute inset-0 h-full w-full object-fill" />
            )}
          </div>
        )}
        <div className="relative z-10 flex h-full min-w-0 flex-1 items-center gap-2 overflow-hidden">
          {gameImageUrl && <img src={gameImageUrl} alt="" className="h-9 w-9 shrink-0 rounded-lg border border-amber-200/80 bg-black/20 object-contain p-0.5" />}
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-amber-200/80 bg-black/20 px-1 text-center text-[10px] font-black text-amber-100">{outcomeLabel(event)}</span>
          <div className="min-w-0 flex-1 text-center leading-tight">
            <p className="truncate text-[11px] font-black">{name} · {gameName}</p>
            <p className="truncate text-[10px] font-bold text-amber-100">مكسب فعلي +{amount} عملة</p>
          </div>
          {event.avatar_url ? (
            <img src={event.avatar_url} alt="" className="h-9 w-9 shrink-0 rounded-full border-2 border-amber-200 bg-black/20 object-cover shadow-sm" />
          ) : (
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full border-2 border-amber-200 bg-black/30 text-sm font-black text-amber-100">{name.slice(0, 1)}</span>
          )}
        </div>
      </div>
    </div>
  );
}
