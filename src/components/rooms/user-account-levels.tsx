import { useQuery } from "@tanstack/react-query";

import { fetchProfileLevelExperience } from "@/lib/rooms-data";
import { levelIconIndex } from "@/lib/level";
import { levelAsset, levelAssetFallback } from "@/lib/level-assets";

const LEVEL_TYPES = [
  { key: "wealth", label: "الثروة", tab: 0 },
  { key: "charm", label: "السحر", tab: 1 },
  { key: "active", label: "النشاط", tab: 2 },
  { key: "game", label: "الألعاب", tab: 3 },
] as const;

function boundedLevel(value: number, max = 100) {
  return Math.max(1, Math.min(max, Math.floor(value) || 1));
}

/** The four original Zaffa level emblems, rendered together on every account surface. */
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

  const data = experience.data;
  const defaultStep = 1_500_000;
  const wealthStep = Math.max(1, Number(data?.wealth_config?.xp_per_level ?? defaultStep));
  const gameStep = Math.max(1, Number(data?.game_config?.xp_per_level ?? defaultStep));
  const maxLevel = Math.max(1, Number(data?.wealth_config?.max_level ?? data?.game_config?.max_level ?? 100));

  const levels = {
    wealth: data
      ? boundedLevel(Number(data.wealth_level) || Math.floor(Math.max(0, Number(data.wealth_xp ?? 0)) / wealthStep) + 1, maxLevel)
      : Math.max(1, Math.floor(Number(fallbackLevel) || 1)),
    charm: boundedLevel(Math.floor(Math.max(0, Number(data?.charm_xp ?? 0)) / defaultStep) + 1, maxLevel),
    active: boundedLevel(Math.floor(Math.max(0, Number(data?.activity_xp ?? 0)) / defaultStep) + 1, maxLevel),
    game: boundedLevel(Math.floor(Math.max(0, Number(data?.game_xp ?? 0)) / gameStep) + 1, maxLevel),
  };

  const iconSize = compact ? "size-[26px]" : "size-8";
  const labelSize = compact ? "text-[8px]" : "text-[9px]";

  return (
    <ul
      className={`flex min-w-0 flex-nowrap items-center justify-center gap-1.5 ${className}`}
      aria-label="مستويات الثروة والسحر والنشاط والألعاب"
    >
      {LEVEL_TYPES.map(({ key, label, tab }) => {
        const level = levels[key];
        const iconIndex = levelIconIndex(level);
        return (
          <li
            key={key}
            className="flex shrink-0 flex-col items-center justify-center gap-1"
            title={`مستوى ${label}: ${level}`}
            aria-label={`مستوى ${label} ${level}`}
          >
            <img
              src={levelAsset(`icon-${tab}-${iconIndex}.png`)}
              onError={(event) => {
                const image = event.currentTarget;
                if (image.dataset.fallback !== "true") {
                  image.dataset.fallback = "true";
                  image.src = levelAssetFallback(`icon-${tab}-${iconIndex}.png`);
                }
              }}
              alt={`أيقونة مستوى ${label}`}
              loading="lazy"
              decoding="async"
              className={`${iconSize} object-contain drop-shadow`}
            />
            <span className={`${labelSize} whitespace-nowrap font-bold leading-none text-current`}>{level}</span>
          </li>
        );
      })}
    </ul>
  );
}
