import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { useNavigate, useRouterState } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Room } from "@/components/room/Room";
import { useAuthUser } from "@/hooks/use-auth";
import { fetchCoinBalance, fetchProfile, fetchSentGiftWealth } from "@/lib/rooms-data";
import { supabase } from "@/integrations/supabase/client";
import type { RoomIdentity } from "@/components/room/data";
import { wealthLevel } from "@/lib/wealth-catalog";

type PersistentRoomState = {
  activeRoomId: string | null;
  minimized: boolean;
  entryOverlay: boolean;
  setActiveRoomId: (id: string | null) => void;
  setMinimized: (value: boolean) => void;
  openRoomEntry: (id: string) => void;
  cancelRoomEntry: () => void;
  acceptRoomEntry: () => void;
};
const PersistentRoomContext = createContext<PersistentRoomState | null>(null);

export function PersistentRoomProvider({ children }: { children: ReactNode }) {
  const [activeRoomId, setActiveRoomId] = useState<string | null>(null);
  const [minimized, setMinimized] = useState(false);
  const [entryOverlay, setEntryOverlay] = useState(false);
  const openRoomEntry = (id: string) => { setActiveRoomId(id); setMinimized(false); setEntryOverlay(true); };
  const cancelRoomEntry = () => { setEntryOverlay(false); setActiveRoomId(null); setMinimized(false); };
  const acceptRoomEntry = () => setEntryOverlay(false);
  return (
    <PersistentRoomContext.Provider value={{ activeRoomId, minimized, entryOverlay, setActiveRoomId, setMinimized, openRoomEntry, cancelRoomEntry, acceptRoomEntry }}>
      {children}
    </PersistentRoomContext.Provider>
  );
}

export function usePersistentRoom() {
  const value = useContext(PersistentRoomContext);
  if (!value) throw new Error("usePersistentRoom must be used inside PersistentRoomProvider");
  return value;
}

/** Lives above the route outlet so the same Room instance (and its voice connection) survives navigation. */
export function PersistentRoomHost() {
  const { activeRoomId, minimized, entryOverlay, setActiveRoomId, setMinimized, cancelRoomEntry, acceptRoomEntry } = usePersistentRoom();
  const { user, loading } = useAuthUser();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const [miniPosition, setMiniPosition] = useState({ x: 12, y: 12 });
  const [errorReportSending, setErrorReportSending] = useState(false);
  const [errorReported, setErrorReported] = useState(false);
  const [errorReportFailed, setErrorReportFailed] = useState(false);
  const dragRef = useRef<{ pointerId: number; startX: number; startY: number; left: number; top: number; moved: boolean } | null>(null);
  const suppressMiniClick = useRef(false);
  const restoreTargetRef = useRef<string | null>(null);

  useEffect(() => {
    if (minimized) setMiniPosition({ x: Math.max(8, window.innerWidth - 60), y: Math.max(8, window.innerHeight - 60) });
  }, [minimized]);

  // Navigating to any app section while a room is open docks the room instead of unmounting it.
  useEffect(() => {
    if (!activeRoomId || entryOverlay) return;
    const roomPath = "/room/" + activeRoomId;
    // A restore navigation and the minimized-state update happen in the same
    // interaction. Ignore the previous route for that one transition so the
    // docking effect cannot immediately minimize the room again.
    if (restoreTargetRef.current) {
      if (pathname === restoreTargetRef.current) restoreTargetRef.current = null;
      else return;
    }
    if (minimized) return;
    if (pathname !== roomPath) setMinimized(true);
  }, [activeRoomId, minimized, entryOverlay, pathname, setMinimized]);

  const room = useQuery({
    queryKey: ["voice-room-record", activeRoomId],
    queryFn: async () => {
      const { data, error } = await supabase.from("rooms")
        .select("id,name,title,owner_id,cover_url,cover,background_url,room_type,updated_at")
        .eq("id", activeRoomId!).single();
      if (error) throw error;
      return data;
    },
    enabled: !!activeRoomId && !!user,
    // Keep the active room record warm so restoring the floating room is immediate.
    refetchInterval: false,
    refetchOnWindowFocus: false,
    staleTime: 60_000,
    retry: false,
    refetchOnMount: "always",
  });
  useEffect(() => {
    if (!activeRoomId || !user?.id) return;
    const channel = supabase.channel("persistent-room-cover-sync:" + activeRoomId)
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "rooms", filter: "id=eq." + activeRoomId }, () => {
        void queryClient.invalidateQueries({ queryKey: ["voice-room-record", activeRoomId] });
      })
      .subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, [activeRoomId, queryClient, user?.id]);

  const profile = useQuery({
    queryKey: ["profile", user?.id],
    queryFn: () => fetchProfile(user!.id),
    enabled: !!activeRoomId && !!user,
    staleTime: 120_000,
  });
  const wallet = useQuery({
    queryKey: ["wallet", user?.id],
    queryFn: () => fetchCoinBalance(user!.id),
    enabled: !!activeRoomId && !!user,
    staleTime: 15_000,
  });
  const sentWealth = useQuery({
    queryKey: ["wealth-sent", user?.id],
    queryFn: () => fetchSentGiftWealth(user!.id),
    enabled: !!activeRoomId && !!user,
    refetchInterval: 30_000,
    staleTime: 15_000,
  });

  // Only the room record is required to reveal the already-mounted room UI.
  // Profile, wallet and gift totals hydrate from cache/background without delaying restore.
  if (!activeRoomId || loading || !user) return null;
  if (room.isPending) {
    return (
      <main dir="rtl" style={{ position: "fixed", inset: 0, zIndex: 99999, display: "flex", alignItems: "center", justifyContent: "center", background: "rgba(0,0,0,.58)", padding: 20 }}>
        <section role="status" style={{ width: "100%", maxWidth: 360, borderRadius: 24, background: "#ffffff", color: "#0f172a", padding: 24, textAlign: "center", boxShadow: "0 20px 60px rgba(0,0,0,.3)" }}>
          <div style={{ margin: "0 auto 12px", width: 36, height: 36, border: "3px solid #dbeafe", borderTopColor: "#2563eb", borderRadius: "50%", animation: "spin 1s linear infinite" }} />
          <h1 style={{ fontSize: 18, fontWeight: 700 }}>جارٍ فتح الغرفة</h1>
          <p style={{ marginTop: 8, color: "#475569", fontSize: 14 }}>يرجى الانتظار لحظات...</p>
          <button type="button" onClick={() => { cancelRoomEntry(); void navigate({ to: "/" }); }} style={{ marginTop: 18, minHeight: 44, width: "100%", borderRadius: 12, border: "1px solid #cbd5e1", background: "#fff", color: "#334155", fontWeight: 700 }}>رجوع</button>
        </section>
      </main>
    );
  }
  if (room.isError || !room.data) {
    return (
      <main
        dir="rtl"
        style={{ position: "fixed", inset: 0, zIndex: 99999, display: "flex", minHeight: "100dvh", width: "100%", alignItems: "center", justifyContent: "center", background: "rgba(0,0,0,.58)", padding: "24px 20px" }}
      >
        <section
          role="alertdialog"
          aria-modal="true"
          style={{ width: "100%", maxWidth: 360, borderRadius: 26, background: "#ffffff", color: "#0f172a", padding: 20, textAlign: "center", boxShadow: "0 20px 60px rgba(0,0,0,.3)" }}
        >
          <div className="mx-auto grid size-14 place-items-center rounded-full bg-rose-50 text-rose-600">
            <span className="text-2xl font-black" aria-hidden="true">!</span>
          </div>
          <h1 className="mt-3 text-lg font-bold">تعذر دخول الغرفة</h1>
          <p className="mt-2 text-sm leading-6 text-slate-600">
            حدثت مشكلة أثناء الدخول. يمكنك إبلاغ الإدارة للمساعدة.
          </p>
          {errorReported ? (
            <p className="mt-4 rounded-xl bg-emerald-50 px-3 py-2 text-sm font-semibold text-emerald-700">
              تم إرسال البلاغ إلى الإدارة بنجاح.
            </p>
          ) : (
            <button
              type="button"
              disabled={errorReportSending}
              onClick={async () => {
                setErrorReportSending(true);
                try {
                  const { error } = await (supabase as any).from("user_reports").insert({
                    reporter_id: user.id,
                    room_id: activeRoomId,
                    category: "app_error",
                    details: [
                      "تعذر تحميل بيانات الغرفة",
                      (room.error as { message?: string; code?: string; details?: string; hint?: string } | null)?.message ?? "Unknown room loading error",
                      (room.error as { code?: string } | null)?.code ?? "",
                      (room.error as { details?: string } | null)?.details ?? "",
                      (room.error as { hint?: string } | null)?.hint ?? "",
                    ].filter(Boolean).join("\\n").slice(0, 5000),
                    status: "open",
                  });
                  if (error) throw error;
                  setErrorReported(true);
                  setErrorReportFailed(false);
                } catch {
                  setErrorReported(false);
                  setErrorReportFailed(true);
                } finally {
                  setErrorReportSending(false);
                }
              }}
              className="mt-5 flex min-h-11 w-full items-center justify-center rounded-xl bg-[#2563eb] px-4 text-sm font-bold text-white disabled:opacity-60"
            >
              {errorReportSending ? "جارٍ إرسال البلاغ..." : "إبلاغ الإدارة"}
            </button>
          )}
          {errorReportFailed && <p role="alert" className="mt-2 text-xs font-semibold text-rose-600">تعذر إرسال البلاغ. تحقق من اتصالك وحاول مرة أخرى.</p>}
          <button
            type="button"
            onClick={() => { cancelRoomEntry(); void navigate({ to: "/" }); }}
            className="mt-2 min-h-11 w-full rounded-xl border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700"
          >
            رجوع
          </button>
        </section>
      </main>
    );
  }
  const profileData = profile.data;
  const metadata = user.user_metadata ?? {};

  const identity: RoomIdentity = {
    name: profileData?.display_name ?? profileData?.name ?? String(metadata.display_name ?? metadata.name ?? "مستخدم"),
    uid: String(profileData?.uid ?? user.id),
    specialId: String(profileData?.special_id ?? ""),
    avatarUrl: profileData?.avatar_url ?? profileData?.avatar ?? String(metadata.avatar_url ?? metadata.avatar ?? ""),
    vip: 0,
    wealth: wealthLevel(Number(profileData?.gift_value ?? 0)),
    city: profileData?.location ?? profileData?.country ?? "",
    gifts: Number(sentWealth.data ?? 0),
    fans: 0,
    coins: wallet.data ?? 0,
    roomName: room.data.name,
  };
  const closeRoom = () => {
    setMinimized(false);
    setActiveRoomId(null);
    void navigate({ to: "/" });
  };
  const minimizeRoom = () => {
    setMinimized(true);
    void navigate({ to: "/" });
  };
  const restoreRoom = () => {
    if (!activeRoomId) return;
    restoreTargetRef.current = "/room/" + activeRoomId;
    // Reveal the still-mounted Room immediately; navigation only synchronizes the route.
    setMinimized(false);
    void navigate({ to: "/room/$roomId", params: { roomId: activeRoomId } });
  };
  const acceptRoomEntryAndNavigate = () => {
    acceptRoomEntry();
    void navigate({ to: "/room/$roomId", params: { roomId: activeRoomId } });
  };

  return (
    <div
      className={minimized
        ? "fixed z-[300] size-[48px] overflow-visible rounded-full"
        : entryOverlay ? "pointer-events-none fixed inset-0 z-[460] bg-transparent"
        : "voice-room fixed inset-0 z-[450] h-[100dvh] min-h-0 w-full overflow-hidden overscroll-none bg-black"}
      style={minimized ? { left: miniPosition.x, top: miniPosition.y, touchAction: "none" } : undefined}
    >
      <Room roomId={activeRoomId} user={identity} authUserId={user.id} roomOwnerId={room.data.owner_id} isMinimized={minimized} isEntryOverlay={entryOverlay} onEntryAccepted={acceptRoomEntryAndNavigate} onCancelRoomEntry={cancelRoomEntry} onMinimize={minimizeRoom} onExitRoom={closeRoom} />
      {minimized && (
        <>
          <button
            type="button"
            aria-label="استعادة الغرفة"
            onPointerDown={(event) => {
              event.preventDefault();
              event.currentTarget.setPointerCapture(event.pointerId);
              dragRef.current = { pointerId: event.pointerId, startX: event.clientX, startY: event.clientY, left: miniPosition.x, top: miniPosition.y, moved: false };
              suppressMiniClick.current = false;
            }}
            onPointerMove={(event) => {
              const drag = dragRef.current;
              if (!drag || drag.pointerId !== event.pointerId) return;
              if (Math.abs(event.clientX - drag.startX) + Math.abs(event.clientY - drag.startY) > 6) drag.moved = true;
              setMiniPosition({
                x: Math.max(4, Math.min(window.innerWidth - 56, drag.left + event.clientX - drag.startX)),
                y: Math.max(4, Math.min(window.innerHeight - 56, drag.top + event.clientY - drag.startY)),
              });
            }}
            onPointerUp={(event) => {
              if (dragRef.current?.pointerId === event.pointerId) {
                suppressMiniClick.current = dragRef.current.moved;
                dragRef.current = null;
              }
            }}
            onClick={() => {
              if (suppressMiniClick.current) { suppressMiniClick.current = false; return; }
              restoreRoom();
            }}
            onPointerCancel={() => { dragRef.current = null; }}
            className="absolute inset-0 z-[302] grid size-[48px] place-items-center overflow-hidden rounded-full border-0 bg-transparent p-0 shadow-[0_2px_8px_rgba(0,0,0,.35)]"
          >
            {room.data.cover_url || room.data.cover
              ? <img src={room.data.cover_url || room.data.cover || ""} alt="استعادة الغرفة" className="size-full rounded-full object-cover" />
              : <span className="grid size-full place-items-center rounded-full bg-gradient-to-br from-[#4b3a25] to-[#17120d] text-3xl text-white">🎙️</span>}
          </button>
          <button type="button" aria-label="إغلاق الغرفة" onPointerDown={(event) => event.stopPropagation()} onClick={closeRoom} className="absolute -right-1 -top-1 z-[304] grid size-[18px] place-items-center rounded-full border border-white/90 bg-gradient-to-br from-[#fff4c6] via-[#b78a37] to-[#49306f] text-[13px] font-bold leading-none text-white shadow-[0_2px_6px_rgba(0,0,0,.5)]">×</button>
        </>
      )}
    </div>
  );
}
