import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";

import { useAuthUser } from "@/hooks/use-auth";
import { fetchProfile } from "@/lib/rooms-data";
import { supabase } from "@/integrations/supabase/client";
import { LevelPage } from "@/components/level/LevelPage";
import { TAB_KEYS, type LevelData, type LevelInfo } from "@/lib/level";
import "@/styles/level.css";
import { screenHead } from "@/lib/head";

type LevelExperience = {
  wealth_xp?: number;
  wealth_level?: number;
  charm_xp?: number;
  activity_xp?: number;
  game_xp?: number;
  wealth_config?: { xp_per_level?: string | number; max_level?: number };
  game_config?: { xp_per_level?: string | number; max_level?: number };
  avatar_url?: string;
};

const MAX_LEVEL = 100;
const DEFAULT_STEP = 1_500_000;

function makeLevelInfo(xpValue: unknown, levelValue: unknown, stepValue: unknown): LevelInfo {
  const xp = Math.max(0, Number(xpValue) || 0);
  const step = Math.max(1, Number(stepValue) || DEFAULT_STEP);
  const calculatedLevel = Math.floor(xp / step) + 1;
  const level = Math.max(1, Math.min(MAX_LEVEL, Number(levelValue) || calculatedLevel));
  return {
    level,
    next_level: Math.min(MAX_LEVEL, level + 1),
    current: xp,
    low: (level - 1) * step,
    next: level >= MAX_LEVEL ? xp : level * step,
  };
}

export const Route = createFileRoute("/wealth")({
  head: () => screenHead("مستوى الثروة", "مستويات وأيقونات وتأثيرات الدخول الأصلية."),
  component: WealthRoute,
});

function WealthRoute() {
  const { user, loading } = useAuthUser();
  const [tab, setTab] = useState(0);
  const experience = useQuery({
    queryKey: ["my-level-experience", user?.id],
    enabled: !!user?.id,
    staleTime: 10_000,
    refetchInterval: 30_000,
    queryFn: async () => {
      const { data, error } = await (supabase as any).rpc("get_my_level_experience");
      if (error) throw error;
      return data as LevelExperience;
    },
  });
  const profile = useQuery({
    queryKey: ["profile", user?.id],
    enabled: !!user?.id,
    queryFn: () => fetchProfile(user!.id),
    staleTime: 10_000,
  });

  if (loading || !user || experience.isPending) {
    return <main className="min-h-[100dvh] bg-[#2B1106]" aria-label="جاري تحميل المستوى" />;
  }
  if (experience.isError || !experience.data) {
    return (
      <main className="flex min-h-[100dvh] items-center justify-center bg-[#2B1106] px-6 text-center text-white" dir="rtl">
        <p role="alert">تعذر تحميل بيانات المستوى. تحقق من الاتصال ثم أعد المحاولة.</p>
      </main>
    );
  }

  const data = experience.data;
  const wealthStep = data.wealth_config?.xp_per_level ?? DEFAULT_STEP;
  const gameStep = data.game_config?.xp_per_level ?? DEFAULT_STEP;
  const levels: LevelData = {
    wealth: makeLevelInfo(data.wealth_xp, data.wealth_level, wealthStep),
    charm: makeLevelInfo(data.charm_xp, undefined, wealthStep),
    active: makeLevelInfo(data.activity_xp, undefined, wealthStep),
    game: makeLevelInfo(data.game_xp, undefined, gameStep),
  };
  const safeTab = Math.max(0, Math.min(TAB_KEYS.length - 1, tab));

  return (
    <LevelPage
      tab={safeTab}
      onTabChange={setTab}
      levels={levels}
      avatar={profile.data?.avatar_url || profile.data?.avatar || data.avatar_url || undefined}
    />
  );
}
