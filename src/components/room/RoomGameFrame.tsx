import { useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

export type RoomGameId = "roulette" | "farm";

const GAME_CONFIG: Record<RoomGameId, { url: string; origin: string; fallbackOrigin: string; ready: string; auth: string; authOk: string; walletUpdated: string }> = {
  roulette: {
    url: "https://vox-royale-roulette-77-git-room-game-fill-2026-12-26-voice-play.vercel.app/?embed=room",
    origin: "https://vox-royale-roulette-77-git-room-game-fill-2026-12-26-voice-play.vercel.app",
    fallbackOrigin: "https://vox-royale-roulette-77-ey2w335wx-voice-play.vercel.app",
    ready: "VOX_ROULETTE_READY",
    auth: "VOX_ROULETTE_AUTH",
    authOk: "VOX_ROULETTE_AUTH_OK",
    walletUpdated: "VOX_ROULETTE_WALLET_UPDATED",
  },
  farm: {
    url: "https://vox-royale-farm-wheel-git-room-game-fill-2026-12-26-voice-play.vercel.app/?embed=room",
    origin: "https://vox-royale-farm-wheel-git-room-game-fill-2026-12-26-voice-play.vercel.app",
    fallbackOrigin: "https://vox-royale-farm-wheel-cx0f9ftem-voice-play.vercel.app",
    ready: "VOX_FARM_WHEEL_READY",
    auth: "VOX_FARM_WHEEL_AUTH",
    authOk: "VOX_FARM_WHEEL_AUTH_OK",
    walletUpdated: "VOX_FARM_WHEEL_WALLET_UPDATED",
  },
};

export function RoomGameFrame({
  game,
  userId,
  userName,
  userAvatar,
  sevenWinImageUrl,
  onClose,
  onWalletUpdated,
  onOpenWallet,
}: {
  game: RoomGameId;
  userId: string;
  userName: string;
  userAvatar: string;
  sevenWinImageUrl?: string | null;
  onClose: () => void;
  onWalletUpdated: () => void;
  onOpenWallet: () => void;
}) {
  const frameRef = useRef<HTMLIFrameElement>(null);
  const sendingRef = useRef(false);
  const authenticatedRef = useRef(false);
  const frameOriginRef = useRef<string | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const config = GAME_CONFIG[game];

  useEffect(() => {
    let alive = true;

    const sendAuth = async () => {
      const frame = frameRef.current;
      if (!frame?.contentWindow) throw new Error("نافذة اللعبة لم تجهز بعد");
      const { data, error } = await supabase.auth.getSession();
      if (error) throw error;
      const session = data.session;
      if (!session || session.user.id !== userId) {
        throw new Error("جلسة الحساب غير متطابقة؛ سجّل الدخول مجددًا");
      }

      const { data: profile, error: profileError } = await supabase.from("profiles")
        .select("uid,public_id,display_name,name,avatar_url,avatar")
        .eq("id", userId)
        .maybeSingle();
      if (profileError) throw profileError;
      const supabaseUrl = supabase.supabaseUrl || "https://pkqcxcfuelubonlkjgoq.supabase.co";
      const publishableKey = supabase.supabaseKey;
      if (!publishableKey) throw new Error("مفتاح اتصال قاعدة البيانات غير مضبوط");
      setAuthError(null);

      frame.contentWindow.postMessage({
        type: config.auth,
        accessToken: session.access_token,
        refreshToken: session.refresh_token,
        supabaseUrl,
        publishableKey,
        user: {
          id: session.user.id,
          uid: String(profile?.uid ?? profile?.public_id ?? ""),
          name: profile?.display_name || profile?.name || userName,
          avatar: profile?.avatar_url || profile?.avatar || userAvatar,
        },
        rouletteSevenImageUrl: game === "roulette" ? sevenWinImageUrl ?? null : null,
      }, frameOriginRef.current || config.origin);
    };

    const requestAuth = () => {
      if (!alive || sendingRef.current || authenticatedRef.current) return;
      sendingRef.current = true;
      void sendAuth().catch((error) => {
        if (alive) {
          const message = error instanceof Error ? error.message : "تعذر ربط اللعبة بحسابك";
          setAuthError(message);
          console.error("Room game authentication failed", error);
        }
      }).finally(() => {
        sendingRef.current = false;
      });
    };

    const receive = (event: MessageEvent) => {
      const trustedOrigins = [config.origin, config.fallbackOrigin];
      if (!trustedOrigins.includes(event.origin) || event.source !== frameRef.current?.contentWindow) return;
      const type = event.data?.type;
      if (type === config.ready) {
        frameOriginRef.current = event.origin;
        requestAuth();
      } else if (type === config.authOk) {
        if (event.data?.userId !== userId) {
          console.error("Room game rejected a session for a different account");
          return;
        }
        authenticatedRef.current = true;
        setAuthError(null);
      } else if (type === config.walletUpdated) {
        onWalletUpdated();
      } else if (type === "VOX_OPEN_WALLET") {
        onOpenWallet();
      }
    };

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "TOKEN_REFRESHED" && session?.user.id === userId) {
        authenticatedRef.current = false;
        requestAuth();
      } else if (event === "SIGNED_OUT") {
        authenticatedRef.current = false;
        console.warn("Room game session ended; sign-in is required");
      }
    });
    const profileChannel = supabase.channel(`room-game-profile-${userId}`)
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "profiles", filter: `id=eq.${userId}` }, () => {
        authenticatedRef.current = false;
        requestAuth();
      })
      .subscribe();

    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("message", receive);
    window.addEventListener("keydown", closeOnEscape);
    return () => {
      alive = false;
      subscription.unsubscribe();
      void supabase.removeChannel(profileChannel);
      window.removeEventListener("message", receive);
      window.removeEventListener("keydown", closeOnEscape);
    };
  }, [config, game, onClose, onWalletUpdated, onOpenWallet, sevenWinImageUrl, userAvatar, userId, userName]);

  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center overflow-hidden bg-black/45 p-2 sm:p-4" role="dialog" aria-modal="true" aria-label={game === "roulette" ? "روليت 77" : "عجلة المزرعة"} onClick={onClose}>
      {authError ? (
        <div role="alert" className="pointer-events-none absolute inset-x-3 top-[max(env(safe-area-inset-top),12px)] z-[202] mx-auto max-w-sm rounded-xl bg-black/85 px-3 py-2 text-center text-xs font-semibold text-white shadow-lg">
          {authError}
        </div>
      ) : null}
      <div className="relative z-[201] flex h-[min(76dvh,720px)] max-h-[calc(100dvh-24px)] w-full max-w-[560px] overflow-hidden rounded-2xl border border-white/20 bg-transparent shadow-2xl" onClick={(event) => event.stopPropagation()}>
        <iframe
          ref={frameRef}
          src={config.url}
          onLoad={() => {
            authenticatedRef.current = false;
            frameOriginRef.current = null;
            setAuthError(null);
          }}
          title={game === "roulette" ? "روليت 77" : "عجلة المزرعة"}
          className="block h-full min-h-0 w-full flex-1 border-0 bg-transparent"
          style={{ backgroundColor: "transparent", colorScheme: "dark", display: "block" }}
          allow="autoplay; fullscreen"
          allowFullScreen
          referrerPolicy="strict-origin"
        />
      </div>
    </div>
  );
}
