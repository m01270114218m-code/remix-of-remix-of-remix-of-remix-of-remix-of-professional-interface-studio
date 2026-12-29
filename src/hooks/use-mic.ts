import { useCallback, useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Capacitor, registerPlugin } from "@capacitor/core";

const NativeMicPermission = registerPlugin<{ requestPermission: () => Promise<{ granted: boolean }> }>("NativeMicrophonePermission");
const NativeAudio = registerPlugin<{ activateVoiceMode: () => Promise<{ active: boolean }>; deactivateVoiceMode: () => Promise<void> }>("NativeAudio");

type AgoraRemoteAudioTrack = { play: () => void; stop?: () => void; getVolumeLevel?: () => number };
type AgoraLocalAudioTrack = { stop: () => void; close: () => void; getVolumeLevel?: () => number };
type AgoraRemoteUser = { uid: string | number; hasAudio?: boolean; audioTrack?: AgoraRemoteAudioTrack };
type AgoraClient = {
  join: (appId: string, channel: string, token: string, uid: number) => Promise<unknown>;
  leave: () => Promise<void>;
  publish: (track: AgoraLocalAudioTrack) => Promise<void>;
  unpublish: (track: AgoraLocalAudioTrack) => Promise<void>;
  subscribe: (user: AgoraRemoteUser, mediaType: "audio" | "video") => Promise<void>;
  renewToken: (token: string) => Promise<void>;
  enableAudioVolumeIndicator?: () => void;
  remoteUsers?: AgoraRemoteUser[];
  on: (event: string, callback: (...args: unknown[]) => void) => void;
};
type AgoraCredentials = { appId: string; channel: string; uid: number; token: string; role?: "publisher" | "subscriber" };

function normalizeLevel(value: unknown): number {
  const raw = Number(value);
  if (!Number.isFinite(raw) || raw <= 0) return 0;
  return Math.max(0, Math.min(100, raw <= 1 ? raw * 100 : raw));
}

/** Agora RTC room audio. The server issues publisher/subscriber tokens from the confirmed mic-seat state. */
export function useMic(roomId: string, userId: string, enabled = true) {
  const clientRef = useRef<AgoraClient | null>(null);
  const trackRef = useRef<AgoraLocalAudioTrack | null>(null);
  const remoteUsersRef = useRef(new Map<string, AgoraRemoteUser>());
  const joinedUidRef = useRef<number | null>(null);
  const connectPromiseRef = useRef<Promise<void> | null>(null);
  const connectErrorRef = useRef<Error | null>(null);
  const [ready, setReady] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [remoteSpeaking, setRemoteSpeaking] = useState<Record<string, boolean>>({});

  const getToken = useCallback(async (): Promise<AgoraCredentials> => {
    for (let attempt = 0; attempt < 4; attempt += 1) {
      const { data, error } = await supabase.functions.invoke("agora-token", { body: { roomId } });
      if (error) {
        let serverMessage = typeof data?.error === "string" ? data.error : "";
        const response = (error as { context?: unknown }).context;
        if (!serverMessage && response instanceof Response) {
          const payload = await response.clone().json().catch(() => null) as { error?: unknown } | null;
          if (typeof payload?.error === "string") serverMessage = payload.error;
        }
        const detail = serverMessage || error.message || "تعذّر إصدار رمز الصوت";
        const membershipNotReady = /يجب دخول الغرفة أولاً|room membership|not a member/i.test(detail);
        if (membershipNotReady && attempt < 3) {
          await new Promise(resolve => window.setTimeout(resolve, 250 * (attempt + 1)));
          continue;
        }
        throw new Error(detail);
      }
      if (!data?.appId || !data?.channel || !data?.token || !Number.isSafeInteger(Number(data?.uid))) {
        throw new Error(data?.error || "بيانات اتصال الصوت غير مكتملة");
      }
      return data as AgoraCredentials;
    }
    throw new Error("تعذّر تأكيد دخول الغرفة لإصدار رمز الصوت، حاول مرة أخرى");
  }, [roomId]);

  useEffect(() => {
    if (!enabled || !roomId || !userId) return;
    let disposed = false;
    let speakingTimer: ReturnType<typeof setInterval> | null = null;
    let client: AgoraClient | null = null;
    const subscribedRemoteUids = new Set<string>();

    const connect = async () => {
      connectErrorRef.current = null;
      try {
        const credentials = await getToken();
        const AgoraRTC = (await import("agora-rtc-sdk-ng")).default;
        if (disposed) return;
        const instance = AgoraRTC.createClient({ mode: "rtc", codec: "vp8" }) as unknown as AgoraClient;
        client = instance;
        clientRef.current = instance;
        joinedUidRef.current = Number(credentials.uid);
        remoteUsersRef.current.clear();
        instance.enableAudioVolumeIndicator?.();

        instance.on("volume-indicator", (...args: unknown[]) => {
          const volumes = (args[0] ?? []) as Array<{ uid: string | number; level: number }>;
          const active = new Set(volumes.filter(item => Number(item.level) >= 3).map(item => String(item.uid)));
          for (const [uid, remote] of remoteUsersRef.current) {
            if (remote.audioTrack?.getVolumeLevel && normalizeLevel(remote.audioTrack.getVolumeLevel()) >= 3) active.add(uid);
          }
          setRemoteSpeaking(Object.fromEntries([...remoteUsersRef.current.keys()].map(uid => [uid, active.has(uid)])));
          if (joinedUidRef.current !== null) setSpeaking(active.has(String(joinedUidRef.current)));
        });

        // Subscribe exactly once per remote publisher. Agora can deliver the same
        // publish notification more than once during reconnects or rapid seat changes.
        const subscribeRemoteAudio = async (user: AgoraRemoteUser) => {
          if (!user || disposed) return;
          const uid = String(user.uid);
          remoteUsersRef.current.set(uid, user);
          if (subscribedRemoteUids.has(uid)) return;
          subscribedRemoteUids.add(uid);
          try {
            await instance.subscribe(user, "audio");
            if (disposed || !user.audioTrack) return;
            user.audioTrack.play();
            setRemoteSpeaking(current => ({ ...current, [uid]: false }));
            console.info("[Agora] remote audio subscribed", { uid });
          } catch (error) {
            subscribedRemoteUids.delete(uid);
            console.error("[Agora] remote audio subscription failed", { uid, error });
          }
        };

        instance.on("user-published", (...args: unknown[]) => {
          const user = args[0] as AgoraRemoteUser;
          const mediaType = args[1] as "audio" | "video";
          if (!user || mediaType !== "audio") return;
          void subscribeRemoteAudio(user);
        });

        instance.on("user-unpublished", (...args: unknown[]) => {
          const user = args[0] as AgoraRemoteUser;
          const mediaType = args[1] as "audio" | "video";
          if (mediaType !== "audio" || !user) return;
          user.audioTrack?.stop?.();
          remoteUsersRef.current.delete(String(user.uid));
          subscribedRemoteUids.delete(String(user.uid));
          setRemoteSpeaking(current => { const next = { ...current }; delete next[String(user.uid)]; return next; });
        });

        instance.on("user-left", (...args: unknown[]) => {
          const user = args[0] as AgoraRemoteUser;
          if (!user) return;
          user.audioTrack?.stop?.();
          remoteUsersRef.current.delete(String(user.uid));
          subscribedRemoteUids.delete(String(user.uid));
          setRemoteSpeaking(current => { const next = { ...current }; delete next[String(user.uid)]; return next; });
        });

        const renew = async () => {
          try {
            const next = await getToken();
            await instance.renewToken(next.token);
          } catch (error) {
            console.error("[Agora] token renewal failed", error);
          }
        };
        instance.on("token-privilege-will-expire", (..._args: unknown[]) => { void renew(); });
        instance.on("token-privilege-did-expire", (..._args: unknown[]) => { void renew(); });

        await instance.join(credentials.appId, credentials.channel, credentials.token, Number(credentials.uid));
        if (disposed) {
          await instance.leave();
          return;
        }
        // A listener can join after other users have already published. Process
        // Agora's current remote-user snapshot as well as future user-published events.
        for (const remoteUser of instance.remoteUsers ?? []) {
          if (remoteUser.hasAudio || remoteUser.audioTrack) void subscribeRemoteAudio(remoteUser);
        }
        speakingTimer = setInterval(() => {
          if (disposed) return;
          const active = new Set<string>();
          const localLevel = trackRef.current?.getVolumeLevel?.();
          if (normalizeLevel(localLevel) >= 3 && joinedUidRef.current !== null) active.add(String(joinedUidRef.current));
          for (const [uid, remote] of remoteUsersRef.current) {
            if (normalizeLevel(remote.audioTrack?.getVolumeLevel?.()) >= 3) active.add(uid);
          }
          if (joinedUidRef.current !== null) setSpeaking(active.has(String(joinedUidRef.current)));
          setRemoteSpeaking(Object.fromEntries([...remoteUsersRef.current.keys()].map(uid => [uid, active.has(uid)])));
        }, 150);
        setReady(true);
      } catch (error) {
        if (!disposed) {
          connectErrorRef.current = error instanceof Error ? error : new Error("تعذّر الاتصال بصوت الغرفة");
          console.error("[Agora] room connection failed", error);
        }
      }
    };

    if (Capacitor.isNativePlatform()) {
      void NativeAudio.activateVoiceMode().catch(error => console.warn("Android voice mode activation failed", error));
    }
    connectPromiseRef.current = connect();

    return () => {
      disposed = true;
      setReady(false);
      setSpeaking(false);
      setRemoteSpeaking({});
      if (speakingTimer) clearInterval(speakingTimer);
      const track = trackRef.current;
      trackRef.current = null;
      if (track && client) {
        void client.unpublish(track).catch(() => undefined);
        track.stop();
        track.close();
      }
      remoteUsersRef.current.clear();
      clientRef.current = null;
      joinedUidRef.current = null;
      connectPromiseRef.current = null;
      if (client) void client.leave().catch(error => console.warn("[Agora] leave failed", error));
      if (Capacitor.isNativePlatform()) {
        void NativeAudio.deactivateVoiceMode().catch(error => console.warn("Android voice mode restore failed", error));
      }
    };
  }, [roomId, userId, enabled, getToken]);

  const start = useCallback(async () => {
    if (trackRef.current) return;
    if (Capacitor.isNativePlatform()) {
      const permission = await NativeMicPermission.requestPermission();
      if (!permission?.granted) throw new Error("تم رفض إذن استخدام الميكروفون. اسمح به من إعدادات التطبيق.");
    }
    await connectPromiseRef.current;
    const client = clientRef.current;
    if (!client) throw connectErrorRef.current ?? new Error("اتصال الصوت بالغرفة لم يكتمل، حاول مرة أخرى.");
    // The room-seat RPC must be committed before this call so the Edge Function issues a publisher token.
    const credentials = await getToken();
    if (credentials.role !== "publisher") {
      throw new Error("لم يتم تفعيل الميكروفون على المقعد بعد. أعد المحاولة.");
    }
    await client.renewToken(credentials.token);
    const AgoraRTC = (await import("agora-rtc-sdk-ng")).default;
    const track = await AgoraRTC.createMicrophoneAudioTrack({
      encoderConfig: "speech_low_quality",
      AEC: true,
      AGC: true,
      ANS: true,
    }) as unknown as AgoraLocalAudioTrack;
    try {
      await client.publish(track);
      trackRef.current = track;
    } catch (error) {
      track.stop();
      track.close();
      throw error;
    }
  }, [getToken]);

  const stop = useCallback(() => {
    const track = trackRef.current;
    trackRef.current = null;
    setSpeaking(false);
    if (!track) return;
    const client = clientRef.current;
    if (client) void client.unpublish(track).catch(error => console.warn("[Agora] microphone unpublish failed", error));
    track.stop();
    track.close();
  }, []);

  const refreshRole = useCallback(async () => {
    const client = clientRef.current;
    if (!client) return;
    const credentials = await getToken();
    await client.renewToken(credentials.token);
  }, [getToken]);

  return { start, stop, speaking, remoteSpeaking, ready, refreshRole };
}
