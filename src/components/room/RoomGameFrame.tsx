import { useEffect, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";

export type RoomGameId = "roulette" | "farm";

const GAME_CONFIG: Record<RoomGameId, { url: string; origin: string; fallbackOrigin: string; ready: string; auth: string; authOk: string; walletUpdated: string }> = {
  roulette: {
    url: "https://vox-royale-roulette-77-git-room-game-fill-2026-12-26-voice-play.vercel.app/?embed=room&appName=Yaman%20Live&brand=Yaman%20Live",
    origin: "https://vox-royale-roulette-77-git-room-game-fill-2026-12-26-voice-play.vercel.app",
    fallbackOrigin: "https://vox-royale-roulette-77-ey2w335wx-voice-play.vercel.app",
    ready: "VOX_ROULETTE_READY",
    auth: "VOX_ROULETTE_AUTH",
    authOk: "VOX_ROULETTE_AUTH_OK",
    walletUpdated: "VOX_ROULETTE_WALLET_UPDATED",
  },
  farm: {
    url: "https://vox-royale-farm-wheel-git-room-game-fill-2026-12-26-voice-play.vercel.app/?embed=room&appName=Yaman%20Live&brand=Yaman%20Live",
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
  balance,
  sevenWinImageUrl,
  onClose,
  onWalletUpdated,
  onOpenWallet,
}: {
  game: RoomGameId;
  userId: string;
  userName: string;
  userAvatar: string;
  balance: number;
  sevenWinImageUrl?: string | null;
  onClose: () => void;
  onWalletUpdated: () => void;
  onOpenWallet: () => void;
}) {
  const frameRef = useRef<HTMLIFrameElement>(null);
  const sendingRef = useRef(false);
  const authenticatedRef = useRef(false);
  const frameOriginRef = useRef<string | null>(null);
  const onCloseRef = useRef(onClose);
  const onWalletUpdatedRef = useRef(onWalletUpdated);
  const onOpenWalletRef = useRef(onOpenWallet);
  useEffect(() => { onCloseRef.current = onClose; }, [onClose]);
  useEffect(() => { onWalletUpdatedRef.current = onWalletUpdated; }, [onWalletUpdated]);
  useEffect(() => { onOpenWalletRef.current = onOpenWallet; }, [onOpenWallet]);
  const config = GAME_CONFIG[game];

  useEffect(() => {
    let alive = true;
    let retryTimer: number | null = null;
    let retryCount = 0;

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

      frame.contentWindow.postMessage({
        type: config.auth,
        appName: "Yaman Live",
        brand: "Yaman Live",
        accessToken: session.access_token,
        refreshToken: session.refresh_token,
        supabaseUrl,
        publishableKey,
        user: {
          id: session.user.id,
          appName: "Yaman Live",
          brand: "Yaman Live",
          uid: String(profile?.uid ?? profile?.public_id ?? ""),
          name: profile?.display_name || profile?.name || userName,
          avatar: profile?.avatar_url || profile?.avatar || userAvatar,
          coins: balance,
          balance,
        },
        rouletteSevenImageUrl: game === "roulette" ? sevenWinImageUrl ?? null : null,
      }, frameOriginRef.current || config.origin);
    };

    const requestAuth = () => {
      if (!alive || sendingRef.current || authenticatedRef.current) return;
      sendingRef.current = true;
      void sendAuth().then(() => {
        retryCount = 0;
      }).catch(() => {
        if (!alive || authenticatedRef.current || retryCount >= 5) return;
        const delay = Math.min(8000, 500 * (2 ** retryCount));
        retryCount += 1;
        if (retryTimer !== null) window.clearTimeout(retryTimer);
        retryTimer = window.setTimeout(() => {
          retryTimer = null;
          requestAuth();
        }, delay);
      }).finally(() => {
        sendingRef.current = false;
      });
    };

    const frame = frameRef.current;
    let authKickTimer: number | null = null;
    const kickAuthAfterLoad = () => {
      if (authKickTimer !== null) window.clearTimeout(authKickTimer);
      authKickTimer = window.setTimeout(requestAuth, 400);
    };
    const onFrameLoad = () => {
      authenticatedRef.current = false;
      frameOriginRef.current = null;
      retryCount = 0;
      if (retryTimer !== null) window.clearTimeout(retryTimer);
      retryTimer = null;
      kickAuthAfterLoad();
    };
    frame?.addEventListener("load", onFrameLoad);
    if (frame?.contentDocument?.readyState === "complete") kickAuthAfterLoad();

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
        retryCount = 0;
        if (retryTimer !== null) window.clearTimeout(retryTimer);
        retryTimer = null;
      } else if (type === config.walletUpdated) {
        onWalletUpdatedRef.current();
      } else if (type === "VOX_OPEN_WALLET") {
        onOpenWalletRef.current();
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
      if (event.key === "Escape") onCloseRef.current();
    };
    window.addEventListener("message", receive);
    window.addEventListener("keydown", closeOnEscape);
    return () => {
      alive = false;
      if (authKickTimer !== null) window.clearTimeout(authKickTimer);
      if (retryTimer !== null) window.clearTimeout(retryTimer);
      frame?.removeEventListener("load", onFrameLoad);
      subscription.unsubscribe();
      void supabase.removeChannel(profileChannel);
      window.removeEventListener("message", receive);
      window.removeEventListener("keydown", closeOnEscape);
    };
  }, [balance, config, game, sevenWinImageUrl, userAvatar, userId, userName]);

  return (
    <div className="fixed inset-0 z-[200] overflow-hidden bg-transparent" role="dialog" aria-modal="true" aria-label={game === "roulette" ? "روليت 77" : "عجلة المزرعة"} onClick={onClose}>
      <div
        className="absolute inset-x-0 bottom-0 z-[201] mx-auto w-full max-w-[430px] overflow-hidden bg-transparent"
        style={{
          bottom: "env(safe-area-inset-bottom, 0px)",
          height: "min(50dvh, calc(100dvh - env(safe-area-inset-top, 0px) - env(safe-area-inset-bottom, 0px)))",
        }}
        onClick={(event) => event.stopPropagation()}
      >
        <div
          className="absolute left-1/2 top-0 h-[142.857%] w-[142.857%]"
          style={{
            transform: "translateX(-50%) scale(0.7)",
            transformOrigin: "top center",
          }}
        >
          <iframe
            ref={frameRef}
            src={config.url}
            title={game === "roulette" ? "روليت 77" : "عجلة المزرعة"}
            className="block h-full w-full border-0 bg-transparent"
            style={{ backgroundColor: "transparent", colorScheme: "dark", display: "block" }}
            allow="autoplay; fullscreen"
            allowFullScreen
            referrerPolicy="strict-origin"
          />
        </div>
        {balance <= 0 && (
          <div className="pointer-events-none absolute inset-x-2 bottom-2 z-[202] flex items-center justify-between gap-2 rounded-xl border border-white/15 bg-black/85 px-3 py-2 text-white shadow-lg">
            <div className="min-w-0 text-right">
              <div className="text-xs font-bold">Yaman Live</div>
              <div className="text-[11px] opacity-90">رصيدك غير كافٍ، اشحن محفظتك للمتابعة</div>
            </div>
            <button type="button" className="pointer-events-auto shrink-0 rounded-lg bg-amber-400 px-3 py-2 text-xs font-bold text-black" onClick={onOpenWallet}>+ شحن المحفظة</button>
          </div>
        )}
      </div>
    </div>
  );
}
