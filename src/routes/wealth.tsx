import { useEffect, useRef, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";

import { supabase } from "@/integrations/supabase/client";
import { screenHead } from "@/lib/head";

const LEVEL_ORIGIN = "https://yaman-level-integration-prev.zaffa-level-experience-69.pages.dev";
const LEVEL_URL = LEVEL_ORIGIN + "/";

type ExperiencePayload = {
  levels: {
    wealth: { level: number; next_level: number; current: number; low: number; next: number };
    charm: { level: number; next_level: number; current: number; low: number; next: number };
    active: { level: number; next_level: number; current: number; low: number; next: number };
    game: { level: number; next_level: number; current: number; low: number; next: number };
  };
  avatar: string;
};

function makeLevel(value: unknown, step: number, maxLevel: number, levelOverride?: unknown) {
  const current = Math.max(0, Number(value) || 0);
  const computedLevel = Math.floor(current / step) + 1;\n  const level = Math.min(maxLevel, Math.max(computedLevel, Number(levelOverride) || 1));
  const low = (level - 1) * step;
  const next = level * step;
  return { level, next_level: Math.min(maxLevel, level + 1), current, low, next };
}

export const Route = createFileRoute("/wealth")({
  head: () => screenHead("مستواي", "مستويات الثروة والسحر والنشاط والألعاب."),
  component: WealthPreview,
});

function WealthPreview() {
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const [payload, setPayload] = useState<ExperiencePayload | null>(null);

  useEffect(() => {
    let active = true;
    let channel: any;
    const load = async () => {
      const { data: auth } = await supabase.auth.getUser();
      if (!auth.user || !active) return;

      const refresh = async () => {
        const { data, error } = await (supabase as any).rpc("get_my_level_experience");
        if (error || !data || !active) {
          if (error) console.error("[levels] Failed to load account experience", error);
          return;
        }
        const result = data as Record<string, unknown>;
        const wealthConfig = (result.wealth_config ?? {}) as Record<string, unknown>;
        const gameConfig = (result.game_config ?? {}) as Record<string, unknown>;
        const wealthStep = Math.max(1, Number(wealthConfig.xp_per_level) || 1_500_000);
        const gameStep = Math.max(1, Number(gameConfig.xp_per_level) || wealthStep);
        const maxLevel = Math.min(100, Math.max(1, Number(gameConfig.max_level) || 100));
        setPayload({
          levels: {
            wealth: makeLevel(result.wealth_xp, wealthStep, maxLevel, result.wealth_level),
            charm: makeLevel(result.charm_xp, wealthStep, maxLevel),
            active: makeLevel(result.activity_xp, wealthStep, maxLevel),
            game: makeLevel(result.game_xp, gameStep, maxLevel),
          },
          avatar: String(result.avatar_url ?? ""),
        });
      };

      const db = supabase as any;
      channel = db.channel(`level-experience-${auth.user.id}`)
        .on("postgres_changes", { event: "*", schema: "public", table: "profiles", filter: `id=eq.${auth.user.id}` }, () => void refresh())
        .on("postgres_changes", { event: "*", schema: "public", table: "roulette_bets", filter: `user_id=eq.${auth.user.id}` }, () => void refresh())
        .on("postgres_changes", { event: "*", schema: "public", table: "farm_wheel_rounds", filter: `user_id=eq.${auth.user.id}` }, () => void refresh())
        .subscribe();
      await refresh();
    };

    void load();
    return () => {
      active = false;
      if (channel) void (supabase as any).removeChannel(channel);
    };
  }, []);

  const sendData = () => {
    if (payload) iframeRef.current?.contentWindow?.postMessage(
      { type: "YAMAN_LEVEL_DATA", payload },
      LEVEL_ORIGIN,
    );
  };

  useEffect(() => { sendData(); }, [payload]);

  return (
    <main className="relative h-[100dvh] w-full overflow-hidden bg-[#2B1106]">
      <iframe
        ref={iframeRef}
        title="مستواي"
        src={LEVEL_URL}
        className="absolute inset-0 h-full w-full border-0"
        allow="autoplay"
        onLoad={sendData}
      />
    </main>
  );
}
