import { useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

export type RoomGameId = "roulette" | "farm";

const GAME_CONFIG: Record<RoomGameId, { url: string; origin: string; ready: string; auth: string; authOk: string; walletUpdated: string }> = {
  roulette: {
    url: "https://vox-royale-roulette-77-mu.vercel.app/?embed=room",
    origin: "https://vox-royale-roulette-77-mu.vercel.app",
    ready: "VOX_ROULETTE_READY",
    auth: "VOX_ROULETTE_AUTH",
    authOk: "VOX_ROULETTE_AUTH_OK",
    walletUpdated: "VOX_ROULETTE_WALLET_UPDATED",
  },
  farm: {
    url: "https://vox-royale-farm-wheel.vercel.app/?embed=room",
    origin: "https://vox-royale-farm-wheel.vercel.app",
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
  onClose,
  onWalletUpdated,
}: {
  game: RoomGameId;
  userId: string;
  userName: string;
  userAvatar: string;
  onClose: () => void;
  onWalletUpdated: () => void;
}) {
  const frameRef = useRef<HTMLIFrameElement>(null);
  const sendingRef = useRef(false);
  const authenticatedRef = useRef(false);
  const [status, setStatus] = useState("جارٍ تحميل اللعبة…");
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

      const supabaseUrl = import.meta.env["VITE_SUPABASE_URL"] || "https://pkqcxcfuelubonlkjgoq.supabase.co";
      const publishableKey = import.meta.env["VITE_SUPABASE_PUBLISHABLE_KEY"];
      if (!publishableKey) throw new Error("مفتاح اتصال قاعدة البيانات غير مضبوط");

      frame.contentWindow.postMessage({
        type: config.auth,
        accessToken: session.access_token,
        refreshToken: session.refresh_token,
        supabaseUrl,
        publishableKey,
        user: { id: session.user.id, name: userName, avatar: userAvatar },
      }, config.origin);
    };

    const requestAuth = () => {
      if (!alive || sendingRef.current || authenticatedRef.current) return;
      sendingRef.current = true;
      setStatus("جارٍ التحقق من حسابك وربط جلسة اللعبة…");
      void sendAuth().catch((error) => {
        if (alive) setStatus(error instanceof Error ? error.message : "تعذر ربط حساب اللعبة");
      }).finally(() => {
        sendingRef.current = false;
      });
    };

    const receive = (event: MessageEvent) => {
      if (event.origin !== config.origin || event.source !== frameRef.current?.contentWindow) return;
      const type = event.data?.type;
      if (type === config.ready) {
        requestAuth();
      } else if (type === config.authOk) {
        if (event.data?.userId !== userId) {
          setStatus("رفضت اللعبة جلسة حساب مختلفة عن حساب الغرفة");
          return;
        }
        authenticatedRef.current = true;
        setStatus("تم التحقق من حسابك؛ اللعبة تستخدم حسابك نفسه");
      } else if (type === config.walletUpdated) {
        onWalletUpdated();
        setStatus("تم تحديث رصيد الحساب من اللعبة");
      }
    };

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "TOKEN_REFRESHED" && session?.user.id === userId) {
        authenticatedRef.current = false;
        requestAuth();
      } else if (event === "SIGNED_OUT") {
        authenticatedRef.current = false;
        setStatus("انتهت جلسة الحساب؛ أعد تسجيل الدخول");
      }
    });

    window.addEventListener("message", receive);
    return () => {
      alive = false;
      subscription.unsubscribe();
      window.removeEventListener("message", receive);
    };
  }, [config, onWalletUpdated, userAvatar, userId, userName]);

  return (
    <div className="pointer-events-none fixed inset-0 z-[200] bg-transparent" role="dialog" aria-modal="true" aria-label={game === "roulette" ? "روليت 77" : "عجلة المزرعة"}>
      <iframe
        ref={frameRef}
        src={config.url}
        title={game === "roulette" ? "روليت 77" : "عجلة المزرعة"}
        className="pointer-events-auto absolute bottom-[calc(env(safe-area-inset-bottom)+5.25rem)] left-1/2 h-[64dvh] max-h-[720px] min-h-[380px] w-[min(96vw,460px)] -translate-x-1/2 rounded-2xl border-0 bg-transparent shadow-[0_14px_45px_rgba(0,0,0,.38)]"\n        style={{ backgroundColor: "transparent", clipPath: "inset(20% 0 0 0 round 1rem)" }}
        allow="autoplay; fullscreen"
        allowFullScreen
        referrerPolicy="strict-origin"
      />
      <div className="pointer-events-none absolute left-3 top-[calc(env(safe-area-inset-top)+0.5rem)] z-[202] max-w-[72%] rounded-full bg-black/45 px-3 py-1.5 text-[11px] text-white shadow-lg backdrop-blur-sm">
        {status}
      </div>
      <button
        type="button"
        onClick={onClose}
        aria-label="إغلاق اللعبة والعودة إلى الغرفة"
        className="pointer-events-auto absolute right-3 top-[calc(env(safe-area-inset-top)+0.5rem)] z-[203] grid size-10 place-items-center rounded-full border border-white/30 bg-black/65 text-2xl font-bold leading-none text-white shadow-lg"
      >
        ×
      </button>
    </div>
  );
}
