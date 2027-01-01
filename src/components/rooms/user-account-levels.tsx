import { useQuery } from "@tanstack/react-query";

import { fetchEntryBar, fetchProfileLevelExperience } from "@/lib/rooms-data";
import { GAME_TITLES, gameTitleIndex } from "@/lib/level";
import { levelAsset } from "@/lib/level-assets";
import { SvgaAssetPlayer } from "@/components/rooms/svga-player";

function boundedLevel(value: number, max = 100) {
  return Math.max(1, Math.min(max, Math.floor(value) || 1));
}

export function UserAccountLevels({
  userId,
  fallbackLevel = 0,
  compact = false,
  className = "",
}: {
  userId?: string | null;
  fallbackLevel?: number;
  compact?: boolean;
  className?: string;
}) {
  const experience = useQuery({
    queryKey: ["public-level-experience", userId ?? ""],
    queryFn: () => fetchProfileLevelExperience(userId!),
    enabled: !!userId,
    staleTime: 15_000,
    refetchInterval: 30_000,
    refetchOnWindowFocus: true,
  });
  const entryBar = useQuery({
    queryKey: ["equipped-entry-bar", userId ?? ""],
    queryFn: () => fetchEntryBar(userId!),
    enabled: !!userId,
    staleTime: 30_000,
    refetchOnWindowFocus: true,
  });

  const data = experience.data;
  const wealthXp = Math.max(0, Number(data?.wealth_xp ?? 0));
  const wealthStep = Math.max(1, Number(data?.wealth_config?.xp_per_level ?? 1_500_000));
  const configuredMax = Math.max(1, Number(data?.wealth_config?.max_level ?? 100));
  const wealthLevel = data
    ? boundedLevel(Number(data.wealth_level) || Math.floor(wealthXp / wealthStep) + 1, configuredMax)
    : Math.max(0, Math.floor(Number(fallbackLevel) || 0));

  const gameXp = Math.max(0, Number(data?.game_xp ?? 0));
  const gameStep = Math.max(1, Number(data?.game_config?.xp_per_level ?? 1_500_000));
  const gameMax = Math.max(1, Number(data?.game_config?.max_level ?? 100));
  const gameLevel = boundedLevel(Math.floor(gameXp / gameStep) + 1, gameMax);
  const titleIndex = data ? gameTitleIndex({
    level: gameLevel,
    next_level: Math.min(gameMax, gameLevel + 1),
    current: gameXp,
    low: (gameLevel - 1) * gameStep,
    next: gameLevel * gameStep,
  }) : -1;
  const bar = entryBar.data ?? null;
  const barMime = bar?.mimeType.toLowerCase() ?? "";
  const iconIndex = wealthLevel > 0 ? Math.min(10, Math.floor((wealthLevel - 1) / 10)) : -1;
  const size = compact ? "size-[18px]" : "size-6";

  if (wealthLevel <= 0 && titleIndex < 0 && !bar) return null;

  return (
    <ul className={`flex min-w-0 flex-wrap items-center justify-center gap-x-1.5 gap-y-1 ${className}`} aria-label="مستويات الحساب والدخولة">
      {wealthLevel > 0 ? (
        <li className="flex shrink-0 items-center gap-0.5" title={`مستوى الثروة ${wealthLevel}`}>
          <img src={levelAsset(`icon-0-${iconIndex}.png`)} alt="" loading="lazy" decoding="async" className={`${size} object-contain drop-shadow`} />
          <span className={compact ? "text-[9px] font-bold leading-none text-current" : "text-[11px] font-bold leading-none text-current"}>Lv.{wealthLevel}</span>
        </li>
      ) : null}
      {titleIndex >= 0 ? (
        <li className="flex min-w-0 shrink items-center gap-0.5" title={`لقب اللعبة: ${GAME_TITLES[titleIndex]}`}>
          {titleIndex > 0 ? (
            <img src={levelAsset(`game-title-${titleIndex - 1}.png`)} alt="" loading="lazy" decoding="async" className={compact ? "h-4 w-5 object-contain" : "h-5 w-7 object-contain"} />
          ) : null}
          <span className={compact ? "max-w-[66px] truncate text-[9px] font-semibold leading-none text-current" : "max-w-[110px] truncate text-[11px] font-semibold leading-none text-current"}>{GAME_TITLES[titleIndex]}</span>
        </li>
      ) : null}
      {bar ? (
        <li className="relative shrink-0 overflow-hidden" title={`شريط الدخول: ${bar.name}`}>
          {barMime.includes("svga") ? (
            <SvgaAssetPlayer src={bar.url} className={compact ? "h-4 w-12" : "h-5 w-[76px]"} loops={0} muteAudio contentMode="AspectFit" />
          ) : barMime.startsWith("video/") ? (
            <video src={bar.url} autoPlay muted loop playsInline className={compact ? "h-4 w-12 object-contain" : "h-5 w-[76px] object-contain"} />
          ) : (
            <img src={bar.url} alt={bar.name} loading="lazy" decoding="async" className={compact ? "h-4 w-12 object-contain" : "h-5 w-[76px] object-contain"} />
          )}
        </li>
      ) : null}
    </ul>
  );
}
