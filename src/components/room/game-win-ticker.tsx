export type GameWinEvent = {
  id: string;
  game: "roulette77" | "farmWheel";
  round_id?: string;
  user_id: string;
  user_name?: string;
  avatar_url?: string;
  outcome: string;
  payout: number;
  created_at?: string;
};

const FARM_OUTCOMES: Record<string, string> = {
  meat: "لحم",
  carrot: "جزر",
  corn: "ذرة",
  potato: "بطاطس",
  chicken: "دجاج",
  fish: "سمك",
  bread: "خبز",
};

function outcomeLabel(event: GameWinEvent) {
  if (event.game === "roulette77") {
    if (event.outcome === "seven") return "77";
    if (event.outcome === "melon") return "بطيخ";
    if (event.outcome === "grape") return "عنب";
  }
  return FARM_OUTCOMES[event.outcome] || event.outcome || "مكسب";
}

export function GameWinTicker({ event }: { event: GameWinEvent }) {
  const name = event.user_name?.trim() || "لاعب";
  const gameName = event.game === "roulette77" ? "روليت 77" : "عجلة المزرعة";
  const amount = Math.max(0, Number(event.payout) || 0).toLocaleString("en");
  return (
    <div className="pointer-events-none fixed inset-x-0 top-[calc(env(safe-area-inset-top)+76px)] z-[86]" role="status" aria-label={`مكسب ${name} في ${gameName}`}>
      <style>{`@keyframes roomGameWinIn { from { transform: translateX(110%); opacity: 0; } to { transform: translateX(0); opacity: 1; } }`}</style>
      <div
        className="relative isolate mx-auto mt-1 flex h-12 w-[min(94vw,360px)] items-center gap-2 overflow-hidden rounded-[18px] border border-amber-300/70 bg-slate-950/95 px-2 text-white shadow-xl"
        style={{ animation: "roomGameWinIn 180ms ease-out both" }}
      >
        <span className="grid size-9 shrink-0 place-items-center rounded-lg border border-amber-200/80 bg-black/30 px-1 text-center text-[10px] font-black text-amber-200">
          {outcomeLabel(event)}
        </span>
        <span className="min-w-0 flex-1 leading-tight">
          <span className="block truncate text-[11px] font-bold">{name} فاز في {gameName}</span>
          <span className="mt-0.5 block truncate text-[10px] text-amber-200">المكسب {amount} عملة</span>
        </span>
        {event.avatar_url ? (
          <img src={event.avatar_url} alt="" className="size-9 shrink-0 rounded-full border border-amber-200/80 bg-black/20 object-cover" />
        ) : (
          <span className="grid size-9 shrink-0 place-items-center rounded-full border border-amber-200/80 bg-black/30 text-sm font-black text-amber-100">{name.slice(0, 1)}</span>
        )}
      </div>
    </div>
  );
}
